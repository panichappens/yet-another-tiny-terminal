"""Verify publication boundaries without changing real release metadata."""
import plistlib
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile

with tempfile.TemporaryDirectory() as directory:
    root = Path(directory)
    script = root / "scripts" / "release_notes.py"
    script.parent.mkdir()
    shutil.copyfile(Path(__file__).with_name(script.name), script)
    info = {"CFBundleShortVersionString": "1.10.0", "CFBundleVersion": "23"}
    (root / "Info.plist").write_bytes(plistlib.dumps(info))
    current = "## [1.10.0] - 2027-01-01\n\n### Added\n\n- Current feature.\n"
    older = "## [1.9.0] - 2026-12-01\n\n- Older change.\n"

    def check(notes, tag="v1.10.0", branch="release/1.10.0", valid=False):
        body = "## [Unreleased]\n\n- Future work.\n\n" + notes
        (root / "CHANGELOG.md").write_text(body + "\n[Unreleased]: https://example.org\n")
        result = subprocess.run(
            [sys.executable, str(script), "--tag", tag, "--branch", branch],
            capture_output=True, text=True,
        )
        if valid:
            assert result.returncode == 0, result.stderr
            assert result.stdout == "### Added\n\n- Current feature.\n", result.stdout
        else:
            assert result.returncode == 2 and "error:" in result.stderr, result

    check(current + older, valid=True)
    check(current, tag="v1.9.0")
    check(current, branch="release/1.9.0")
    check(older)
    check(current + current)
    check(current + older.replace("1.9.0", "1.11.0"))
    check(current.replace("01-01", "02-30"))
    check(current.replace("- Current feature.", ""))
    print("Verified release notes, dates, version order, tag and release branch.")
