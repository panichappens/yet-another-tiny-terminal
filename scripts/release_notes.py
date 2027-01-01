#!/usr/bin/env python3
"""Check the bundle and changelog, and emit the notes for one release."""
import argparse
import datetime
import plistlib
import re
from pathlib import Path

root = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("--tag", help="Require a matching vMAJOR.MINOR.PATCH tag")
parser.add_argument("--branch", help="Require a matching release/MAJOR.MINOR.PATCH branch")
args = parser.parse_args()
info = plistlib.loads((root / "Info.plist").read_bytes())
version = info["CFBundleShortVersionString"]
number = r"(?:0|[1-9]\d*)"
semver = rf"{number}\.{number}\.{number}"
if not re.fullmatch(semver, version) or not info["CFBundleVersion"].isdigit():
    parser.error("Invalid bundle version or build number")
if args.tag is not None and args.tag != f"v{version}":
    parser.error(f"Expected tag v{version}")
if args.branch is not None and args.branch != f"release/{version}":
    parser.error(f"Expected branch release/{version}")

text = (root / "CHANGELOG.md").read_text(encoding="utf-8")
text = re.split(r"^\[Unreleased\]:", text, maxsplit=1, flags=re.MULTILINE)[0]
sections = re.split(r"^## ", text, flags=re.MULTILINE)[1:]
if not sections or sections[0].splitlines()[0] != "[Unreleased]":
    parser.error("The changelog must start with an Unreleased section")
notes = {}
previous_version = None
for section in sections[1:]:
    title, _, body = section.partition("\n")
    match = re.fullmatch(rf"\[({semver})\] - (\d{{4}}-\d{{2}}-\d{{2}})", title)
    if not match:
        parser.error(f"Invalid release heading {title!r}")
    key, date = match.groups()
    current_version = tuple(map(int, key.split(".")))
    if previous_version is not None and current_version >= previous_version:
        parser.error("Release versions must be unique and listed newest first")
    previous_version = current_version
    try:
        datetime.date.fromisoformat(date)
    except ValueError:
        parser.error(f"Invalid release date for {key}")
    if not re.search(r"^- \S", body, re.MULTILINE):
        parser.error(f"Empty release entry for {key}")
    notes[key] = body.strip()
if not notes or next(iter(notes)) != version:
    parser.error(f"The newest changelog entry must match {version}")
print(notes[version])
