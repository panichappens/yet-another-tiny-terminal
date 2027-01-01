#!/usr/bin/env python3
"""Build a bilingual, signed Sparkle feed for the exact release DMG."""
import argparse
import base64
from datetime import datetime, timezone
from email.utils import format_datetime
import os
from pathlib import Path
import plistlib
import re
import subprocess
import sys
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
RELEASES = "https://github.com/panichappens/yet-another-tiny-terminal/releases"
NAMESPACE = "http://www.andymatuschak.org/xml-namespaces/sparkle"
ET.register_namespace("sparkle", NAMESPACE)


def localized_notes(markdown):
    sections = re.split(r"^### (.+)$", markdown, flags=re.MULTILINE)
    summaries = []
    for language in ("English", "Русский"):
        matches = [body for title, body in zip(sections[1::2], sections[2::2]) if title == language]
        if len(matches) != 1 or not matches[0].strip().startswith("- "):
            raise ValueError(f"Expected one '### {language}' section with release highlights")
        text = re.sub(r"^- ", "• ", matches[0].strip(), flags=re.MULTILINE)
        if len(text) > 500:
            raise ValueError(f"Keep the {language} update summary under 500 characters")
        summaries.append(text)
    return "\n\nРусский\n".join(summaries)


def make_feed(info, notes, length, signature):
    version = info["CFBundleShortVersionString"]
    ns = "{" + NAMESPACE + "}"
    root = ET.Element("rss", version="2.0")
    channel = ET.SubElement(root, "channel")
    ET.SubElement(channel, "title").text = "yatt"
    ET.SubElement(channel, "link").text = RELEASES
    ET.SubElement(channel, ns + "bundleIdentifier").text = info["CFBundleIdentifier"]
    item = ET.SubElement(channel, "item")
    ET.SubElement(item, "title").text = f"yatt {version}"
    ET.SubElement(item, "pubDate").text = format_datetime(datetime.now(timezone.utc), usegmt=True)
    ET.SubElement(item, ns + "version").text = info["CFBundleVersion"]
    ET.SubElement(item, ns + "shortVersionString").text = version
    ET.SubElement(item, ns + "minimumSystemVersion").text = info["LSMinimumSystemVersion"]
    ET.SubElement(item, "description", {ns + "descriptionFormat": "plain-text"}).text = notes
    ET.SubElement(item, "enclosure", {
        "url": f"{RELEASES}/download/v{version}/yatt-{version}-arm64.dmg",
        "type": "application/octet-stream", "length": str(length), ns + "edSignature": signature,
    })
    return ET.ElementTree(root)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="Validate metadata without signing")
    parser.add_argument("--signer", type=Path, help="Verified Sparkle sign_update executable")
    parser.add_argument("--account", help="Use a local macOS Keychain account instead of CI")
    args = parser.parse_args()
    secret = os.environ.pop("SPARKLE_PRIVATE_KEY", "").strip().encode()
    info = plistlib.loads((ROOT / "Info.plist").read_bytes())
    version = info["CFBundleShortVersionString"]
    notes = localized_notes(subprocess.check_output(
        [sys.executable, ROOT / "scripts/release_notes.py", "--tag", f"v{version}"], text=True))
    if (info["SUFeedURL"] != RELEASES + "/latest/download/appcast.xml"
            or len(base64.b64decode(info["SUPublicEDKey"], validate=True)) != 32
            or info["SUScheduledCheckInterval"] != 86400
            or not all(info[flag] for flag in ("SUVerifyUpdateBeforeExtraction", "SURequireSignedFeed",
                                              "SURequireFeedBundleIdentifier"))):
        parser.error("Invalid Sparkle configuration")
    if args.check:
        print("Verified Sparkle configuration and both release summaries.")
        return
    if not args.signer or bool(args.account) == bool(secret):
        parser.error("Expected --signer and exactly one signing key source")
    key = ["--account", args.account] if args.account else ["--ed-key-file", "-"]

    def sign(*arguments):
        return subprocess.check_output([args.signer, *key, *arguments], input=secret).decode().strip()

    dmg = ROOT / "dist" / f"yatt-{version}-arm64.dmg"
    feed = dmg.with_name("appcast.xml")
    signature = sign("-p", dmg)
    # Verify against the public key in the app, even if a different secret is configured.
    subprocess.run(["swift", ROOT / "scripts/verify-update.swift", ROOT / "Info.plist", dmg, signature],
                   check=True)
    tree = make_feed(info, notes, dmg.stat().st_size, signature)
    tree.write(feed, encoding="utf-8", xml_declaration=True)
    sign(feed)
    sign("--verify", feed)
    print(f"Verified the signed feed and {dmg.name} for build {info['CFBundleVersion']}.")


if __name__ == "__main__":
    main()
