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
mkdir -p "$app/Contents/MacOS" "$resources"/{ui,vendor,bin,shell}
cp Info.plist "$app/Contents/"
cp AppIcon.icns "$resources/"
cp ui/*.css ui/*.js ui/index.html ui/en.json FrostMark.svg "$resources/ui/"
cp vendor/*.js vendor/*.css vendor/*-LICENSE.txt "$resources/vendor/"
cp bin/tinyfetch bin/yattfetch "$resources/bin/"
chmod +x "$resources/bin/"*
cp shell/.zshenv shell/.zprofile shell/.zshrc "$resources/shell/"
archs=("$(uname -m)")
if [[ "${UNIVERSAL:-0}" == 1 ]]; then archs=(arm64 x86_64); fi
for arch in "${archs[@]}"; do
  target="$arch-apple-macosx$minimum"
  swift_flags=(-target "$target" -O -module-cache-path "$PWD/check.noindex/cache")
  clang -target "$target" -O2 -Wall "-DYATT_VERSION=\"$version\"" -c PTY.c -o "$scratch/PTY.$arch.o"
  swiftc "${swift_flags[@]}" -framework IOKit Fetch.swift -o "$scratch/yattfetch.$arch"
  swiftc "${swift_flags[@]}" -import-objc-header PTY.h -framework Quartz -framework WebKit \
    -framework Carbon -framework UserNotifications main.swift Session.swift Files.swift Git.swift \
    "$scratch/PTY.$arch.o" -o "$scratch/yatt.$arch"
done
for executable in yattfetch yatt; do
  dest="$app/Contents/MacOS/$executable"
  lipo -create "$scratch/$executable."* -output "$dest"
  slices=" $(lipo -archs "$dest") "
  for arch in "${archs[@]}"; do
    [[ "$slices" == *" $arch "* ]] || { echo "Missing $arch in $dest" >&2; exit 1; }
  done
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
echo "Built yatt $version (${archs[*]}) in $out"
