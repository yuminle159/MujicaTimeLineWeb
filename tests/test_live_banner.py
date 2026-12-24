from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

import openpyxl

import generate_all


class LiveBannerTest(unittest.TestCase):
    def test_optional_banner_preserves_kv_and_id(self):
        book = openpyxl.Workbook()
        sheet = book.active
        sheet.title = "lives"
        sheet.append(["live_name", "live_date", "kv"])
        sheet.append(["Concert", "2026/12/4", "images/key.webp"])
        with TemporaryDirectory() as folder:
            path = Path(folder) / "data.js"
            with patch.dict(generate_all.OUTPUTS, live=str(path)):
                generate_all.generate_live(book)
                before = path.read_text(encoding="utf-8")
                self.assertIn('    banner: "",', before)
                self.assertIn('    kv: "../images/key.webp",', before)
                sheet["D1"] = "banner"
                for value, expected in [
                    ("assets/site/ave.webp", "../assets/site/ave.webp"),
                    ("../images/stage.webp", "../images/stage.webp"),
                    ("", ""),
                ]:
                    sheet["D2"] = value
                    generate_all.generate_live(book)
                    self.assertEqual(path.read_text(encoding="utf-8"),
                                     before.replace('banner: ""', f'banner: "{expected}"'))
