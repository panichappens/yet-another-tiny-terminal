import contextlib
import io
import json
from html import escape
import re
from pathlib import Path
import tempfile
import unittest

import build

SAMPLE = f"""<rss xmlns:sparkle="http://www.andymatuschak.org/xml-namespaces/sparkle">
<channel><sparkle:bundleIdentifier>local.frappe.tinyterminal</sparkle:bundleIdentifier>
<item><sparkle:shortVersionString>5.6.7</sparkle:shortVersionString>
<sparkle:minimumSystemVersion>14.2</sparkle:minimumSystemVersion>
<description>• Check &lt;status&gt;

Русский
• Открыть &amp; проверить</description>
<enclosure url="{build.REPO}/releases/download/v5.6.7/yatt-5.6.7-arm64.dmg"/>
</item></channel></rss>"""


class LandingPage(unittest.TestCase):
    def test_build(self):
        with tempfile.TemporaryDirectory() as temporary:
            output = Path(temporary) / "dist"
            feed = Path(temporary) / "appcast.xml"
            feed.write_text(SAMPLE, encoding="utf-8")
            with contextlib.redirect_stdout(io.StringIO()):
                build.build(feed, output)
            self.assertEqual(len(list(output.glob("*.html"))), 1)
            path = output / "index.html"
            page = path.read_text(encoding="utf-8")
            self.assertNotIn("@@", page)
            self.assertIn('yatt-5.6.7-arm64.dmg.sha256"', page)
            self.assertIn("Check &lt;status&gt;", page)
            self.assertIn("Открыть &amp; проверить", page)
            self.assertIn("macOS 14.2+", page)
            self.assertIn('href="license.txt" rel="license"', page)
            self.assertIn('<code>brew install --cask panichappens/tap/yatt</code>', page)
            self.assertIn('id="install"', page)
            self.assertIn('id="demo"', page)
            self.assertLess(page.index('src="demo.js"'), page.index('src="app.js"'))
            script = (output / "demo.js").read_text(encoding="utf-8")
            for name in ("elements.js", "lens-data.js", "lens.js"):
                self.assertIn((build.BASE.parent / "ui" / name).read_text(encoding="utf-8"), script)
            self.assertNotIn("messageHandlers", script)
            self.assertEqual((output / "lens.css").read_bytes(), (build.BASE.parent / "ui/lens.css").read_bytes())
            self.assertEqual((output / "license.txt").read_bytes(), (build.BASE.parent / "LICENSE").read_bytes())
            self.assertIn('data-mode="light"', page)
            self.assertIn('class="yt-intro"', page)
            for name in ("panes", "scripts", "workspace", "history", "git"):
                for lang in ("ru", "en"):
                    for mode in ("light", "dark"):
                        self.assertTrue((output / f"images/{name}-{lang}-{mode}.png").is_file())

    def test_release_history(self):
        notes = next(notes for tag, _, notes in build.history() if tag == "1.3.0")
        description = "\n\nРусский\n".join("\n".join("• " + line for line in group) for group in notes)
        feed = SAMPLE.replace("5.6.7", "1.3.0").replace(
            "<item>", "<item><pubDate>Fri, 01 Jan 2027 16:24:23 GMT</pubDate>")
        feed = re.sub(r"<description>.*?</description>", f"<description>{escape(description)}</description>",
                      feed, flags=re.DOTALL)
        page = build.render(io.StringIO(feed))
        self.assertEqual(re.findall(r'data-release="([^"]+)"', page), ["1.3.0", "1.2.1", "1.2.0", "1.1.0"])
        self.assertIn('datetime="2027-01-01"', page)
        self.assertIn('<kbd>⌘⌥R</kbd>', page)
        self.assertIn('<code>yatt doctor</code>', page)
        self.assertIn('/releases/tag/v1.2.0"', page)
        self.assertNotIn('/releases/download/v1.2.0', page)
        self.assertEqual(page.count('data-i="latest"'), 1)
        self.assertNotIn("Installation and project news", page)

    def test_feed_precedes_editorial_copy_and_future_releases(self):
        # A release branch may have been merged before the tag has been published.
        page = build.render(io.StringIO(SAMPLE.replace("5.6.7", "1.2.0")))
        self.assertEqual(re.findall(r'data-release="([^"]+)"', page), ["1.2.0", "1.1.0"])
        self.assertIn('class="yt-bullets"><li>Check &lt;status&gt;</li>', page)
        self.assertIn("Открыть &amp; проверить", page)
        self.assertNotIn("yatt --ports", page)
        self.assertNotIn("yatt doctor</code>", page)

    def test_highlight_translations_and_icons(self):
        summaries = json.loads((build.BASE / "highlights.json").read_text(encoding="utf-8"))
        template = (build.BASE / "page.html").read_text(encoding="utf-8")
        for version, release in summaries.items():
            with self.subTest(version=version):
                self.assertEqual(len(release["title"]), 2)
                self.assertTrue(release["items"])
                for item in release["items"]:
                    self.assertIn(f'id="change-{item["icon"]}"', template)
                    for lang in ("en", "ru"):
                        self.assertEqual(len(item[lang]), 2)
                        self.assertTrue(all(item[lang]))

    def test_roadmap_follows_published_version(self):
        for version, expected in (("1.4.0", ["1.5.0", "1.6.0", "1.7.0", "2.0.0"]),
                                  ("1.5.0", ["1.6.0", "1.7.0", "2.0.0"]),
                                  ("2.0.0", [])):
            with self.subTest(version=version):
                page = build.render(io.StringIO(SAMPLE.replace("5.6.7", version)))
                self.assertIn('href="#roadmap"', page)
                self.assertIn('id="roadmap"', page)
                self.assertIn('/blob/main/ROADMAP.md"', page)
                track, panels = build.roadmap(version)
                self.assertEqual(re.findall(r'data-milestone="([^"]+)"', track), expected)
                self.assertEqual(re.findall(r'data-plan="([^"]+)"', panels), expected)
                self.assertEqual(track.count('aria-pressed="true"'), int(bool(expected)))
                self.assertEqual(panels.count('aria-hidden="false"'), int(bool(expected)))
                for tag in expected:
                    self.assertIn(f'aria-controls="plan-{tag}"', track)
                    self.assertIn(f'id="plan-{tag}"', panels)
                    self.assertIn(f'data-sketch="{tag}"', page)
                    self.assertNotIn(f'/releases/download/v{tag}/', page)

    def test_roadmap_translation_and_labels(self):
        track, panels = build.roadmap("1.4.0")
        for value in ("Next", "Следующая", "Research", "Исследование"):
            self.assertIn(value, track)
        for value in ("Commands and output", "Команды и вывод", "Port forwarding", "Проброс портов"):
            self.assertIn(value, panels)
        self.assertIn('Detachable Peek windows', panels)
        self.assertIn('Отрывные блоки Peek', panels)
        self.assertIn('Searchable settings', panels)
        self.assertIn('Настройки с поиском', panels)
        self.assertEqual(panels.count('<li>'), 21)
        self.assertEqual(panels.count('lang="en"'), panels.count('lang="ru"'))

    def test_invalid_feed(self):
        for old, new in [("local.frappe", "other"), ("14.2", "invalid"),
                         ("Русский", "absent"), ("arm64", "intel"),
                         (build.REPO, "https://example.org")]:
            with self.subTest(replacement=new), self.assertRaises(ValueError):
                build.render(io.StringIO(SAMPLE.replace(old, new)))


if __name__ == "__main__":
    unittest.main()
