"""Read paired lyric rows without normalizing whitespace or line endings."""
from pathlib import Path

import openpyxl


RULES = "lyrics_atlas_rules"
HEADERS = ("序号", "日文歌词", "中文歌词", "备注")


def read_lyrics(book, names):
    if RULES not in book.sheetnames:
        raise ValueError(f"缺少 {RULES}")
    result, warnings = {}, []
    for sheet in book:
        if sheet.title == RULES:
            continue
        rows = iter(sheet.iter_rows(max_col=4))
        first = next(rows, ())
        if not first or first[0].value != "song_name":
            raise ValueError(f"{sheet.title} 缺少 song_name")
        name = str(first[1].value or "").strip()
        if not name or name not in names or name in result:
            raise ValueError(f"{sheet.title}!B1 歌名无效或重复：{name}")
        if tuple(c.value for c in next(rows, ())) != HEADERS:
            raise ValueError(f"{sheet.title} 第 2 行表头不符")
        # Keep interior blank rows by position. Ignore formatting and notes below
        # the last line. An explicit marker retains a one-sided final newline.
        pairs = []
        end = 0
        for number, (index, jp, cn, _) in enumerate(rows, 3):
            for cell in (jp, cn):
                if cell.value is not None and (cell.data_type == "f" or
                                               not isinstance(cell.value, str) or r"\n" in cell.value):
                    raise ValueError(f"{sheet.title}!{cell.coordinate} 请用文本，每个对照行单独一行")
            pair = (jp.value or "", cn.value or "")
            if bool(pair[0].strip()) != bool(pair[1].strip()):
                warnings.append(f"{sheet.title}!{number} 中日歌词仅有一侧")
            pairs.append(pair)
            if any(pair) or index.value in ("日文尾空行", "中文尾空行", "双语尾空行"):
                end = len(pairs)
                marker = index.value
        lyrics = {}
        for col, (key, other) in enumerate((("lyrics_jp", "中文尾空行"), ("lyrics_cn", "日文尾空行"))):
            stop = end - 1 if end and marker == other and not any(pairs[end-1]) else end
            lyrics[key] = r"\n".join(pair[col] for pair in pairs[:stop])
        result[name] = lyrics
        if not end:
            warnings.append(f"{name} 暂无歌词")
    warnings.extend(f"{name} 缺少歌词页" for name in sorted(names - result.keys()) if name)
    return result, warnings


def load_lyrics(directory):
    return openpyxl.load_workbook(Path(directory) / "lyrics.xlsx", read_only=True)
