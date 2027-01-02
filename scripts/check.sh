#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
plutil -lint Info.plist
mkdir -p check.noindex/cache
swiftc -module-cache-path check.noindex/cache CLISetup.swift scripts/cli-test/main.swift -o check.noindex/cli-test
check.noindex/cli-test
swiftc -module-cache-path check.noindex/cache ProjectScripts.swift scripts/project-test/main.swift -o check.noindex/project-test
check.noindex/project-test
test -s LICENSE
for module in vendor/*.js; do test -s "${module%.js}-LICENSE.txt"; done
for script in build.sh test.sh scripts/*.sh; do bash -n "$script"; done
for script in bin/* shell/.zsh*; do zsh -fn "$script"; done
for script in qa.js ui/*.js site/*.js; do node --check "$script"; done
node scripts/test-links.js
node scripts/test-lens.js
node scripts/test-peek.js
python3 -B site/test_build.py
for script in bin/yatt bin/yattfetch bin/tinyfetch; do test -x "$script"; done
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
def exact_path(path):
    # Default macOS filesystems ignore case, while GitHub links do not.
    current = Path(".")
    for part in Path(path).parts:
        if part == ".." or part not in {p.name for p in current.iterdir()}:
            return False
        current /= part
    return current.exists()

for doc in ("README.md", "README-RU.md", "ROADMAP.md", "ROADMAP-RU.md", "CONTRIBUTING.md", "CHANGELOG.md", "DESIGN.md"):
    assert exact_path(doc), doc
    body = Path(doc).read_text()
    for url in re.findall(r"\]\(([^)]+)\)", body) + re.findall(r'(?:src|href)="([^"]+)"', body):
        if not url.startswith(("https://", "#")):
            assert not url.startswith("/") and exact_path(url.split("#")[0]), (doc, url)
print(f"Verified {len(catalog)} translations and local documentation links.")
PY
python3 scripts/test_release_notes.py
python3 scripts/appcast.py --check
