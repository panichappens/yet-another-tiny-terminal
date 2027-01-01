#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
plutil -lint Info.plist
for script in build.sh test.sh scripts/*.sh; do bash -n "$script"; done
for script in bin/* shell/.zsh*; do zsh -fn "$script"; done
for script in qa.js ui/*.js; do node --check "$script"; done
for script in bin/yattfetch bin/tinyfetch; do test -x "$script"; done
python3 scripts/release_notes.py >/dev/null
python3 - <<'PY'
import json
import re
from pathlib import Path

catalog = json.loads(Path("ui/en.json").read_text())
for source, value in catalog.items():
    slots = lambda text: sorted(re.findall(r"\{\d+\}", text))
    assert value.strip() and slots(source) == slots(value), source
for path in [*Path("ui").glob("*.js"), *Path(".").glob("*.swift")]:
    for label in re.findall(r"""\btr\((?:'([^'\n]*)'|"([^"\n]*)")""", path.read_text()):
        key = label[0] or label[1]
        assert key in catalog, f"Missing English translation in {path} for {key}"
for doc in ("README.md", "readme-ru.md", "CONTRIBUTING.md", "CHANGELOG.md"):
    body = Path(doc).read_text()
    for url in re.findall(r"\]\(([^)]+)\)", body) + re.findall(r'(?:src|href)="([^"]+)"', body):
        if not url.startswith(("https://", "#")):
            assert not url.startswith("/") and Path(url.split("#")[0]).exists(), (doc, url)
print(f"Verified {len(catalog)} translations and local documentation links.")
PY
# An incorrect version must never publish a release.
if python3 scripts/release_notes.py --tag v0.0.0-mismatch >/dev/null 2>&1; then
  echo "Tag mismatch was accepted" >&2
  exit 1
fi
