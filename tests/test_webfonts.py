import tempfile
import unittest
import re
from pathlib import Path
from unittest.mock import patch

from fontTools.ttLib import TTFont

import webfonts


ROOT = Path(__file__).resolve().parents[1]


class WebFontTests(unittest.TestCase):
    def test_published_fonts_cover_site_and_are_static_regular(self):
        expected = {ord(c) for c in webfonts.site_characters(ROOT) if webfonts.HAN.fullmatch(c)}
        songs = (ROOT / "songs/data.js").read_text(encoding="utf-8")
        japanese = re.findall(r'^\s*(?:name|lyrics)_jp: "(.*)"', songs, re.MULTILINE)
        for scene in (ROOT / "_data/mc/小剧场").glob("*.md"):
            japanese.append(scene.read_text(encoding="utf-8-sig").split("[translation]")[0])
        jp_chars = {ord(c) for c in "".join(japanese) if webfonts.HAN.fullmatch(c) or "ぁ" <= c <= "ヿ"}
        self.assertIn(ord("残"), jp_chars)
        css = (ROOT / "theme/fonts.css").read_text(encoding="utf-8")
        for family in webfonts.FAMILIES:
            path = ROOT / "theme" / (family + ".woff2")
            self.assertIn("url(" + path.name + "?v=", css)
            self.assertEqual(css.count("font-family:" + family + ";"), 1)
            with TTFont(path) as font:
                self.assertNotIn("fvar", font)
                self.assertEqual(font["OS/2"].usWeightClass, 400)
                self.assertEqual(font["name"].getDebugName(2), "Regular")
                jp = family.startswith("Ja")
                self.assertIn("JP" if jp else "SC", font["name"].getDebugName(6))
                self.assertFalse((jp_chars if jp else expected).difference(font.getBestCmap()))

    def test_content_unchanged_reuses_fonts_and_new_character_updates_all(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            theme = root / "theme"
            theme.mkdir()
            sheet = theme / "fonts.css"
            sheet.write_text("@font-face{font-family:Reg;src:url(Reg.woff)}", encoding="utf-8")
            page = root / "index.html"
            page.write_text('<link href="theme/fonts.css?v=old">月亮', encoding="utf-8")
            articles = root / "interview/articles"
            articles.mkdir(parents=True)
            article = articles / "new.js"
            source = root / "test.ttf"
            source.write_bytes(b"source")
            with patch.object(webfonts, "_source", return_value=source), patch.object(
                webfonts, "_subset", return_value=b"wOF2" + bytes(4) + (12).to_bytes(4, "big")
            ) as subset:
                first = webfonts.update_webfonts(root)
                article.write_text("月亮月亮", encoding="utf-8")
                self.assertEqual(first, webfonts.update_webfonts(root))
                self.assertEqual(subset.call_count, len(webfonts.FAMILIES))
                article.write_text("月亮落下了", encoding="utf-8")
                second = webfonts.update_webfonts(root)
                self.assertNotEqual(first, second)
                self.assertEqual(subset.call_count, 2 * len(webfonts.FAMILIES))
                self.assertIn("落", subset.call_args.args[1])
                webfonts.version_font_links(root, second)
                self.assertIn("fonts.css?v=" + second, page.read_text(encoding="utf-8"))
                css = sheet.read_text(encoding="utf-8")
                self.assertIn("Reg.woff", css)
                self.assertEqual(css.count(".woff2?v="), len(webfonts.FAMILIES))
                article.write_text("月亮又落下了", encoding="utf-8")
                subset.side_effect = [b"partial", ValueError("缺少汉字")]
                with self.assertRaises(ValueError):
                    webfonts.update_webfonts(root)
                self.assertEqual(sheet.read_text(encoding="utf-8"), css)
                self.assertTrue(webfonts._valid_woff2(theme / "Ser.woff2"))

    def test_removals_reuse_fonts_and_substitutions_keep_old_characters(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            theme = root / "theme"
            theme.mkdir()
            sheet = theme / "fonts.css"
            sheet.write_text("", encoding="utf-8")
            page = root / "index.html"
            source = root / "test.ttf"
            source.write_bytes(b"original")
            with patch.object(webfonts, "_source", return_value=source), patch.object(
                webfonts, "_subset", return_value=b"wOF2" + bytes(4) + (12).to_bytes(4, "big")
            ) as subset:
                page.write_text("月光と星", encoding="utf-8")
                first = webfonts.update_webfonts(root)
                timestamps = {p: p.stat().st_mtime_ns for p in theme.iterdir()}
                subset.reset_mock()
                for text in ("月", "星と月光", "月光"):
                    page.write_text(text, encoding="utf-8")
                    with patch.object(webfonts, "_source", side_effect=FileNotFoundError):
                        self.assertEqual(webfonts.update_webfonts(root), first)
                subset.assert_not_called()
                self.assertEqual({p: p.stat().st_mtime_ns for p in theme.iterdir()}, timestamps)

                page.write_text("月夜と星", encoding="utf-8")
                second = webfonts.update_webfonts(root)
                self.assertNotEqual(first, second)
                self.assertEqual(subset.call_count, len(webfonts.FAMILIES))
                self.assertTrue(set("月夜光と星") <= subset.call_args.args[1])
                page.write_text("月光", encoding="utf-8")
                self.assertEqual(webfonts.update_webfonts(root), second)
                self.assertEqual(subset.call_count, len(webfonts.FAMILIES))

                source.write_bytes(b"revised")
                third = webfonts.update_webfonts(root)
                self.assertNotEqual(second, third)
                self.assertEqual(subset.call_count, 2 * len(webfonts.FAMILIES))
                (theme / "Ser.woff2").write_bytes(b"broken")
                self.assertEqual(webfonts.update_webfonts(root), third)
                self.assertEqual(subset.call_count, 2 * len(webfonts.FAMILIES) + 1)
                with patch.object(webfonts, "RECIPE", "regular-v2"):
                    self.assertNotEqual(webfonts.update_webfonts(root), third)

    def test_existing_fonts_without_cache_and_standalone_public_build(self):
        import shutil

        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            public = root / "public"
            for folder in (root, public):
                (folder / "theme").mkdir(parents=True)
                for name in ("fonts.css", *(f + ".woff2" for f in webfonts.FAMILIES)):
                    shutil.copyfile(ROOT / "theme" / name, folder / "theme" / name)
                (folder / "index.html").write_text("月", encoding="utf-8")
            with patch.object(webfonts, "_source", side_effect=FileNotFoundError), patch.object(
                webfonts, "_subset", side_effect=AssertionError("existing fonts should be reused")
            ):
                version = webfonts.update_webfonts(root)
                self.assertEqual(webfonts.update_webfonts(public, cache_root=root), version)
                self.assertFalse((public / "_build").exists())
