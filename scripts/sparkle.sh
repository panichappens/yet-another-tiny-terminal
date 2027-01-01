#!/bin/bash
# Extract only the resources needed from the pinned upstream binary release.
set -euo pipefail
cd "$(dirname "$0")/.."
dest=${1:?Specify a new directory for the verified distribution}
version=2.11.2
digest=5bf1bedbee125ed4de7fa2499969976ba5bd8e2a5bd0c2e3a6ad8757178ac528
cache="check.noindex/sparkle-$version"
mkdir -p "$cache"
archive="$cache/Sparkle.tar.xz"
verify() {
  printf '%s  %s\n' "$digest" "$1" | shasum -a 256 -c - >/dev/null
}
if [[ ! -f "$archive" ]]; then
  download=$(mktemp "$cache/download.XXXXXXXX")
  trap 'rm -f "$download"' EXIT
  curl --proto '=https' --proto-redir '=https' -fsSL --retry 3 --connect-timeout 12 --max-time 120 \
    "https://github.com/sparkle-project/Sparkle/releases/download/$version/Sparkle-$version.tar.xz" -o "$download"
  verify "$download"
  mv "$download" "$archive"
fi
verify "$archive"
mkdir "$dest"
tar xf "$archive" -C "$dest" ./Sparkle.framework ./LICENSE ./bin/sign_update
codesign --verify --deep --strict "$dest/Sparkle.framework"
codesign --verify --strict "$dest/bin/sign_update"
