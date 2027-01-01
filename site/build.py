#!/usr/bin/env python3
"""Build a static site from the public update feed. No client-side API or npm."""
import argparse
from html import escape
from pathlib import Path
import re
import shutil
import xml.etree.ElementTree as ET

BASE = Path(__file__).resolve().parent
REPO = "https://github.com/panichappens/yet-another-tiny-terminal"
NS = "{http://www.andymatuschak.org/xml-namespaces/sparkle}"


def bullets(notes):
    lines = [line.strip() for line in notes.strip().splitlines() if line.strip()]
    if not lines or not all(line.startswith("• ") for line in lines):
        raise ValueError("Missing or invalid localized release notes")
    return "".join(f"<li>{escape(line[2:])}</li>" for line in lines)


def render(feed):
    channel = ET.parse(feed).find("channel")
    if channel.findtext(NS + "bundleIdentifier") != "local.frappe.tinyterminal":
        raise ValueError("Wrong update feed")
    item = channel.find("item")
    version = item.findtext(NS + "shortVersionString", "")
    minimum = item.findtext(NS + "minimumSystemVersion", "")
    if not re.fullmatch(r"\d+\.\d+\.\d+", version) or not re.fullmatch(r"\d+(\.\d+){1,2}", minimum):
        raise ValueError("Invalid version")
    dmg = f"{REPO}/releases/download/v{version}/yatt-{version}-arm64.dmg"
    if item.find("enclosure").get("url") != dmg:
        raise ValueError("Unexpected installer URL")
    en, ru = item.findtext("description", "").split("\n\nРусский\n")
    values = dict(REPO=REPO, VERSION=version, MAC=minimum, DMG=dmg, EN=bullets(en), RU=bullets(ru))
    page = (BASE / "page.html").read_text(encoding="utf-8")
    return re.sub(r"@@([A-Z]+)@@", lambda m: values[m[1]], page)


def build(feed, out):
    page = render(feed)
    out.mkdir(parents=True, exist_ok=True)
    for name in ("style.css", "app.js", "start.js"):
        shutil.copyfile(BASE / name, out / name)
    shutil.copyfile(BASE.parent / "Frost.svg", out / "icon.svg")
    shutil.copyfile(BASE.parent / "LICENSE", out / "license.txt")
    (out / "images").mkdir(exist_ok=True)
    for feature in ("scripts", "history", "workspace", "panes", "git"):
        for lang in ("en", "ru"):
            for mode in ("light", "dark"):
                pic = f"{feature}-{lang}-{mode}.png"
                shutil.copyfile(BASE / "images" / pic, out / "images" / pic)
    file = out / "index.html"
    file.write_text(f"""<!doctype html>
<html lang="en" data-mode="light">
<head>
  <meta name="color-scheme" content="light dark">
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="description" content="yatt is a terminal for macOS on Apple silicon. Group zsh tabs into workspaces, split panes and search command output across tabs.">
  <meta name="referrer" content="no-referrer">
  <title>yatt — Yet Another Tiny Terminal for macOS</title>
  <link rel="icon" href="icon.svg" type="image/svg+xml">
  <link rel="stylesheet" href="style.css">
  <script defer src="app.js"></script>
  <script defer src="start.js"></script>
</head>
<body>
{page}
</body>
</html>
""", encoding="utf-8")
    print(file)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--feed", type=Path, required=True, help="appcast.xml from the latest public release")
    parser.add_argument("--output", type=Path, default=BASE.parent / "dist" / "site")
    args = parser.parse_args()
    build(args.feed, args.output)
