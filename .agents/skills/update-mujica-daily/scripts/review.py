"""Read-only daily review of the source workbook and private follow-ups."""
import argparse
from collections import defaultdict
from datetime import date, datetime, timedelta
import hashlib
import json
from pathlib import Path
import re

import sys

from openpyxl import load_workbook


ROOT = Path(__file__).resolve().parents[4]
sys.path.insert(0, str(ROOT))
from lyrics_workbook import load_lyrics, read_lyrics

PENDING = re.compile(r"预定|预计|暂定|待定|待补|待公布|未公布|未公开|予定|未定|後日発表|coming\s*soon|\bT(?:BD|BC|BA)\b", re.I)
PAPER = re.compile(r"杂志|报纸|月号|週刊|月刊|新聞|访谈|インタビュー|発行|发售|配布|发行")


def day(value):
    try:
        return datetime.strptime(re.sub(r"[./]", "-", value), "%Y-%m-%d").date()
    except ValueError:
        return None


def records(sheet):
    rows = iter(sheet.values)
    fields = [str(v).lower() for v in next(rows)]
    for n, values in enumerate(rows, 2):
        row = {k: v.strftime("%Y-%m-%d") if isinstance(v, date)
               else str(v).strip() if v is not None else ""
               for k, v in zip(fields, values) if k != "none"}
        if any(row.values()):
            yield n, row


def scan(wb, today):
    book = load_lyrics(ROOT / "_data")
    try:
        lyrics, _ = read_lyrics(book, {r["song_name"] for _, r in records(wb["songs"])})
    finally:
        book.close()
    result = {}

    def add(sheet, number, identity, when, label, reasons, near=14):
        if not reasons:
            return
        key = sheet + "-" + hashlib.sha256(identity.encode()).hexdigest()[:16]
        event = day(when)
        delta = (event - today).days if event else None
        bucket = ("核对日期" if delta is None else "稍后" if delta > near
                  else "历史" if delta < -30 else "近期")
        item = dict(ref=f"{sheet}!{number}", date=when, title=label,
                    check="、".join(reasons), bucket=bucket)
        if key in result:
            raise ValueError(f"请检查重复标识 {result[key]['ref']} / {item['ref']}")
        result[key] = item

    groups = defaultdict(list)
    for n, r in records(wb["timeline"]):
        key = r["group"] or json.dumps([r[k] for k in ("date", "title", "category", "tag")])
        groups[key].append((n, r))
    for key, rows in groups.items():
        n, r = rows[0]
        title, when = r["title"], r["date"]
        info = title + " " + r["description"]
        reasons = []
        if PENDING.search(info):
            reasons.append("预告或暂定措辞")
        if r["category"] == "organization" and r["tag"] == "program":
            if not any(x["media_type"] == "image" and x["media_src"] for _, x in rows):
                reasons.append("核对期目及播后返图（无图）")
            elif day(when) and 0 <= (today - day(when)).days <= 3:
                reasons.append("区分宣传图与返图，复查新增合照")
            if day(when) and 0 < (day(when) - today).days <= 14:
                reasons.append("核对播期与阵容")
        if r["tag"] == "book" and PAPER.search(info):
            reasons.append("核对目录、封面和访谈归档")
        add("timeline", n, key, when, title, reasons)

    programs = list(records(wb["programs"]))
    cast = {alias for _, r in programs if "ave mujica" in r["band"].lower()
            for alias in [r["cast_name"], *r["aliases"].split("|")] if alias}
    for n, r in programs:
        if not r["program_id"]:
            continue
        when = r["date"]
        reasons = [k for k in ("date", "time", "performers") if not r[k]]
        if r["time"] and not r["timezone"]:
            reasons.append("timezone")
        if PENDING.search(r["notes"] + " " + r["title"]):
            reasons.append("暂定信息")
        if cast.intersection(r["performers"].split("|")) and day(when):
            delta = (day(when) - today).days
            if -3 <= delta <= 14:
                reasons.append("核对实际播出、名单及两类时间轴")
            if delta <= 0 and not r["video_url"]:
                reasons.append("核实有无官方回放")
        add("programs", n, r["program_id"], when,
            " ".join([r["program"], r["episode"], r["title"]]).strip(), reasons)

    tracks = {r["live_name"] for _, r in records(wb["setlist"]) if r["track_title"]}
    for sheet, name, field, required, optional in [
        ("songs", "song_name", "release_date", "lyricist composer arranger cover", "lyrics_jp lyrics_cn first_stage mv_url"),
        ("lives", "live_name", "live_date", "live_venue", "poster kv"),
        ("discography_releases", "title", "release_date", "cover", "formats label"),
        ("interview", "title", "date", "md_path interviewee", ""),
    ]:
        for n, r in records(wb[sheet]):
            if sheet == "songs":
                r.update(lyrics.get(r[name], {"lyrics_jp": "", "lyrics_cn": ""}))
            when = r[field]
            reasons = [k for k in [field, *required.split()] if not r[k]]
            for k in optional.split():
                if not r[k]:
                    reasons.append(k + "?")
            if sheet == "lives" and r[name] not in tracks and day(when) and day(when) <= today:
                reasons.append("有无歌单")
            if any(PENDING.search(v) for k, v in r.items()
                   if k not in ("lyrics_jp", "lyrics_cn", "search_keywords")):
                reasons.append("占位文字")
            identity = r.get("release_id") or r[name]
            if sheet == "interview":
                identity += "|" + when + "|" + r["interviewee"]
            add(sheet, n, identity, when, r[name], reasons)
    return result


def review(candidates, ledger, today):
    pending = []
    for key, record in ledger.items():
        item = candidates.pop(key, {})
        if record["next"] == "closed" or date.fromisoformat(record["next"]) > today:
            continue
        pending.append({**item, **record, "id": key, "priority": "到期"})
    for key, item in candidates.items():
        pending.append(dict(item, id=key, priority=item["bucket"]))
    order = ["到期", "核对日期", "近期", "历史", "稍后"]
    return sorted(pending, key=lambda x: (order.index(x["priority"]), x.get("date", "")))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--as-of", type=date.fromisoformat, default=date.today())
    parser.add_argument("--all", action="store_true", help="含历史和远期")
    args = parser.parse_args()
    path = ROOT / "_data" / "daily-followups.json"
    ledger = json.loads(path.read_text(encoding="utf-8-sig")) if path.exists() else {}
    wb = load_workbook(ROOT / "_data" / "data.xlsx", read_only=True, data_only=True)
    try:
        items = review(scan(wb, args.as_of), ledger, args.as_of)
    finally:
        wb.close()
    for item in items:
        if args.all or item["priority"] not in ("历史", "稍后"):
            print(json.dumps(item, ensure_ascii=False))


if __name__ == "__main__":
    main()

