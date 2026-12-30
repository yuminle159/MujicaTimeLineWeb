import unittest
from datetime import date
from pathlib import Path
from runpy import run_path

import openpyxl

import generate_all as gen


replace_batch = run_path(str(Path(__file__).resolve().parents[1] /
    ".agents/skills/update-mujica-daily/scripts/latest_batch.py"))["replace_batch"]


class LatestBatchTests(unittest.TestCase):
    def setUp(self):
        self.wb = openpyxl.Workbook()
        self.ws = self.wb.active
        self.ws.title = "something_new"
        self.ws.append(["content_type", "content_ref", "update_date", "show", "update_note"])
        self.ws.append(["interview", "旧文", "2026/12/28", "yes", "旧说明"])
        self.day = date(2026, 12, 29)
        self.tl = self.wb.create_sheet("timeline")
        self.tl.append(["date", "title", "category", "tag", "media_type", "media_src", "group"])
        self.tl.append(["2026/12/25", "观剧", "personal", "private", "image", "images/a.webp"])
        self.tl.append(["2026/12/25", "观剧", "personal", "private", "image", "images/b.webp"])
        section = self.wb.create_sheet("programs")
        section.append(["program_id", "program", "episode", "title"])
        section.append(["radio-2", "广播", "#2", "第二回"])
        gallery = self.wb.create_sheet("gallery_images")
        gallery.append(["filename", "tags"])
        gallery.append(["images/c.webp", ""])
        gallery.append(["images/d.webp", "除外"])

    def shown(self):
        return gen.resolve_something_new(self.wb, gen.read_sheet(self.wb, "something_new"))

    def test_same_day_updates_accumulate_and_retry_reuses_rows(self):
        entries = [("timeline", "观剧", "新增互动"), ("program", "radio-2", "新增回放")]
        replace_batch(self.wb, entries, self.day)
        actual = self.shown()
        self.assertEqual([r["update_note"] for r in actual], ["新增互动", "新增回放"])
        self.assertEqual(actual[0]["image"], "images/a.webp")
        self.assertEqual(actual[0]["href"], "timeline/index.html#timeline=" +
                         gen.hash_id("2026/12/25", "观剧", "personal", "private"))
        self.assertEqual(actual[1]["href"], "programs/index.html#program=radio-2")
        replace_batch(self.wb, entries, self.day)
        self.assertEqual(self.ws.max_row, 4)
        replace_batch(self.wb, [("gallery", "images/c.webp", "新增返图")], self.day)
        self.assertEqual([r[3] for r in list(self.ws.values)[1:]], [0, 1, 1, 1])
        self.assertEqual(self.shown()[-1]["href"], "gallery/index.html#gallery=" + gen.hash_id("images/c.webp"))
        replace_batch(self.wb, entries, date(2026, 12, 30))
        self.assertEqual([r[3] for r in list(self.ws.values)[1:]], [0, 0, 0, 0, 1, 1])
        self.assertEqual(self.ws["E2"].value, "旧说明")

    def test_no_news_or_invalid_batch_preserves_old_selection(self):
        before = list(self.ws.values)
        replace_batch(self.wb, [], self.day)
        for bad in [[("gallery", "images/d.webp", "隐藏图")],
                    [("timeline", "观剧", "新增"), ("timeline", "不存在", "更新")],
                    [("timeline", "观剧", "新增"), ("timeline", "2026/12/25 | 观剧", "重复")]]:
            with self.assertRaises(ValueError):
                replace_batch(self.wb, bad, self.day)
        self.assertEqual(before, list(self.ws.values))

    def test_duplicate_title_group_range_and_legacy_sheet(self):
        for day in ("2026/12/27", "2026/12/28"):
            self.tl.append([day, "观剧", "personal", "private", "", "", "两天"])
        with self.assertRaises(ValueError):
            replace_batch(self.wb, [("timeline", "观剧", "歧义")], self.day)
        replace_batch(self.wb, [("timeline", "2026/12/27 | 观剧", "两日记录")], self.day)
        self.ws.delete_cols(5)
        item, = self.shown()
        self.assertEqual(item["update_note"], "")
        self.assertEqual(item["key"], "timeline:" + gen.hash_id("2026/12/27 ~ 2026/12/28", "观剧", "personal", "private"))
