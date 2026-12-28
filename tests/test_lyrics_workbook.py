import unittest
from pathlib import Path
from tempfile import TemporaryDirectory

from openpyxl import Workbook

from lyrics_workbook import HEADERS, RULES, load_lyrics, read_lyrics
from maintenance import create_backup


class LyricRows(unittest.TestCase):
    def setUp(self):
        self.book = Workbook()
        self.book.active.title = RULES
        self.sheet = self.book.create_sheet("short title")
        self.sheet.append(["song_name", "song?"])
        self.sheet.append(HEADERS)

    def test_roundtrip(self):
        for row in [[1, " A\nB", "甲"], [], [2, "C", "乙"], [], [], [],
                    [3, "D ", "丙"], ["日文尾空行"], [None, None, None, "note"]]:
            self.sheet.append(row)
        with TemporaryDirectory() as root:
            folder = Path(root) / "_data"
            folder.mkdir()
            self.book.save(folder / "lyrics.xlsx")
            Workbook().save(folder / "data.xlsx")
            backup = create_backup(Path(root))
            for file in folder.iterdir():
                self.assertEqual(file.read_bytes(), (backup / file.name).read_bytes())
            book = load_lyrics(backup)
            try:
                rows, warnings = read_lyrics(book, {"song?"})
            finally:
                book.close()
        self.assertFalse(warnings)
        self.assertEqual(rows["song?"]["lyrics_jp"], " A\nB" + r"\n\nC\n\n\n\nD \n")
        self.assertEqual(rows["song?"]["lyrics_cn"], r"甲\n\n乙\n\n\n\n丙")

    def test_missing_translation_keeps_position(self):
        self.sheet.append([1, "a", "甲"])
        self.sheet.append([2, "b", None])
        self.sheet.append([3, "c", "丙"])
        rows, warnings = read_lyrics(self.book, {"song?"})
        self.assertEqual(len(warnings), 1)
        self.assertEqual(rows["song?"]["lyrics_cn"], r"甲\n\n丙")

    def test_duplicate_key(self):
        self.book.copy_worksheet(self.sheet)
        with self.assertRaises(ValueError):
            read_lyrics(self.book, {"song?"})
