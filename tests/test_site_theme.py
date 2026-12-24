import json
from pathlib import Path
import re
import unittest
from urllib.parse import urlsplit

import build_site


ROOT = Path(__file__).resolve().parents[1]


class SiteThemeTests(unittest.TestCase):
    def test_shared_files_are_published(self):
        for folder in ("assets", "theme", "js"):
            self.assertIn(folder, build_site.SHARED_DIRECTORIES)
        for page in ("", *build_site.PAGE_FILES):
            path = ROOT / page / "index.html"
            html = path.read_text(encoding="utf-8")
            with self.subTest(page=page):
                self.assertNotIn("srcdoc=", html)
                if page:
                    self.assertIn(f'data-book="{page}"', html)
                    self.assertIn("js/section.js", html)
                self.assertLess(html.index("js/featured.js"), html.index("js/site.js"))
                self.assertLess(html.index("js/curation.js"), html.index("js/site.js"))
                for link in build_site.HTML_REFERENCE_RE.findall(html):
                    url = urlsplit(link)
                    if not url.scheme and url.path:
                        self.assertTrue((path.parent / url.path).is_file(), link)

    def test_local_theme_assets(self):
        for path in (ROOT / "theme").glob("*.css"):
            text = path.read_text(encoding="utf-8")
            # Quoted SVG data URLs may contain nested url(%23...) references.
            for match in re.finditer(r"""url\((?:"([^"]*)"|'([^']*)'|([^)]*))\)""", text):
                ref = next(value for value in match.groups() if value is not None)
                if ref.startswith(("data:", "#")):
                    continue
                self.assertTrue((path.parent / urlsplit(ref).path).is_file(), ref)

    def test_programmes_link_to_catalogue(self):
        script = (ROOT / "search-index.js").read_text(encoding="utf-8")
        records = json.loads(script.split(" = ", 1)[1].strip().rstrip(";"))
        ids = {row["key"] for row in records}
        self.assertEqual(len(ids), len(records))
        for row in records:
            if row["type"] != "live":
                continue
            for song_id, title in row["tracks"]:
                if song_id:
                    self.assertIn("song:" + song_id, ids, title)
