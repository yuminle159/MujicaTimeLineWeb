"""Merge validated changes into the update day in memory. The daily workflow owns backup and save."""
from datetime import date, datetime
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[4]))
from generate_all import resolve_something_new, something_new_date_key


def replace_batch(wb, entries, day=None):
    """Pass only changed (content_type, content_ref, update_note) tuples. Keep all same-day rows visible."""
    entries = list(entries)
    if not entries:
        return []
    day = day or date.today()
    if isinstance(day, datetime):
        day = day.date()
    if not isinstance(day, date):
        raise TypeError("day 应为 datetime.date")
    ws = wb["something_new"]
    cols = {cell.value: cell.column for cell in ws[1]}
    fields = ("content_type", "content_ref", "update_date", "show", "update_note")
    if not set(fields).issubset(cols):
        raise ValueError("请核对 something_new 表头")
    rows = []
    for kind, ref, note in entries:
        if not all(isinstance(v, str) and v.strip() for v in (kind, ref, note)):
            raise ValueError("请填写类型、引用和具体更新说明")
        rows.append(dict(zip(fields, (kind.strip().lower(), ref.strip(), day.isoformat(), "1", note.strip()))))
    resolved = resolve_something_new(wb, rows)
    if len(resolved) != len(rows):
        raise ValueError("本批含重复、歧义或无效的引用，未修改最新收录")

    def cell(n, field):
        return ws.cell(n, cols[field])

    # 同日修订复用原行。历史行保留原日期及说明。
    existing = {}
    for n in range(2, ws.max_row + 1):
        kind, ref, stamp = (cell(n, key).value for key in fields[:3])
        if not (kind or ref):
            continue
        today = something_new_date_key(str(stamp).strip()) == (day.year, day.month, day.day)
        if today:
            existing[(str(kind).strip().lower(), str(ref).strip())] = n
        cell(n, "show").value = int(today)
    for row in rows:
        n = existing.get((row["content_type"], row["content_ref"]), ws.max_row + 1)
        for key in ("content_type", "content_ref", "update_note"):
            target = cell(n, key)
            target.value = row[key]
            target.data_type = "s"
        cell(n, "update_date").value = day
        cell(n, "update_date").number_format = "yyyy/m/d"
        cell(n, "show").value = 1
    return resolved
