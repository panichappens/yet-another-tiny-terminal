#!/usr/bin/env python3
"""Build a static site from the public update feed. No client-side API or npm."""
import argparse
from email.utils import parsedate_to_datetime
from html import escape
import json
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
    return [line[2:] for line in lines]


def history():
    """Only dated releases with both Sparkle summaries are eligible for the archive."""
    changelog = (BASE.parent / "CHANGELOG.md").read_text(encoding="utf-8")
    for entry in re.split(r"^## ", changelog, flags=re.MULTILINE):
        heading = re.match(r"\[(\d+\.\d+\.\d+)\] - (\d{4}-\d{2}-\d{2})\n", entry)
        if not heading:
            continue
        sections = re.split(r"^### (.+)$", entry, flags=re.MULTILINE)
        bodies = dict(zip(sections[1::2], sections[2::2]))
        if "English" in bodies and "Русский" in bodies:
            notes = [[line[2:] for line in bodies[lang].splitlines() if line.startswith("- ")]
                     for lang in ("English", "Русский")]
            if all(notes):
                yield heading[1], heading[2], notes


def localized(pair):
    return "".join(f'<span lang="{lang}">{escape(value)}</span>' for lang, value in zip(("en", "ru"), pair))


def highlight(item):
    icon = escape(item["icon"])
    hint = ""
    if "keys" in item:
        hint = f'<kbd>{escape(item["keys"])}</kbd>'
    elif "command" in item:
        hint = f'<code>{escape(item["command"])}</code>'
    title, detail = zip(item["en"], item["ru"])
    return (f'<li><svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">'
            f'<use href="#change-{icon}"/></svg><strong>{localized(title)}</strong>{hint}'
            f'<p>{localized(detail)}</p></li>')


def version_key(tag):
    return tuple(map(int, tag.split(".")))


def release_browser(item, version, notes):
    summaries = json.loads((BASE / "highlights.json").read_text(encoding="utf-8"))
    archive = {tag: (day, changes) for tag, day, changes in history()}
    day, published_notes = archive.get(version, ("", None))
    # Never present a future changelog entry or override different notes from Sparkle.
    if published_notes != notes:
        summaries.pop(version, None)
    if item.findtext("pubDate"):
        day = parsedate_to_datetime(item.findtext("pubDate")).date().isoformat()
    archive[version] = (day, notes)
    older = [tag for tag in archive if version_key(tag) < version_key(version)]
    recent = [version] + sorted(older, key=version_key, reverse=True)[:3]

    buttons, panels = [], []
    for tag in recent:
        day, changes = archive[tag]
        latest = tag == version
        summary = summaries.get(tag)
        caption = ""
        if summary:
            caption = f'<small>{localized(summary["title"])}</small>'
            rows = '<ul class="yt-highlights">' + "".join(map(highlight, summary["items"])) + "</ul>"
        else:
            rows = "".join(f'<ul lang="{lang}" class="yt-bullets">' +
                           "".join(f"<li>{escape(note)}</li>" for note in lines) + "</ul>"
                           for lang, lines in zip(("en", "ru"), changes))
        badge = '<span class="yt-latest" data-i="latest">Latest</span>' if latest else ""
        stamp = f'<time datetime="{day}">{day}</time>' if day else ""
        buttons.append(f'<button type="button" data-release="{tag}" aria-controls="release-{tag}" '
                       f'aria-pressed="{str(latest).lower()}"><b>{tag}</b>{badge}{caption}</button>')
        panels.append(f'<article id="release-{tag}" data-notes="{tag}" aria-hidden="{str(not latest).lower()}">'
                      f'<div class="yt-release-head"><h3>yatt {tag}</h3>{stamp}'
                      f'<a href="{REPO}/releases/tag/v{tag}" target="_blank" rel="noopener noreferrer" '
                      f'data-i="notes">Release on GitHub ↗</a></div>{rows}</article>')
    return "".join(buttons), "".join(panels)


def read_roadmap(path):
    """The status table and bold list labels double as the public roadmap."""
    text = path.read_text(encoding="utf-8")
    statuses = dict(re.findall(r"^\| (\d+\.\d+\.\d+) \| ([^|]+?) \|", text, re.MULTILINE))
    plans = {}
    for section in re.split(r"^## ", text, flags=re.MULTILINE):
        heading = re.match(r"(\d+\.\d+\.\d+) · (.+)\n", section)
        if not heading:
            continue
        tag, title = heading.groups()
        features = re.findall(r"^(?:-|\d+\.) \*\*(.+?)\.\*\*", section, re.MULTILINE)
        if tag in plans or tag not in statuses or not features:
            raise ValueError(f"Check roadmap entry {tag} in {path.name}")
        plans[tag] = (title, statuses[tag], features)
    return plans


def roadmap(version):
    en, ru = (read_roadmap(BASE.parent / name) for name in ("ROADMAP.md", "ROADMAP-RU.md"))
    if en.keys() != ru.keys():
        raise ValueError("Roadmap versions differ between languages")
    steps, panels = [], []
    for tag in sorted(en, key=version_key):
        if version_key(tag) <= version_key(version):
            continue
        title, status, features = zip(en[tag], ru[tag])
        if len(features[0]) != len(features[1]):
            raise ValueError(f"Roadmap feature counts differ for {tag}")
        first = not steps
        steps.append(f'<button type="button" data-milestone="{tag}" aria-controls="plan-{tag}" '
                     f'aria-pressed="{str(first).lower()}"><b>{tag}</b><small>{localized(status)}</small></button>')
        rows = "".join(f"<li>{localized(pair)}</li>" for pair in zip(*features))
        panels.append(f'<article id="plan-{tag}" data-plan="{tag}" aria-hidden="{str(not first).lower()}">'
                      f'<small class="yt-plan-status">{localized(status)}</small>'
                      f'<h3>{localized(title)}</h3><ul>{rows}</ul></article>')
    return "".join(steps), "".join(panels)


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
    versions, releases = release_browser(item, version, [bullets(en), bullets(ru)])
    milestones, plans = roadmap(version)
    values = dict(REPO=REPO, VERSION=version, MAC=minimum, DMG=dmg, VERSIONS=versions, RELEASES=releases,
                  MILESTONES=milestones, PLANS=plans)
    page = (BASE / "page.html").read_text(encoding="utf-8")
    return re.sub(r"@@([A-Z]+)@@", lambda m: values[m[1]], page)


def build_demo(out):
    """Share the app's Lens renderer and parser, without any native bridge."""
    ui = BASE.parent / "ui"
    parts = [(ui / name).read_text(encoding="utf-8")
             for name in ("elements.js", "lens-data.js", "lens.js")]
    catalog = json.loads((ui / "en.json").read_text(encoding="utf-8"))
    labels = {key: catalog[key] for key in sorted(set(re.findall(r"tr\('([^']+)'", parts[-1])))}
    script = "\n".join(["const yattDemo = (() => {", *parts,
                        "const lensLabels = " + json.dumps(labels, ensure_ascii=False) + ";",
                        (BASE / "demo.js").read_text(encoding="utf-8"),
                        "return createDemo;", "})();"])
    (out / "demo.js").write_text(script, encoding="utf-8")
    shutil.copyfile(ui / "lens.css", out / "lens.css")


def build(feed, out):
    page = render(feed)
    out.mkdir(parents=True, exist_ok=True)
    build_demo(out)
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
  <link rel="stylesheet" href="lens.css">
  <script defer src="demo.js"></script>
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
