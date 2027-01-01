import contextlib
import io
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
            self.assertEqual((output / "license.txt").read_bytes(), (build.BASE.parent / "LICENSE").read_bytes())
            self.assertIn('data-mode="light"', page)
            self.assertIn('class="yt-intro"', page)
            for name in ("panes", "scripts", "workspace", "history", "git"):
                for lang in ("ru", "en"):
                    for mode in ("light", "dark"):
                        self.assertTrue((output / f"images/{name}-{lang}-{mode}.png").is_file())

    def test_invalid_feed(self):
        for old, new in [("local.frappe", "other"), ("14.2", "invalid"),
                         ("Русский", "absent"), ("arm64", "intel"),
                         (build.REPO, "https://example.org")]:
            with self.subTest(replacement=new), self.assertRaises(ValueError):
                build.render(io.StringIO(SAMPLE.replace(old, new)))


if __name__ == "__main__":
    unittest.main()
