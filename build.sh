#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
version=$(plutil -extract CFBundleShortVersionString raw Info.plist)
minimum=$(plutil -extract LSMinimumSystemVersion raw Info.plist)
[[ $version =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]] || { echo "Invalid version" >&2; exit 1; }
out="${BUILD_DIR:-release.noindex}"
mkdir -p "$out" check.noindex/cache
scratch=$(mktemp -d "$out/.build.XXXXXXXX")
trap 'rm -rf "$scratch"' EXIT
app="$scratch/yatt.app"
resources="$app/Contents/Resources"
bash scripts/sparkle.sh "$scratch/upstream"
mkdir -p "$app/Contents/Frameworks"
ditto --arch arm64 "$scratch/upstream/Sparkle.framework" "$app/Contents/Frameworks/Sparkle.framework"
mkdir -p "$app/Contents/MacOS" "$resources"/{ui,vendor,bin,shell}
cp "$scratch/upstream/LICENSE" "$resources/vendor/Sparkle-LICENSE.txt"
for lang in en ru; do
  mkdir -p "$resources/$lang.lproj"
  cp "$lang.lproj/ServicesMenu.strings" "$resources/$lang.lproj/"
done
cp Info.plist "$app/Contents/"
cp AppIcon.icns "$resources/"
cp LICENSE "$resources/LICENSE.txt"
cp ui/*.css ui/*.js ui/index.html ui/en.json FrostMark.svg "$resources/ui/"
cp vendor/*.js vendor/*.css vendor/*-LICENSE.txt "$resources/vendor/"
cp bin/yatt bin/tinyfetch bin/yattfetch "$resources/bin/"
chmod +x "$resources/bin/"*
cp shell/.zshenv shell/.zprofile shell/.zshrc "$resources/shell/"
target="arm64-apple-macosx$minimum"
swift_flags=(-target "$target" -O -module-cache-path "$PWD/check.noindex/cache")
if [[ "${QA:-0}" == 1 ]]; then swift_flags+=(-D YATT_QA); fi
clang -target "$target" -O2 -Wall "-DYATT_VERSION=\"$version\"" -c PTY.c -o "$scratch/PTY.o"
swiftc "${swift_flags[@]}" -framework IOKit Fetch.swift -o "$app/Contents/MacOS/yattfetch"
swiftc "${swift_flags[@]}" -import-objc-header PTY.h -framework Quartz -framework WebKit \
  -F "$app/Contents/Frameworks" -framework Sparkle -Xlinker -rpath -Xlinker @executable_path/../Frameworks \
  -framework Carbon -framework UserNotifications main.swift Session.swift Files.swift Git.swift Updates.swift Launcher.swift CLISetup.swift ProjectScripts.swift Ports.swift ProjectJobs.swift Peek.swift \
  "$scratch/PTY.o" -o "$app/Contents/MacOS/yatt"
for executable in yattfetch yatt; do
  [[ "$(lipo -archs "$app/Contents/MacOS/$executable")" == arm64 ]] || {
    echo "Expected only arm64 in $executable" >&2
    exit 1
  }
done
if [[ "${QA:-0}" == 1 ]]; then cp qa.js "$resources/"; fi
codesign --force --sign - "$app/Contents/MacOS/yattfetch"
codesign --force --sign - "$app"
codesign --verify --deep --strict "$app"
if [[ -e "$out/yatt.app" ]]; then
  [[ -f "$out/yatt.app/Contents/MacOS/yatt" && ! -L "$out/yatt.app" ]] || exit 1
  mv "$out/yatt.app" "$scratch/previous.app"
fi
mv "$app" "$out/yatt.app"
echo "Built yatt $version (arm64) in $out"
