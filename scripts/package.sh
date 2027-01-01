#!/bin/bash
# Build the arm64 image from scratch. No QA resources or local shell state.
set -euo pipefail
cd "$(dirname "$0")/.."
version=$(plutil -extract CFBundleShortVersionString raw Info.plist)
minimum=$(plutil -extract LSMinimumSystemVersion raw Info.plist)
name="yatt-$version-arm64.dmg"
mkdir -p dist check.noindex
tmp=$(mktemp -d "$PWD/check.noindex/package.XXXXXXXX")
mount="$tmp/volume"
mounted=false
cleanup() {
  if $mounted; then hdiutil detach "$mount" -quiet || return; fi
  rm -rf "$tmp"
}
trap cleanup EXIT
trap 'echo "DMG verification failed at scripts/package.sh line $LINENO" >&2' ERR
QA=0 BUILD_DIR="$tmp/build" bash build.sh
mkdir "$tmp/image" "$mount"
ditto "$tmp/build/yatt.app" "$tmp/image/yatt.app"
ln -s /Applications "$tmp/image/Applications"
hdiutil create -quiet -volname "yatt $version" -srcfolder "$tmp/image" -fs HFS+ -format UDZO "$tmp/$name"
hdiutil verify -quiet "$tmp/$name"
hdiutil attach -quiet -readonly -nobrowse -mountpoint "$mount" "$tmp/$name"
mounted=true
app="$mount/yatt.app"
codesign --verify --deep --strict "$app"
test "$(readlink "$mount/Applications")" = /Applications
test "$(plutil -extract CFBundleShortVersionString raw "$app/Contents/Info.plist")" = "$version"
test "$(plutil -extract CFBundleVersion raw "$app/Contents/Info.plist")" = "$(plutil -extract CFBundleVersion raw Info.plist)"
test "$(plutil -extract LSMinimumSystemVersion raw "$app/Contents/Info.plist")" = "$minimum"
test ! -e "$app/Contents/Resources/qa.js"
framework="$app/Contents/Frameworks/Sparkle.framework"
resources="$app/Contents/Resources"
test -x "$resources/bin/yatt"
for lang in en ru; do plutil -lint "$resources/$lang.lproj/ServicesMenu.strings"; done
cmp LICENSE "$resources/LICENSE.txt"
cmp ui/projects.js "$resources/ui/projects.js"
cmp shell/.zshrc "$resources/shell/.zshrc"
test -s "$resources/vendor/Sparkle-LICENSE.txt"
for notice in vendor/*-LICENSE.txt; do
  cmp "$notice" "$resources/$notice"
done
codesign --verify --deep --strict "$framework"
test -x "$framework/Sparkle"
test -x "$framework/Autoupdate"
while IFS= read -r -d '' binary; do
  test "$(lipo -archs "$binary")" = arm64
done < <(find "$framework" -type f -perm -111 -print0)
plutil -extract SUPublicEDKey raw "$app/Contents/Info.plist" | cmp - <(plutil -extract SUPublicEDKey raw Info.plist)
for key in SUVerifyUpdateBeforeExtraction SURequireSignedFeed SURequireFeedBundleIdentifier; do
  test "$(plutil -extract "$key" raw "$app/Contents/Info.plist")" = true
done
for tool in yatt yattfetch; do
  binary="$app/Contents/MacOS/$tool"
  test -x "$binary"
  test "$(lipo -archs "$binary")" = arm64
  codesign --verify --strict "$binary"
  xcrun vtool -show-build "$binary" | awk -v target="$minimum" '
    $1 == "platform" && $2 == "MACOS" { mac = 1 }
    $1 == "minos" && $2 == target { version = 1 }
    END { exit !(mac && version) }
  '
done
if [[ "$(uname -m)" == arm64 ]]; then
  test "$("$resources/bin/yatt" --version)" = "yatt $version"
  env -u TERM_PROGRAM -u TERM_PROGRAM_VERSION "$app/Contents/MacOS/yattfetch" --full | grep -F "yatt $version"
else
  echo "Cross-compiled for Apple silicon. Skipping native yattfetch execution."
fi
hdiutil detach -quiet "$mount"
mounted=false
mv "$tmp/$name" dist/
cd dist
shasum -a 256 "$name" > "$name.sha256"
shasum -a 256 -c "$name.sha256"
