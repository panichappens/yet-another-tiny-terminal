#!/bin/bash
# Build the universal image from scratch. No QA resources or local shell state.
set -euo pipefail
cd "$(dirname "$0")/.."
version=$(plutil -extract CFBundleShortVersionString raw Info.plist)
name="yatt-$version-universal.dmg"
mkdir -p dist check.noindex
tmp=$(mktemp -d "$PWD/check.noindex/package.XXXXXXXX")
mount="$tmp/volume"
mounted=false
cleanup() {
  if $mounted; then hdiutil detach "$mount" -quiet || return; fi
  rm -rf "$tmp"
}
trap cleanup EXIT
UNIVERSAL=1 QA=0 BUILD_DIR="$tmp/build" bash build.sh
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
test ! -e "$app/Contents/Resources/qa.js"
for tool in yatt yattfetch; do
  binary="$app/Contents/MacOS/$tool"
  test -x "$binary"
  for arch in arm64 x86_64; do
    lipo -archs "$binary" | grep -qw "$arch"
  done
done
env -u TERM_PROGRAM -u TERM_PROGRAM_VERSION "$app/Contents/MacOS/yattfetch" --full | grep -F "yatt $version"
hdiutil detach -quiet "$mount"
mounted=false
mv "$tmp/$name" dist/
cd dist
shasum -a 256 "$name" > "$name.sha256"
shasum -a 256 -c "$name.sha256"
