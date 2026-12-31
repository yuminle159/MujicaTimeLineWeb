#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
唯鸡百科 · 统一数据生成工具
=============================
从 _data/data.xlsx 统一生成所有模块的 JS 数据文件。
"""

import os
import re
import json
import random
import posixpath
import hashlib
import sys
import html as html_lib
from collections import OrderedDict
from datetime import datetime
from urllib.parse import quote, unquote

# 修复 Windows 控制台编码（windowed exe 无控制台则跳过）
if sys.platform == "win32" and sys.stdout is not None:
    import io
    try:
        sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace")
        sys.stderr = io.TextIOWrapper(sys.stderr.buffer, encoding="utf-8", errors="replace")
    except (AttributeError, ValueError):
        pass

try:
    import openpyxl
except ImportError:
    print("缺少 openpyxl 库，请运行: pip install openpyxl")
    sys.exit(1)

try:
    from sudachipy import Dictionary, SplitMode
    import jieba.posseg as jieba_posseg
    HAS_LEXICON_NLP = True
except ImportError:
    HAS_LEXICON_NLP = False

# 词性过滤后仍会剩下一些“语法上是实词、主题上却没有辨识度”的泛词。
# 这份基础表是默认清洗层；后续可再通过 Excel 维护项目专属的保留/排除词。
LEXICON_DEFAULT_STOP_WORDS = {
    "jp": {
        "いる", "ある", "する", "なる", "ない", "そう", "もう", "まだ", "まま",
        "もの", "こと", "よう", "ため", "中", "今", "今日", "全部", "あっぷ"
    },
    "cn": {
        "是", "会", "来", "去", "请", "成为", "让", "要", "想", "能", "可以",
        "没有", "不会", "已经", "还是", "只是", "如果", "因为", "所以", "这个", "那个"
    },
    "en": {
        "a", "an", "the", "and", "or", "but", "so", "to", "of", "in", "on", "at", "for",
        "from", "with", "by", "up", "down", "out", "off", "you", "me", "my", "your", "we",
        "our", "it", "its", "be", "am", "is", "are", "was", "were", "do", "does", "did",
        "gonna", "wanna", "yeah", "ya", "oh", "ah", "woah", "hey", "ever", "nyou", "daa",
        "yes", "know", "want", "la"
    }
}

def murmurhash3_128(key, seed=0):
    """MurmurHash3 128-bit (x64) → 返回 128-bit 整数"""
    data = key.encode('utf-8') if isinstance(key, str) else key
    length = len(data)
    c1 = 0x87c37b91114253d5
    c2 = 0x4cf5ad432745937f
    h1 = h2 = seed & 0xFFFFFFFFFFFFFFFF
    nblocks = length // 16
    for i in range(nblocks):
        k1 = int.from_bytes(data[i*16:i*16+8], 'little')
        k2 = int.from_bytes(data[i*16+8:i*16+16], 'little')
        h1 ^= (fmix64(k1 * c1) * c2) & 0xFFFFFFFFFFFFFFFF
        h1 = ((h1 << 27) | (h1 >> 37)) & 0xFFFFFFFFFFFFFFFF
        h1 = (h1 + h2) & 0xFFFFFFFFFFFFFFFF
        h1 = (h1 * 5 + 0x52dce729) & 0xFFFFFFFFFFFFFFFF
        h2 ^= (fmix64(k2 * c2) * c1) & 0xFFFFFFFFFFFFFFFF
        h2 = ((h2 << 31) | (h2 >> 33)) & 0xFFFFFFFFFFFFFFFF
        h2 = (h2 + h1) & 0xFFFFFFFFFFFFFFFF
        h2 = (h2 * 5 + 0x38495ab5) & 0xFFFFFFFFFFFFFFFF
    tail = data[nblocks * 16:]
    k1 = k2 = 0
    if len(tail) >= 8:
        k1 = int.from_bytes(tail[0:8], 'little')
        if len(tail) > 8:
            k2 = int.from_bytes(tail[8:], 'little')
    elif len(tail) > 0:
        k1 = int.from_bytes(tail, 'little')
    if len(tail) >= 8:
        h1 ^= (fmix64(k1 * c1) * c2) & 0xFFFFFFFFFFFFFFFF
        if len(tail) > 8:
            h2 ^= (fmix64(k2 * c2) * c1) & 0xFFFFFFFFFFFFFFFF
    elif len(tail) > 0:
        h1 ^= (fmix64(k1 * c1) * c2) & 0xFFFFFFFFFFFFFFFF
    h1 ^= length
    h2 ^= length
    h1 = (h1 + h2) & 0xFFFFFFFFFFFFFFFF
    h2 = (h2 + h1) & 0xFFFFFFFFFFFFFFFF
    h1 = fmix64(h1)
    h2 = fmix64(h2)
    h1 = (h1 + h2) & 0xFFFFFFFFFFFFFFFF
    h2 = (h2 + h1) & 0xFFFFFFFFFFFFFFFF
    return (h1 << 64) | h2

def fmix64(k):
    k ^= k >> 33
    k = (k * 0xff51afd7ed558ccd) & 0xFFFFFFFFFFFFFFFF
    k ^= k >> 33
    k = (k * 0xc4ceb9fe1a85ec53) & 0xFFFFFFFFFFFFFFFF
    k ^= k >> 33
    return k

BASE62 = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz"

def hash_id(*parts):
    """用 MurmurHash3 + Base62 生成 11 位唯一分享码"""
    key = "|".join(str(p) for p in parts if p)
    h = murmurhash3_128(key)
    # 取 murmurhash 128-bit 做 Base62 编码，截取前 11 位
    result = []
    while h > 0 and len(result) < 11:
        result.append(BASE62[h % 62])
        h //= 62
    while len(result) < 11:
        result.append('0')
    return ''.join(reversed(result))

# =========================== 路径配置 ===========================
if getattr(sys, 'frozen', False):
    # PyInstaller --onefile: 数据文件从 exe 所在目录读取，输出也到 exe 所在目录
    BUNDLE_DIR = sys._MEIPASS
    ROOT = os.path.dirname(sys.executable)
else:
    BUNDLE_DIR = os.path.dirname(os.path.abspath(__file__))
    ROOT = BUNDLE_DIR

DATA_DIR = os.path.join(ROOT, "_data")
DOCS_DIR = os.path.join(ROOT, "_data", "_docs")
XLSX_PATH = os.path.join(DATA_DIR, "data.xlsx")

# 输出文件路径
OUTPUTS = {
    "announcements": os.path.join(ROOT, "announcements.js"),
    "something_new": os.path.join(ROOT, "something-new.js"),
    "songs":         os.path.join(ROOT, "songs", "data.js"),
    "lyrics_atlas":  os.path.join(ROOT, "songs", "lyrics-atlas-data.js"),
    "live":          os.path.join(ROOT, "live", "data.js"),
    "timeline":      os.path.join(ROOT, "timeline", "data.js"),
    "gallery":       os.path.join(ROOT, "gallery", "data.js"),
    "interview":     os.path.join(ROOT, "interview", "data.js"),
    "discography":   os.path.join(ROOT, "discography", "data.js"),
    "search_index":  os.path.join(ROOT, "search-index.js"),
    "search_bodies": os.path.join(ROOT, "search-bodies.js"),
    "daily_archive": os.path.join(ROOT, "daily-archive.js"),
    "upcoming_events": os.path.join(ROOT, "upcoming", "events.js"),
    "programs": os.path.join(ROOT, "programs", "data.js"),
}

# 旧 xlsx 文件路径（用于 --init 合并）
OLD_XLSX = {
    "announcements":  os.path.join(ROOT, "announcements.xlsx"),
    "songs":          os.path.join(ROOT, "songs", "data.xlsx"),
    "live":           os.path.join(ROOT, "live", "data.xlsx"),
    "timeline":       os.path.join(ROOT, "timeline", "data.xlsx"),
    "gallery":        os.path.join(ROOT, "gallery", "data.xlsx"),
    "interview":      os.path.join(ROOT, "interview", "data.xlsx"),
}

TIMELINE_TAGS = (
    "oml", "bandori_fes", "fes", "single", "album",
    "anime", "game", "book", "program", "offline", "private", "business_mjc", "business_others",
)


# =========================== 工具函数 ===========================
def js_str(s):
    return s.replace("\\", "\\\\").replace('"', '\\"').replace("\n", "\\n").replace("\r", "")

def normalize_date(raw):
    """统一日期格式为 YYYY/M/D"""
    raw = raw.strip()
    if not raw:
        return raw
    m = re.match(r"(\d{4})-(\d{1,2})-(\d{1,2})\s", raw)
    if m:
        return f"{m.group(1)}/{int(m.group(2))}/{int(m.group(3))}"
    m = re.match(r"(\d{4})-(\d{1,2})-(\d{1,2})$", raw)
    if m:
        return f"{m.group(1)}/{int(m.group(2))}/{int(m.group(3))}"
    return raw

def fix_path(p, module_dir):
    """将 images/ 路径转为相对 HTML 的路径"""
    p = p.strip()
    if not p:
        return p
    if module_dir == "root":
        return p
    if p.startswith(("images/", "icons/", "assets/")):
        return "../" + p
    return p

def read_sheet(wb, sheet_name):
    """读取 sheet 为 dict 列表"""
    if sheet_name not in wb.sheetnames:
        return []
    ws = wb[sheet_name]
    rows = list(ws.iter_rows(values_only=True))
    if len(rows) < 2:
        return []
    header = [str(h).strip() if h else "" for h in rows[0]]
    result = []
    for row in rows[1:]:
        d = {}
        for i, h in enumerate(header):
            if h:
                val = row[i]
                d[h.lower()] = str(val).strip() if val is not None and str(val).strip() != "None" else ""
        if any(v for v in d.values()):
            result.append(d)
    return result


def add_timeline_tag_validation(wb):
    """给源表 tag 列加下拉选项，和生成器支持的类别保持一致。"""
    if "timeline" not in wb.sheetnames:
        return
    ws = wb["timeline"]
    headers = [str(cell.value).strip().lower() if cell.value else "" for cell in ws[1]]
    if "tag" not in headers:
        return
    column = openpyxl.utils.get_column_letter(headers.index("tag") + 1)
    for validation in list(ws.data_validations.dataValidation):
        if validation.type == "list" and f"{column}2" in validation.sqref:
            ws.data_validations.dataValidation.remove(validation)
    validation = openpyxl.worksheet.datavalidation.DataValidation(
        type="list", formula1='"' + ",".join(TIMELINE_TAGS) + '"',
        allow_blank=True,
    )
    validation.error = "请选择列表中的时间轴 tag"
    validation.showErrorMessage = True
    ws.add_data_validation(validation)
    validation.add(f"{column}2:{column}1048576")


def render_md_to_html(md):
    """预渲染 Markdown → HTML（保留 [original] [cN] [br] [translation] 标签供浏览器动态处理）"""
    if not md:
        return ""
    # UTF-8 files saved with a BOM expose U+FEFF when read as utf-8.
    # Ignore only this file prefix so anchored Markdown headings still match.
    html = md.lstrip('\ufeff')

    # 1. 代码块保护
    code_blocks = []
    def save_code(m):
        idx = len(code_blocks)
        code_blocks.append(m.group(2).strip())
        return f"<!--CODEBLOCK_{idx}-->"
    html = re.sub(r'```\w*\n(.*?)```', save_code, html, flags=re.DOTALL)

    # 2. 转义 HTML
    html = html.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")

    # 3. 还原代码块
    def restore_code(m):
        idx = int(m.group(1))
        return f"<pre><code>{code_blocks[idx]}</code></pre>"
    html = re.sub(r'<!--CODEBLOCK_(\d+)-->', restore_code, html)

    # 保留 [original] [cN] [br] [translation] 不处理，留给浏览器

    # 4. 标题
    html = re.sub(r'^### (.+)$', r'<h3>\1</h3>', html, flags=re.MULTILINE)
    html = re.sub(r'^## (.+)$', r'<h2>\1</h2>', html, flags=re.MULTILINE)
    html = re.sub(r'^# (.+)$', r'<h1>\1</h1>', html, flags=re.MULTILINE)

    # 5. 粗体 / 斜体
    html = re.sub(r'\*\*\*(.+?)\*\*\*', r'<strong><em>\1</em></strong>', html)
    html = re.sub(r'\*\*(.+?)\*\*', r'<strong>\1</strong>', html)
    html = re.sub(r'\*(.+?)\*', r'<em>\1</em>', html)

    # 6. 图片
    html = re.sub(r'!\[([^\]]*)\]\(([^)]+)\)', r'<img src="\2" alt="\1" loading="lazy">', html)

    # 7. 链接
    html = re.sub(r'\[([^\]]+)\]\(([^)]+)\)', r'<a href="\2" target="_blank" rel="noopener">\1</a>', html)

    # 8. 引用块
    html = re.sub(r'^&gt; (.+)$', r'<blockquote><p>\1</p></blockquote>', html, flags=re.MULTILINE)

    # 9. 横线
    html = re.sub(r'^---$', r'<hr>', html, flags=re.MULTILINE)

    # 10. 无序列表
    html = re.sub(r'^[\-\*] (.+)$', r'<li>\1</li>', html, flags=re.MULTILINE)
    html = re.sub(r'((?:<li>.*</li>\n?)+)', r'<ul>\1</ul>', html)

    # 11. 有序列表
    html = re.sub(r'^\d+\. (.+)$', r'<li>\1</li>', html, flags=re.MULTILINE)
    def wrap_ol(m):
        if '<ul>' in m.group(0):
            return m.group(0)
        return '<ol>' + m.group(0) + '</ol>'
    html = re.sub(r'((?:<li>.*</li>\n?)+)', wrap_ol, html)

    # 12. [br] 空行标签 → 唯一占位符（在段落处理前替换）
    #     吞掉其前后紧邻的换行，使 [br] 自成一个"手动空行"单元，
    #     避免这些换行在后续被转成 <br> 而与 [br] 叠加产生多层间距。
    #     必须放在标题/列表/引用等块级处理后，避免占位符与块级标签粘连。
    html = re.sub(r'\n*\[br\]\n*', '__CUSTOM_BR__', html)

    # 13. 段落：普通空行仅作为段落边界，不再插入 <p>&nbsp;</p> 等视觉空行
    def para_handler(m):
        return '</p><p>'
    html = re.sub(r'\n\n+', para_handler, html)

    # 14. 单换行 → 软换行（普通换行，不产生视觉空行）
    html = html.replace('\n', '<br>')

    # 15. 包裹
    html = '<p>' + html + '</p>'

    # 16. 清理空段落与无意义的空白结构
    html = re.sub(r'<p>\s*</p>', '', html)
    html = re.sub(r'<p>(?:<br\s*/?>\s*)+</p>', '', html)

    # 17. 占位符 → 手动空行（唯一允许产生视觉空行的元素）
    html = html.replace('__CUSTOM_BR__', '<div class="manual-br"></div>')

    # 18. 移除紧邻块级元素的 <br>
    #     块级元素（标题/图片/列表/引用/代码块/横线等）自身已提供垂直换行，
    #     单换行被转成 <br> 后紧邻它们会产生多余空行，需移除。
    _block_open = r'<(?:h[1-6]|ul|ol|li|blockquote|pre|hr|img)[^>]*/?>'
    _block_close = r'</(?:h[1-6]|ul|ol|li|blockquote|pre)>'
    html = re.sub(r'(?:' + _block_open + r'|' + _block_close + r')\s*<br>',
                  lambda m: m.group(0).replace('<br>', ''), html)
    html = re.sub(r'<br>\s*(?:' + _block_open + r')',
                  lambda m: m.group(0).replace('<br>', ''), html)

    # 19. 移除自定义标签（[original] [/original] [translation]）前后由单换行产生的 <br>
    #     这些标签是结构性标记（块级），前后的软换行 <br> 是多余的，会产生视觉空行。
    for _token in ('[original]', '[/original]', '[translation]'):
        html = html.replace('<br>' + _token, _token)
        html = html.replace(_token + '<br>', _token)

    return html


# =========================== 1. 公告 ===========================
def generate_announcements(wb):
    raw = read_sheet(wb, "announcements")
    pinned_list = []
    normal_list = []
    for r in raw:
        pinned = str(r.get("pinned", "")).strip().lower() in ("1", "true", "yes")
        item = {
            "date": r.get("date", "").strip(),
            "msg": r.get("msg", "").strip(),
            "pinned": pinned
        }
        if pinned:
            pinned_list.append(item)
        else:
            normal_list.append(item)
    # 置顶在前，普通条目反转（Excel 底部 = 最新 = 靠前显示）
    normal_list.reverse()
    data = pinned_list + normal_list
    js = "// 自动生成，请勿手动编辑。运行 generate_all.py 更新\n"
    js += "window.ANNOUNCEMENTS = " + json.dumps(data, ensure_ascii=False, indent=2) + ";\n"
    with open(OUTPUTS["announcements"], "w", encoding="utf-8") as f:
        f.write(js)
    return len(data)


# =========================== 1.5 首页精选更新 ===========================
def root_asset_path(path):
    """将子页面使用的 ../images 路径转换为首页可用路径。"""
    path = (path or "").strip().replace("\\", "/")
    while path.startswith("../"):
        path = path[3:]
    if path.startswith("./"):
        path = path[2:]
    return path


def something_new_date_key(value):
    """为常见 Excel 日期文本生成可靠的倒序排序键。"""
    match = re.match(r"^(\d{4})[\/\-.](\d{1,2})[\/\-.](\d{1,2})", value or "")
    if not match:
        return (0, 0, 0)
    parts = tuple(int(part) for part in match.groups())
    try:
        datetime(*parts)
    except ValueError:
        return (0, 0, 0)
    return parts


NEW_CONTENT_TYPES = ("song", "live", "interview", "discography", "timeline", "program", "gallery")


def new_timeline_sources(wb):
    events = collect_timeline_events(wb)
    for event, item_id in timeline_entries(events):
        date, title, category, _, _ = event
        if not title:
            continue
        image = next((m["src"] for m in events[event] if m["type"] == "image"), "")
        row = {"title": title, "date": date, "category": category, "image": image, "id": item_id}
        # 支持无歧义的短标题和按事件起始日限定的同名标题。
        yield dict(row, ref=title)
        if date:
            yield dict(row, ref=date.split(" ~ ")[0] + " | " + title)


def detail_indexes(wb, active):
    source_rows = {
        "song": (lambda: read_sheet(wb, "songs"), "song_name"),
        "live": (lambda: read_sheet(wb, "lives"), "live_name"),
        "interview": (lambda: read_sheet(wb, "interview"), "title"),
        "discography": (lambda: read_sheet(wb, "discography_releases"), "release_id"),
        "timeline": (lambda: new_timeline_sources(wb), "ref"),
        "program": (lambda: (r for r in read_sheet(wb, "programs") if r.get("program")), "program_id"),
        "gallery": (lambda: gallery_rows(wb), "filename"),
    }
    indexes = {}
    duplicates = {}

    for content_type, (load, key_name) in source_rows.items():
        if content_type not in active:
            continue
        index = {}
        duplicate_keys = set()
        for row in load():
            key = row.get(key_name, "").strip()
            if not key:
                continue
            if key in index:
                duplicate_keys.add(key)
            else:
                index[key] = row
        indexes[content_type] = index
        duplicates[content_type] = duplicate_keys

    return indexes, duplicates


def detail_target(content_type, content_ref, source):
    if content_type == "song":
        title = source.get("song_name_jp", "").strip() or content_ref
        meta = [source.get("album", "").strip(), source.get("album_year", "").strip()]
        image = source.get("cover", "")
        item_id = hash_id(content_ref, source.get("song_name_jp", ""), normalize_date(source.get("release_date", "")))
    elif content_type == "live":
        title = content_ref
        meta = [normalize_date(source.get("live_date", "")), source.get("live_venue", "").strip()]
        image = source.get("kv", "").strip() or source.get("poster", "")
        item_id = hash_id(content_ref, *meta)
    elif content_type == "discography":
        title = source.get("title_jp", "").strip() or source.get("title", "").strip() or content_ref
        meta = [source.get("type", "").strip(), normalize_date(source.get("release_date", ""))]
        image = source.get("cover", "")
        item_id = hash_id(source.get("title", ""), source.get("title_jp", ""), meta[1])
    elif content_type == "timeline":
        title = source["title"]
        meta = ["弄李" if source["category"] == "personal" else "乐队", source["date"]]
        image = source["image"]
        item_id = source["id"]
    elif content_type == "program":
        title = source.get("title") or " ".join(filter(None, (source["program"], source.get("episode"))))
        meta = [source["program"], source.get("episode", ""), normalize_date(source.get("date", ""))]
        image = source.get("cover", "")
        item_id = content_ref
    elif content_type == "gallery":
        title = source.get("title") or os.path.basename(content_ref)
        meta = [normalize_date(source.get("date", ""))]
        image = content_ref
        item_id = hash_id(content_ref)
    else:
        title = content_ref
        meta = [source.get("interviewee", "").strip(), normalize_date(source.get("date", ""))]
        image = source.get("poster", "")
        item_id = hash_id(title, source.get("interviewee", ""), source.get("date", ""))

    directory = {"song": "songs", "program": "programs"}.get(content_type, content_type)
    anchor = "" if content_type == "interview" else content_type + "="
    href = f"{directory}/index.html#{anchor}{quote(item_id, safe='')}"

    return {
        "type": content_type,
        "ref": content_ref,
        "key": f"{content_type}:{item_id}",
        "title": title,
        "subtitle": " · ".join(part for part in meta if part),
        "image": root_asset_path(image),
        "href": href,
    }


def resolve_something_new(wb, raw):
    """从工作簿解析最新收录，详情链接与全站索引共用同一编号。"""
    truthy = ("1", "true", "yes", "y", "是", "有")
    active = {row.get("content_type", "").lower() for row in raw if row.get("show", "").lower() in truthy}
    indexes, duplicates = detail_indexes(wb, active)
    items = []
    seen_entries = set()
    for row_number, row in enumerate(raw, start=2):
        if str(row.get("show", "")).strip().lower() not in truthy:
            continue
        content_type = row.get("content_type", "").strip().lower()
        content_ref = row.get("content_ref", "").strip()
        update_date = normalize_date(row.get("update_date", "").strip())

        if content_type not in indexes:
            print(f"  ⚠ something_new 第 {row_number} 行: 无效的 content_type '{content_type}'")
            continue
        if not content_ref:
            print(f"  ⚠ something_new 第 {row_number} 行: content_ref 为空")
            continue
        if something_new_date_key(update_date) == (0, 0, 0):
            print(f"  ⚠ something_new 第 {row_number} 行: update_date 无法识别 '{update_date}'")
            continue
        if content_ref in duplicates[content_type]:
            hint = "，可用 事件起始日 | 标题 区分" if content_type == "timeline" else ""
            print(f"  ⚠ something_new 第 {row_number} 行: {content_type} 名称重复，无法唯一关联 '{content_ref}'{hint}")
            continue
        source = indexes[content_type].get(content_ref)
        if not source:
            print(f"  ⚠ something_new 第 {row_number} 行: 找不到 {content_type} '{content_ref}'")
            continue
        item = detail_target(content_type, content_ref, source)
        entry_key = (item["key"], something_new_date_key(update_date))
        if entry_key in seen_entries:
            print(f"  ⚠ something_new 第 {row_number} 行: 重复条目 '{content_ref}'")
            continue
        seen_entries.add(entry_key)
        items.append(dict(item, update_note=row.get("update_note", ""), update_date=update_date))

    items.sort(key=lambda item: something_new_date_key(item["update_date"]), reverse=True)
    return items


def generate_something_new(wb):
    items = resolve_something_new(wb, read_sheet(wb, "something_new"))
    js = "// 最新收录 Something New 数据（自动生成，请勿手动修改）\n"
    js += "window.SOMETHING_NEW = " + json.dumps(items, ensure_ascii=False, indent=2) + ";\n"
    with open(OUTPUTS["something_new"], "w", encoding="utf-8") as file:
        file.write(js)
    return len(items)


# =========================== 2. 歌曲 ===========================
def require_lexicon_nlp():
    if not HAS_LEXICON_NLP:
        raise RuntimeError(
            "歌词词云缺少分词依赖，请运行: "
            "pip install sudachipy sudachidict_small jieba"
        )


def lyrics_clean_text(text):
    # 歌词表使用字面量 "\\n" 保存换行；先还原它，避免其中的 n 与下一词粘连。
    text = (text or "").replace("\\n", "\n")
    return re.sub(r"[（(][^）)]*[）)]", " ", text)


def japanese_lexicon_tokens(text, tokenizer, furigana_rules=None):
    """保留日语实词，并用词典形合并动词、形容词的活用。"""
    keep_pos = {"名詞", "動詞", "形容詞", "副詞"}
    tokens = []
    for morpheme in tokenizer.tokenize(lyrics_clean_text(text), SplitMode.C):
        pos = morpheme.part_of_speech()
        if not pos or pos[0] not in keep_pos:
            continue
        # 代词在歌词中频率很高，但对主题词云的辨识度有限。
        if len(pos) > 1 and pos[1] == "代名詞":
            continue
        word = morpheme.dictionary_form() or morpheme.surface()
        if word in ("*", "", None) or re.fullmatch(r"[\W_]+", word):
            continue
        if len(word) == 1 and re.fullmatch(r"[A-Za-z]", word):
            continue
        normalized = word.lower() if re.fullmatch(r"[A-Za-z]+", word) else word
        if normalized in LEXICON_DEFAULT_STOP_WORDS["jp"] or normalized in LEXICON_DEFAULT_STOP_WORDS["en"]:
            continue
        tokens.append(normalized)

    # 注音规则在分词后替换为专用标记。这样「宇宙（そら）」和
    # 「大宇宙（おおぞら）」即使分词结果都含「宇宙」，仍能保留不同读音。
    for rule in furigana_rules or []:
        annotated_text = (text or "").replace("\\n", "\n").replace("(", "（").replace(")", "）")
        occurrence_count = annotated_text.count(rule["actual"])
        for _ in range(occurrence_count):
            source_parts = rule["source_parts"]
            for index in range(len(tokens) - len(source_parts) + 1):
                if tokens[index:index + len(source_parts)] == source_parts:
                    del tokens[index:index + len(source_parts)]
                    break
            tokens.append(rule["marker"])
    return tokens


def chinese_lexicon_tokens(text):
    """保留中文实词和专有名词，过滤结构助词、语气词、代词等。"""
    keep_prefixes = ("n", "v", "a")
    keep_exact = {"eng", "nz", "vn", "an", "j"}
    tokens = []
    for pair in jieba_posseg.cut(lyrics_clean_text(text)):
        word = pair.word.strip()
        flag = pair.flag or ""
        if not word or not (flag.startswith(keep_prefixes) or flag in keep_exact):
            continue
        if re.fullmatch(r"[\W_]+", word) or (len(word) == 1 and re.fullmatch(r"[A-Za-z]", word)):
            continue
        normalized = word.lower() if re.fullmatch(r"[A-Za-z]+", word) else word
        if normalized in LEXICON_DEFAULT_STOP_WORDS["cn"] or normalized in LEXICON_DEFAULT_STOP_WORDS["en"]:
            continue
        tokens.append(normalized)
    return tokens


def normalize_lexicon_rule_term(value):
    """标准化规则与分词的匹配键，但保留 display 的原始写法。"""
    term = str(value or "").strip()
    return term.lower() if term.isascii() else term


def parse_lyrics_atlas_rules(wb, japanese_tokenizer=None):
    """读取 lyrics_atlas_rules sheet。

    列：function、jp/cn、terms、display。
    执行顺序为 combine -> exclude -> similar；同一词的后续 similar 规则会覆盖前者。
    """
    rules = {
        language: {"similar": {}, "combine": [], "exclude": set()}
        for language in ("jp", "cn")
    }
    for row in read_sheet(wb, "lyrics_atlas_rules"):
        action = row.get("function", "").strip().lower()
        languages = [value.strip().lower() for value in re.split(r"[|,\\s]+", row.get("jp/cn", "")) if value.strip().lower() in rules]
        terms_text = row.get("terms", "").strip()
        display = row.get("display", "").strip()
        if action not in ("similar", "combine", "exclude") or not languages or not terms_text:
            continue

        if action == "combine":
            # 注音规则写作「宇宙（そら）」：以正文的分词结果匹配，
            # display 使用读音，ACTUAL TERMS 保留带注音的原文。
            annotation = re.fullmatch(r"(.+?)[（(]([^（）()]+)[）)]", terms_text)
            if annotation and languages == ["jp"] and japanese_tokenizer:
                base, reading = annotation.groups()
                parts = japanese_lexicon_tokens(base, japanese_tokenizer)
                if not parts:
                    continue
                source_parts = [normalize_lexicon_rule_term(part) for part in parts]
                rules["jp"]["combine"].append({
                    "parts": [f"__furigana_{len(rules['jp']['combine'])}__"],
                    "source_parts": source_parts,
                    "marker": f"__furigana_{len(rules['jp']['combine'])}__",
                    "display": display or reading,
                    "actual": terms_text,
                })
                continue

            parts = [normalize_lexicon_rule_term(part) for part in terms_text.split() if part.strip()]
            if len(parts) < 2:
                continue
            for language in languages:
                rules[language]["combine"].append({
                    "parts": parts,
                    "display": display or terms_text,
                })
            continue

        terms = [normalize_lexicon_rule_term(term) for term in terms_text.split("|") if term.strip()]
        for language in languages:
            if action == "similar":
                target = display or terms[0]
                for term in terms:
                    rules[language]["similar"][term] = target
            else:
                rules[language]["exclude"].update(terms)

    for language in rules:
        rules[language]["combine"].sort(key=lambda rule: len(rule["parts"]), reverse=True)
    return rules


def apply_lyrics_atlas_rules(tokens, rules):
    """返回 (展示词, 实际词形)，以便同义词归并后仍可显示词形明细。"""
    combined = []
    index = 0
    while index < len(tokens):
        match = next(
            (rule for rule in rules["combine"]
             if len(tokens) - index >= len(rule["parts"])
             and [normalize_lexicon_rule_term(token) for token in tokens[index:index + len(rule["parts"])]] == rule["parts"]),
            None,
        )
        if match:
            actual = match.get("actual") or " ".join(tokens[index:index + len(match["parts"])])
            combined.append((match["display"], actual))
            index += len(match["parts"])
        else:
            combined.append((tokens[index], tokens[index]))
            index += 1

    # combine 后先按合并出的词和原始词形排除；不要让 similar 的目标词影响
    # 排除判断，这样规则的处理顺序始终是 combine -> exclude -> similar。
    filtered = []
    for word, actual in combined:
        normalized_word = normalize_lexicon_rule_term(word)
        normalized_actual = normalize_lexicon_rule_term(actual)
        if normalized_actual in rules["exclude"] or normalized_word in rules["exclude"]:
            continue
        filtered.append((word, actual))

    result = []
    for word, actual in filtered:
        display = rules["similar"].get(normalize_lexicon_rule_term(word), word)
        result.append((display, actual))
    return result


def generate_lyrics_atlas_data(songs, lexicon_rules):
    """为 Lyrics Atlas 预计算仅原创曲目的、已按词性过滤的词频。"""
    require_lexicon_nlp()
    japanese_tokenizer = Dictionary(dict="small").create()
    result = {"jp": {"track_count": 0, "terms": {}}, "cn": {"track_count": 0, "terms": {}}}

    for song in songs:
        if song.get("type") != "Original":
            continue
        for language, lyric_key in (("jp", "lyrics_jp"), ("cn", "lyrics_cn")):
            lyrics = song.get(lyric_key, "").strip()
            if not lyrics:
                continue
            result[language]["track_count"] += 1
            tokens = (japanese_lexicon_tokens(lyrics, japanese_tokenizer,
                                               [rule for rule in lexicon_rules["jp"]["combine"] if rule.get("actual")])
                      if language == "jp" else chinese_lexicon_tokens(lyrics))
            for word, actual in apply_lyrics_atlas_rules(tokens, lexicon_rules[language]):
                item = result[language]["terms"].setdefault(word, {"word": word, "count": 0, "songs": {}, "variants": {}})
                item["count"] += 1
                item["songs"][song["hash_id"]] = item["songs"].get(song["hash_id"], 0) + 1
                item["variants"][actual] = item["variants"].get(actual, 0) + 1

    data = {}
    for language in ("jp", "cn"):
        terms = list(result[language]["terms"].values())
        terms.sort(key=lambda item: (-item["count"], -len(item["songs"]), item["word"]))
        data[language] = {"track_count": result[language]["track_count"], "terms": terms}

    js = "// Lyrics Atlas 词频数据（自动生成，请勿手动修改）\n"
    js += "window.LYRICS_ATLAS_DATA = " + json.dumps(data, ensure_ascii=False, separators=(",", ":")) + ";\n"
    with open(OUTPUTS["lyrics_atlas"], "w", encoding="utf-8") as f:
        f.write(js)
    return {language: len(data[language]["terms"]) for language in ("jp", "cn")}


def read_songs_with_lyrics(wb):
    from lyrics_workbook import load_lyrics, read_lyrics
    rows = read_sheet(wb, "songs")
    if not rows:
        return rows
    book = load_lyrics(DATA_DIR)
    try:
        lyrics, warnings = read_lyrics(book, {row["song_name"] for row in rows})
    finally:
        book.close()
    for warning in warnings:
        print(f"  ⚠ lyrics.xlsx: {warning}")
    for row in rows:
        row.update(lyrics.get(row["song_name"], {}))
    return rows


def generate_songs(wb):
    songs_raw = read_songs_with_lyrics(wb)
    comments_raw = read_sheet(wb, "song_comments")
    live_raw = read_sheet(wb, "song_live_history")
    require_lexicon_nlp()
    japanese_tokenizer = Dictionary(dict="small").create()
    from lyrics_workbook import load_lyrics
    lyrics_book = load_lyrics(DATA_DIR)
    try:
        lexicon_rules = parse_lyrics_atlas_rules(lyrics_book, japanese_tokenizer)
    finally:
        lyrics_book.close()

    # 合并 comments
    comments_map = {}
    for cr in comments_raw:
        sn = cr.get("song_name", "")
        if not sn:
            continue
        comments_map.setdefault(sn, []).append({
            "text": cr.get("comment_text", ""),
            "source": cr.get("comment_source", ""),
            "from": cr.get("comment_from", ""),
            "date": normalize_date(cr.get("comment_date", ""))
        })

    # 合并 live_history
    live_map = {}
    for lr in live_raw:
        sn = lr.get("song_name", "")
        if not sn:
            continue
        live_map.setdefault(sn, []).append({
            "date": normalize_date(lr.get("live_date", "")),
            "venue": lr.get("live_venue", ""),
            "name": lr.get("live_name", ""),
            "has_video": lr.get("has_video", "").lower() == "yes",
            "video_url": lr.get("video_url", "")
        })

    songs = []
    for s in songs_raw:
        sn = s.get("song_name", "")
        if not sn:
            continue
        songs.append({
            "name": sn,
            "name_jp": s.get("song_name_jp", ""),
            "hash_id": hash_id(sn, s.get("song_name_jp", ""), normalize_date(s.get("release_date", ""))),
            "album": s.get("album", ""),
            "album_year": s.get("album_year", ""),
            "release_date": normalize_date(s.get("release_date", "")),
            "cover": fix_path(s.get("cover", ""), "songs"),
            "type": s.get("type", ""),
            "lyricist": s.get("lyricist", ""),
            "composer": s.get("composer", ""),
            "arranger": s.get("arranger", ""),
            "first_stage": s.get("first_stage", ""),
            "mv_url": s.get("mv_url", ""),
            "lyrics_jp": s.get("lyrics_jp", ""),
            "lyrics_cn": s.get("lyrics_cn", ""),
            "search_keywords": s.get("search_keywords", ""),
            "appearances": [a.strip() for a in s.get("appearances", "").split(",") if a.strip()],
            "comments": comments_map.get(sn, []),
            "live_history": live_map.get(sn, [])
        })

    lines = []
    lines.append("// 曲目数据")
    lines.append("// 由 generate_all.py 自动生成，请勿手动修改")
    lines.append("")
    lines.append("var songsData = [")
    for i, song in enumerate(songs):
        lines.append("  {")
        lines.append(f'    name: "{js_str(song["name"])}",')
        lines.append(f'    name_jp: "{js_str(song["name_jp"])}",')
        lines.append(f'    hash_id: "{js_str(song["hash_id"])}",')
        lines.append(f'    album: "{js_str(song["album"])}",')
        lines.append(f'    album_year: "{js_str(song["album_year"])}",')
        lines.append(f'    release_date: "{js_str(song["release_date"])}",')
        lines.append(f'    cover: "{js_str(song["cover"])}",')
        lines.append(f'    type: "{js_str(song["type"])}",')
        lines.append(f'    lyricist: "{js_str(song["lyricist"])}",')
        lines.append(f'    composer: "{js_str(song["composer"])}",')
        lines.append(f'    arranger: "{js_str(song["arranger"])}",')
        lines.append(f'    first_stage: "{js_str(song["first_stage"])}",')
        lines.append(f'    mv_url: "{js_str(song["mv_url"])}",')
        lines.append(f'    lyrics_jp: "{js_str(song["lyrics_jp"])}",')
        lines.append(f'    lyrics_cn: "{js_str(song["lyrics_cn"])}",')
        lines.append(f'    search_keywords: "{js_str(song["search_keywords"])}",')
        lines.append(f'    appearances: {json.dumps(song["appearances"], ensure_ascii=False)},')
        if song["comments"]:
            lines.append("    comments: [")
            for j, c in enumerate(song["comments"]):
                comma = "," if j < len(song["comments"]) - 1 else ""
                lines.append(f'      {{ text: "{js_str(c["text"])}", source: "{js_str(c["source"])}", from: "{js_str(c["from"])}", date: "{js_str(c.get("date", ""))}" }}{comma}')
            lines.append("    ],")
        else:
            lines.append("    comments: [],")
        if song["live_history"]:
            lines.append("    live_history: [")
            for j, lh in enumerate(song["live_history"]):
                comma = "," if j < len(song["live_history"]) - 1 else ""
                lines.append(f'      {{ date: "{js_str(lh["date"])}", venue: "{js_str(lh["venue"])}", name: "{js_str(lh["name"])}", has_video: {"true" if lh["has_video"] else "false"}, video_url: "{js_str(lh["video_url"])}" }}{comma}')
            lines.append("    ]")
        else:
            lines.append("    live_history: []")
        lines.append("  }" + ("," if i < len(songs) - 1 else ""))
    lines.append("];")

    with open(OUTPUTS["songs"], "w", encoding="utf-8") as f:
        f.write("\n".join(lines) + "\n")
    generate_lyrics_atlas_data(songs, lexicon_rules)
    return len(songs)


# =========================== 3. 演唱会 ===========================
def build_setlist_link_index(wb):
    """在生成时完成原 G/H 列的查找；同名记录沿用 XLOOKUP 的第一条。"""
    song_names = {}
    songs = read_sheet(wb, "songs")
    # 原 G 列按日文名查找；同时允许直接填写 song_name。
    for song in songs:
        name = song.get("song_name", "")
        jp = song.get("song_name_jp", "")
        if name and jp:
            song_names.setdefault(jp.casefold(), name)
    for song in songs:
        name = song.get("song_name", "")
        if name:
            song_names.setdefault(name.casefold(), name)

    links = {}
    for row in read_sheet(wb, "song_live_history"):
        live = row.get("live_name", "")
        song = row.get("song_name", "")
        if live and song:
            links.setdefault((live.casefold(), song.casefold()), row.get("video_url", ""))
    return song_names, links


def generate_live(wb):
    lives_raw = read_sheet(wb, "lives")
    setlist_raw = read_sheet(wb, "setlist")
    backstage_raw = read_sheet(wb, "backstage")
    song_names, history_links = build_setlist_link_index(wb)

    # 合并 setlist
    setlist_map = {}
    for sr in setlist_raw:
        sn = sr.get("live_name", "")
        if not sn:
            continue
        title = sr.get("track_title", "")
        song_name = song_names.get(title.casefold(), title)
        link = (sr.get("manual_link", "") or sr.get("link", "")
                or history_links.get((sn.casefold(), song_name.casefold()), ""))
        setlist_map.setdefault(sn, []).append({
            "num": sr.get("track_num", ""),
            "title": sr.get("track_title", ""),
            "highlight_label": sr.get("highlight_label", ""),
            "highlight_text": sr.get("highlight_text", ""),
            "mc_file": sr.get("mc_file", ""),
            "link": link,
        })

    # 合并 backstage
    backstage_map = {}
    for br in backstage_raw:
        sn = br.get("live_name", "")
        if not sn:
            continue
        backstage_map.setdefault(sn, []).append({
            "photo": fix_path(br.get("photo", ""), "live"),
            "credit": br.get("credit", ""),
            "credit_text": br.get("credit_text", ""),
            "source_url": br.get("source_url", ""),
            "source_label": br.get("source_label", ""),
            "group_id": br.get("group_id", "")
        })

    lives = []
    for l in lives_raw:
        name = l.get("live_name", "")
        if not name:
            continue
        lives.append({
            "name": name,
            "hash_id": hash_id(name, normalize_date(l.get("live_date", "")), l.get("live_venue", "")),
            "date": normalize_date(l.get("live_date", "")),
            "venue": l.get("live_venue", ""),
            "tag": l.get("live_tag", ""),
            "poster": fix_path(l.get("poster", ""), "live"),
            "kv": fix_path(l.get("kv", ""), "live"),
            "banner": fix_path(l.get("banner", "").replace("\\", "/"), "live"),
            "video_url": l.get("video_url", ""),
            "description": l.get("description", ""),
            "for_short": l.get("for short", ""),
            "setlist": setlist_map.get(name, []),
            "backstage": backstage_map.get(name, [])
        })

    # 加载 MC 内容
    MC_DIR = os.path.join(ROOT, "_data")
    mc_count = 0
    for live in lives:
        for track in live.get("setlist", []):
            mc_file = track.get("mc_file", "").strip()
            if mc_file:
                md_path = os.path.join(MC_DIR, mc_file)
                if os.path.isfile(md_path):
                    with open(md_path, "r", encoding="utf-8") as f:
                        track["mc_content"] = render_md_to_html(f.read())
                    mc_count += 1

    lines = []
    lines.append("// 演唱会数据")
    lines.append("// 由 generate_all.py 自动生成，请勿手动修改")
    lines.append("")
    lines.append("var livesData = [")
    for i, live in enumerate(lives):
        lines.append("  {")
        lines.append(f'    name: "{js_str(live["name"])}",')
        lines.append(f'    hash_id: "{js_str(live["hash_id"])}",')
        lines.append(f'    date: "{js_str(live["date"])}",')
        lines.append(f'    venue: "{js_str(live["venue"])}",')
        lines.append(f'    tag: "{js_str(live["tag"])}",')
        lines.append(f'    poster: "{js_str(live["poster"])}",')
        lines.append(f'    kv: "{js_str(live["kv"])}",')
        lines.append(f'    banner: "{js_str(live["banner"])}",')
        lines.append(f'    video_url: "{js_str(live["video_url"])}",')
        lines.append(f'    description: "{js_str(live["description"])}",')
        lines.append(f'    for_short: "{js_str(live["for_short"])}",')
        lines.append(f'    setlist: {json.dumps(live["setlist"], ensure_ascii=False)},')
        lines.append(f'    backstage: {json.dumps(live["backstage"], ensure_ascii=False)}')
        lines.append("  }" + ("," if i < len(lives) - 1 else ""))
    lines.append("];")

    with open(OUTPUTS["live"], "w", encoding="utf-8") as f:
        f.write("\n".join(lines) + "\n")
    return len(lives), mc_count


# =========================== 4. 时间轴 ===========================
def collect_timeline_events(wb):
    """合并时间线媒体，保留页面顺序和分组日期。"""
    raw = read_sheet(wb, "timeline")
    if not raw:
        return OrderedDict()

    unknown_tags = sorted({row.get("tag", "") for row in raw if row.get("tag", "") and row["tag"] not in TIMELINE_TAGS})
    if unknown_tags:
        raise ValueError(f"timeline 表含有未知 tag: {', '.join(unknown_tags)}")

    # 构建列映射
    header_keys = list(raw[0].keys())
    data_rows = []
    for d in raw:
        data_rows.append([d.get(k, "") for k in header_keys])

    # 构建列索引
    col_map = {name.strip().lower(): i for i, name in enumerate(header_keys)}
    def get_col(row, name):
        idx = col_map.get(name.strip().lower())
        if idx is not None and idx < len(row):
            return (row[idx] or "").strip()
        return ""

    events = OrderedDict()
    grouped_rows = OrderedDict()

    for row in data_rows:
        group = get_col(row, "group")
        date = normalize_date(get_col(row, "date"))
        title = get_col(row, "title")
        category = get_col(row, "category")
        desc = get_col(row, "description")
        tag = get_col(row, "tag")
        mt = get_col(row, "media_type").lower()

        if group:
            grouped_rows.setdefault(group, []).append({
                "date": date, "title": title, "category": category,
                "desc": desc, "tag": tag, "media_type": mt,
                "media_src": get_col(row, "media_src"),
                "media_caption": get_col(row, "media_caption"),
                "media_url": get_col(row, "media_url"),
                "media_title": get_col(row, "media_title"),
            })
            continue

        key = (date, title, category, desc, tag)
        events.setdefault(key, [])
        media = None
        if mt == "image":
            media = {"type": "image", "src": fix_path(get_col(row, "media_src"), "timeline")}
            if get_col(row, "media_caption"):
                media["caption"] = get_col(row, "media_caption")
        elif mt == "video":
            media = {"type": "video", "src": get_col(row, "media_src")}
            if get_col(row, "media_caption"):
                media["caption"] = get_col(row, "media_caption")
        elif mt == "internal":
            media = {"type": "internal", "kind": get_col(row, "media_src"), "ref": get_col(row, "media_title")}
        elif mt == "link":
            media = {"type": "link", "url": get_col(row, "media_url")}
            if get_col(row, "media_title"):
                media["title"] = get_col(row, "media_title")
        if media:
            events[key].append(media)

    # 处理分组事件
    for group_name, rows in grouped_rows.items():
        dates = sorted(set(r["date"] for r in rows if r["date"]))
        merged_date = dates[0] if len(dates) == 1 else f"{dates[0]} ~ {dates[-1]}"
        first = rows[0]
        key = (merged_date, first["title"], first["category"], first["desc"], first["tag"])
        events[key] = []
        images_by_src = {}
        for r in rows:
            mt = r["media_type"].lower()
            media = None
            if mt == "image":
                src = fix_path(r["media_src"], "timeline")
                if src in images_by_src:
                    if r["media_caption"]:
                        images_by_src[src].setdefault("caption", r["media_caption"])
                    continue
                media = {"type": "image", "src": src}
                images_by_src[src] = media
                if r["media_caption"]:
                    media["caption"] = r["media_caption"]
            elif mt == "video":
                media = {"type": "video", "src": r["media_src"]}
                if r["media_caption"]:
                    media["caption"] = r["media_caption"]
            elif mt == "internal":
                media = {"type": "internal", "kind": r["media_src"], "ref": r["media_title"]}
            elif mt == "link":
                media = {"type": "link", "url": r["media_url"]}
                if r["media_title"]:
                    media["title"] = r["media_title"]
            if media:
                events[key].append(media)

    return events


def timeline_entries(events):
    """同日同名事件按时间线顺序分配分享链接，补图不影响编号。"""
    counts = {}
    for event in events:
        date, title, category, _, tag = event
        key = date, title, category, tag
        counts[key] = counts.get(key, 0) + 1
        item_id = hash_id(*key) if counts[key] == 1 else hash_id(*key, counts[key])
        # 补全单曲名后沿用已发布的分享链接。
        if counts[key] == 1 and key == ("2027/1/27", "Ave Mujica 4th Single 「Vertigo」 发售", "organization", "album"):
            item_id = "AT0bzmmBmnu"
        yield event, item_id


def generate_timeline(wb, media_root=None):
    from timeline_checks import check_timeline
    if 'timeline' in wb.sheetnames:
        errors = [f'{location} · {message}' for level, location, message in check_timeline(wb['timeline'], media_root or ROOT) if level == 'ERROR']
        if errors:
            raise ValueError('Timeline 体检未通过：\n' + '\n'.join(errors))
    events = collect_timeline_events(wb)
    if not events:
        return 0

    lines = []
    lines.append("// 时间轴数据")
    lines.append("// 由 generate_all.py 自动生成，请勿手动修改")
    lines.append("")
    from timeline_links import ArchiveLinks
    archives = ArchiveLinks(wb)
    lines.append("var timelineData = [")
    for i, (key, event_id) in enumerate(timeline_entries(events)):
        date, title, category, desc, tag = key
        media_list = [m for m in events[key] if m["type"] != "internal"]
        related = archives.resolve(key, events[key])
        lines.append("  {")
        lines.append(f'    hash_id: "{event_id}",')
        lines.append(f'    date: "{js_str(date)}",')
        lines.append(f'    title: "{js_str(title)}",')
        lines.append(f'    category: "{js_str(category)}",')
        lines.append(f'    description: "{js_str(desc)}",')
        lines.append(f'    tag: "{js_str(tag)}",')
        if related:
            lines.append("    related: " + json.dumps(related, ensure_ascii=False, separators=(",", ":")) + ",")
        if media_list:
            lines.append("    media: [")
            for j, m in enumerate(media_list):
                if m["type"] == "image":
                    cap = f', caption: "{js_str(m["caption"])}"' if "caption" in m else ""
                    lines.append(f'      {{ type: "image", src: "{js_str(m["src"])}"{cap} }}' + ("," if j < len(media_list) - 1 else ""))
                elif m["type"] == "video":
                    cap = f', caption: "{js_str(m["caption"])}"' if "caption" in m else ""
                    lines.append(f'      {{ type: "video", src: "{js_str(m["src"])}"{cap} }}' + ("," if j < len(media_list) - 1 else ""))
                elif m["type"] == "link":
                    ttl = f', title: "{js_str(m["title"])}"' if "title" in m else ""
                    lines.append(f'      {{ type: "link", url: "{js_str(m["url"])}"{ttl} }}' + ("," if j < len(media_list) - 1 else ""))
            lines.append("    ]")
        else:
            lines.append("    media: []")
        lines.append("  }" + ("," if i < len(events) - 1 else ""))
    lines.append("];")
    lines.append("")
    lines.append("const timelineConfig = {")
    lines.append('  zeroDate: "2023-06-04",')
    lines.append("  pixelsPerDay: 4")
    lines.append("};")
    lines.append("")
    lines.append("var timelineTagOptions = " + json.dumps(TIMELINE_TAGS, ensure_ascii=False) + ";")

    with open(OUTPUTS["timeline"], "w", encoding="utf-8") as f:
        f.write("\n".join(lines) + "\n")
    return len(events)


# =========================== 5. 画廊 ===========================
def parse_gallery_tags(raw_tags):
    """解析 "LIVE:0th, LIVE:1st" 为嵌套 dict"""
    result = {}
    if not raw_tags:
        return result
    for tag in raw_tags.split(","):
        tag = tag.strip()
        if not tag:
            continue
        if ":" in tag:
            cat, sub = tag.split(":", 1)
            cat, sub = cat.strip(), sub.strip()
            if sub:
                result.setdefault(cat, [])
                if sub not in result[cat]:
                    result[cat].append(sub)
        else:
            cat = tag.strip()
            if cat and cat not in result:
                result[cat] = []
    return result

def is_gallery_image(filename):
    """画廊只收录图片目录顶层文件，排除其子目录中的素材。"""
    path = str(filename or "").strip().replace("\\", "/")
    if not path:
        return False
    parts = path.split("/")
    for index, part in enumerate(parts):
        if part.lower() in {"image", "images"}:
            return len(parts[index + 1:]) == 1 and bool(parts[-1])
    return True


def gallery_image_key(filename):
    """统一扫描去重键：兼容裸文件名、相对路径、反斜杠和 Windows 大小写。"""
    path = posixpath.normpath(unquote(str(filename or "").strip()).replace("\\", "/"))
    for prefix in ("../images/", "images/", "/images/"):
        if path.lower().startswith(prefix):
            path = path[len(prefix):]
            break
    return path.casefold()


def gallery_rows(wb):
    """生成与搜索共用唯一图片列表；保留首次记录，不改写人工维护的表格。"""
    rows = read_sheet(wb, "gallery_images")
    # 保留工作簿中的记录用于扫描去重；同一图片任一记录标记除外即隐藏。
    excluded = set()
    for row in rows:
        tags = parse_gallery_tags(row.get("tags", ""))
        if "除外" in tags or "除外" in tags.get("类型", []):
            excluded.add(gallery_image_key(row.get("filename")))
    seen = set()
    for row in rows:
        filename = row.get("filename")
        if not is_gallery_image(filename):
            continue
        key = gallery_image_key(filename)
        if key not in seen and key not in excluded:
            seen.add(key)
            yield row


def generate_gallery(wb):
    images_raw = gallery_rows(wb)
    images = []
    for img in images_raw:
        image_id = hash_id(img["filename"])
        images.append({
            "hash_id": image_id,
            "filename": img.get("filename", ""),
            "title": img.get("title", ""),
            "date": img.get("date", ""),
            "tags": parse_gallery_tags(img.get("tags", "")),
            "description": img.get("description", "")
        })

    # ID 在洗牌前生成，确保重新生成不影响图片直达链接。
    random.shuffle(images)

    try:
        from PIL import Image
    except ImportError:
        Image = None
    thumb_dir = os.path.join(ROOT, "images", "thumbs")
    if Image:
        os.makedirs(thumb_dir, exist_ok=True)
    for item in images:
        item["thumbnail"] = item["filename"]
        path = item["filename"]
        if not Image or not path.startswith("../images/"):
            continue
        source = os.path.normpath(os.path.join(ROOT, "gallery", path))
        if not os.path.isfile(source):
            continue
        thumbnail = os.path.join(thumb_dir, item["hash_id"] + ".webp")
        if not os.path.isfile(thumbnail) or os.path.getmtime(thumbnail) < os.path.getmtime(source):
            with Image.open(source) as picture:
                picture.thumbnail((480, 480))
                picture.save(thumbnail, "WEBP", quality=74, method=5)
        item["thumbnail"] = "../images/thumbs/" + item["hash_id"] + ".webp"

    lines = []
    lines.append("// 画廊图片数据")
    lines.append("// 由 generate_all.py 自动生成，请勿手动修改")
    lines.append("")
    lines.append("var galleryData = [")
    for i, item in enumerate(images):
        lines.append("  {")
        lines.append(f'    hash_id: "{item["hash_id"]}",')
        lines.append(f'    filename: "{js_str(item["filename"])}",')
        lines.append(f'    thumbnail: "{js_str(item["thumbnail"])}",')
        lines.append(f'    title: "{js_str(item["title"])}",')
        lines.append(f'    date: "{js_str(item["date"])}",')
        lines.append(f'    tags: {json.dumps(item["tags"], ensure_ascii=False)},')
        lines.append(f'    description: "{js_str(item["description"])}"')
        lines.append("  }" + ("," if i < len(images) - 1 else ""))
    lines.append("];")

    with open(OUTPUTS["gallery"], "w", encoding="utf-8") as f:
        f.write("\n".join(lines) + "\n")
    return len(images)


# =========================== 6. 访谈 ===========================
def interview_section_text(heading):
    """把标题的 Markdown 和访谈自定义标签转换为目录纯文本。"""
    from html.parser import HTMLParser

    class TextCollector(HTMLParser):
        def __init__(self):
            super().__init__(convert_charrefs=True)
            self.parts = []

        def handle_data(self, data):
            self.parts.append(data)

        def handle_starttag(self, tag, attrs):
            if tag == "img":
                self.parts.append(dict(attrs).get("alt", ""))

    heading = re.sub(r'\[br\]', ' ', heading, flags=re.IGNORECASE)
    heading = re.sub(r'\[/?(?:c\d+(?:\+c\d+)*|original|translation)\]', '', heading, flags=re.IGNORECASE)
    collector = TextCollector()
    collector.feed(render_md_to_html("## " + heading))
    return re.sub(r'\s+', ' ', ''.join(collector.parts)).strip()


def extract_interview_sections(markdown):
    """从 Markdown 二级标题生成稳定的文章目录。"""
    headings = re.findall(r'^##\s+(.+?)\s*$', (markdown or "").lstrip('\ufeff'), flags=re.MULTILINE)
    sections = []
    for index, heading in enumerate(headings, 1):
        title = interview_section_text(heading)
        if title:
            sections.append({"id": f"section-{index:02d}", "title": title})
    return sections


def add_interview_section_ids(rendered_html, sections):
    """将目录 ID 按顺序写入已经渲染的 h2，避免浏览器端猜测锚点。"""
    section_index = 0

    def replace_heading(match):
        nonlocal section_index
        if section_index >= len(sections):
            return match.group(0)
        section_id = sections[section_index]["id"]
        section_index += 1
        return f'<h2 id="{section_id}">{match.group(1)}</h2>'

    return re.sub(r'<h2>(.*?)</h2>', replace_heading, rendered_html, flags=re.DOTALL)


def interview_date_key(raw):
    match = re.search(r'(\d{4})[\/\-.](\d{1,2})[\/\-.](\d{1,2})', str(raw or ""))
    if not match:
        return (0, 0, 0)
    return tuple(int(part) for part in match.groups())


def interview_people(raw):
    parts = re.split(r'\s*(?:x|×|＆|&|、|・|/|／|,|，)\s*', str(raw or ""), flags=re.IGNORECASE)
    return {part.strip() for part in parts if part.strip()}


def interview_series_key(title):
    text = str(title or "")
    reduced = re.sub(r'[（(]?\s*(?:前|中|后|後)篇\s*[）)]?', '', text)
    reduced = re.sub(r'第\s*\d+\s*回', '', reduced)
    reduced = re.sub(r'\s+', '', reduced)
    reduced = re.sub(r'[「」『』“”‘’【】\[\]（）()·・:：!！?？,，。\-—_]', '', reduced)
    return reduced if reduced and reduced != re.sub(r'\s+', '', text) else ""


def interview_text_features(text):
    normalized = str(text or "").lower()
    for stopword in (
        "ave mujica", "bang dream", "访谈", "采访", "对谈", "专访", "部分",
        "前篇", "中篇", "后篇", "後篇", "解说", "杂志", "live"
    ):
        normalized = normalized.replace(stopword, "")
    normalized = re.sub(r'[^0-9a-z\u3400-\u9fff]+', '', normalized)
    return {normalized[index:index + 2] for index in range(max(0, len(normalized) - 1))}


def interview_similarity(left, right):
    reasons = []
    score = 0.0
    left_series = interview_series_key(left["title"])
    right_series = interview_series_key(right["title"])
    if left_series and left_series == right_series:
        score += 100
        reasons.append("同系列")

    shared_people = interview_people(left["interviewee"]) & interview_people(right["interviewee"])
    named_people = sorted(person for person in shared_people if person.lower() != "ave mujica")
    if named_people:
        score += 38 * len(named_people)
        reasons.append("共同受访者：" + "、".join(named_people[:2]))
    elif shared_people:
        score += 12
        reasons.append("同为全员访谈")

    left_features = interview_text_features(left["title"])
    right_features = interview_text_features(right["title"])
    if left_features and right_features:
        overlap = len(left_features & right_features) / len(left_features | right_features)
        score += overlap * 24
        if overlap >= 0.28 and not reasons:
            reasons.append("相近主题")

    left_sections = interview_text_features("".join(section["title"] for section in left["sections"]))
    right_sections = interview_text_features("".join(section["title"] for section in right["sections"]))
    if left_sections and right_sections:
        score += len(left_sections & right_sections) / len(left_sections | right_sections) * 8

    left_date = interview_date_key(left["date"])
    right_date = interview_date_key(right["date"])
    if left_date[0] and right_date[0]:
        try:
            distance = abs((datetime(*left_date) - datetime(*right_date)).days)
            if distance <= 14:
                score += 3
            elif distance <= 120:
                score += 1
        except ValueError:
            pass

    if not reasons and score >= 5:
        reasons.append("相近主题")
    return score, (reasons[0] if reasons else "相关访谈")


def enrich_interview_navigation(interviews):
    """生成时间导航与关联访谈；相同日期按原始表格顺序保持稳定。"""
    chronological = sorted(
        enumerate(interviews),
        key=lambda pair: (interview_date_key(pair[1]["date"]), pair[0])
    )
    for position, (_, item) in enumerate(chronological):
        item["previous_id"] = chronological[position - 1][1]["hash_id"] if position else ""
        item["next_id"] = chronological[position + 1][1]["hash_id"] if position + 1 < len(chronological) else ""

    for index, item in enumerate(interviews):
        candidates = []
        for other_index, other in enumerate(interviews):
            if index == other_index:
                continue
            score, reason = interview_similarity(item, other)
            candidates.append((score, interview_date_key(other["date"]), -other_index, other["hash_id"], reason))
        candidates.sort(reverse=True)
        item["related"] = [
            {"id": candidate[3], "reason": candidate[4]}
            for candidate in candidates
            if candidate[0] >= 5
        ][:3]


def generate_interview(wb):
    raw = read_sheet(wb, "interview")
    interviews = []
    MC_DIR = os.path.join(ROOT, "_data", "mc")

    for r in raw:
        if not r.get("title"):
            continue
        if_translated = str(r.get("if_translated", "no") or "no").strip().lower()
        if if_translated not in ("yes", "no"):
            print(f"  ⚠ interview: {r.get('title', '')} 的 if_translated 值无效，按 no 处理")
            if_translated = "no"
        md_path = r.get("md_path", "").strip()
        md_content = ""
        if md_path:
            # md_path 可能是相对路径如 "mc/sample_interview.md"
            full_path = os.path.join(ROOT, "_data", md_path.lstrip("/\\"))
            if not os.path.exists(full_path):
                # 尝试直接从 _data 目录找
                full_path = os.path.join(DATA_DIR, md_path.lstrip("/\\"))
            if os.path.isfile(full_path):
                with open(full_path, "r", encoding="utf-8") as f:
                    md_content = f.read()
        sections = extract_interview_sections(md_content)
        rendered_html = add_interview_section_ids(render_md_to_html(md_content), sections)
        interviews.append({
            "poster": fix_path(r.get("poster", ""), "interview"),
            "date": r.get("date", "").strip(),
            "interviewee": r.get("interviewee", "").strip(),
            "title": r.get("title", "").strip(),
            "if_translated": if_translated,
            "hash_id": hash_id(r.get("title", "").strip(), r.get("interviewee", "").strip(), r.get("date", "").strip()),
            "md_html": rendered_html,
            "sections": sections
        })

    enrich_interview_navigation(interviews)

    lines = []
    lines.append("// 访谈数据")
    lines.append("// 由 generate_all.py 自动生成，请勿手动修改")
    lines.append("")
    lines.append("var interviewData = [")
    for i, item in enumerate(interviews):
        lines.append("  {")
        lines.append(f'    poster: "{js_str(item["poster"])}",')
        lines.append(f'    date: "{js_str(item["date"])}",')
        lines.append(f'    interviewee: "{js_str(item["interviewee"])}",')
        lines.append(f'    title: "{js_str(item["title"])}",')
        lines.append(f'    if_translated: "{js_str(item["if_translated"])}",')
        lines.append(f'    hash_id: "{js_str(item["hash_id"])}",')
        lines.append(f'    sections: {json.dumps(item["sections"], ensure_ascii=False)},')
        lines.append(f'    related: {json.dumps(item["related"], ensure_ascii=False)},')
        lines.append(f'    previous_id: "{js_str(item["previous_id"])}",')
        lines.append(f'    next_id: "{js_str(item["next_id"])}",')
        lines.append(f'    article_path: "articles/{item["hash_id"]}.js"')
        lines.append("  }" + ("," if i < len(interviews) - 1 else ""))
    lines.append("];")

    with open(OUTPUTS["interview"], "w", encoding="utf-8") as f:
        f.write("\n".join(lines) + "\n")
    article_dir = os.path.join(ROOT, "interview", "articles")
    os.makedirs(article_dir, exist_ok=True)
    expected = set()
    for item in interviews:
        filename = item["hash_id"] + ".js"
        expected.add(filename)
        with open(os.path.join(article_dir, filename), "w", encoding="utf-8") as f:
            f.write("window.WIJIPEDIA_INTERVIEW_ARTICLES = window.WIJIPEDIA_INTERVIEW_ARTICLES || {};\n")
            f.write("window.WIJIPEDIA_INTERVIEW_ARTICLES[" + json.dumps(item["hash_id"]) + "] = " + json.dumps(item["md_html"], ensure_ascii=False) + ";\n")
    for filename in os.listdir(article_dir):
        if filename.endswith(".js") and filename not in expected:
            os.remove(os.path.join(article_dir, filename))
    return len(interviews)


# =========================== 7. 唱片目录 ===========================
def split_list(raw, separator=","):
    """将 Excel 中以逗号分隔的单元格转换为列表，忽略空项。"""
    return [item.strip() for item in (raw or "").split(separator) if item.strip()]


def excel_bool(raw):
    """解析 Excel 中便于手工填写的布尔值。"""
    return str(raw or "").strip().lower() in ("1", "true", "yes", "y", "是", "有")


def generate_discography(wb):
    """将发行作品、版本、内容和特典内容表合并为页面所需的嵌套数据。"""
    releases_raw = read_sheet(wb, "discography_releases")
    editions_raw = read_sheet(wb, "discography_editions")
    contents_raw = read_sheet(wb, "discography_contents")
    bonus_contents_raw = read_sheet(wb, "discography_bonus_contents")

    editions_by_release = {}
    for row in editions_raw:
        release_id = row.get("release_id", "").strip()
        name = row.get("edition_name", "").strip()
        if not release_id or not name:
            continue
        editions_by_release.setdefault(release_id, []).append({
            "name": name,
            "type": row.get("edition_type", ""),
            "catalog_no": row.get("catalog_no", ""),
            "price": row.get("price", ""),
            "cover": fix_path(row.get("cover", ""), "discography"),
            "cover_gallery": [fix_path(path, "discography") for path in split_list(row.get("cover_gallery", ""), "|")],
            "format": row.get("format", ""),
            "distribution": row.get("distribution", ""),
            "limited": row.get("limited", ""),
            "bonus": split_list(row.get("bonus", ""), "|"),
            "features": {
                "cd": excel_bool(row.get("includes_cd", "")),
                "bluray": excel_bool(row.get("includes_bluray", "")),
                "box": excel_bool(row.get("includes_box", "")),
                "goods": excel_bool(row.get("includes_goods", ""))
            }
        })

    contents_by_release = {}
    contents_by_edition = {}
    for row in contents_raw:
        release_id = row.get("release_id", "").strip()
        if not release_id:
            continue
        item = {
            "disc_no": row.get("disc_no", ""),
            "disc_type": row.get("disc_type", ""),
            "track_no": row.get("track_no", ""),
            "song_name": row.get("song_name", ""),
            "content_title": row.get("content_title", ""),
            "duration": row.get("duration", ""),
            "note": row.get("note", "")
        }
        edition_name = row.get("edition_name", "").strip()
        if edition_name:
            contents_by_edition.setdefault((release_id, edition_name), []).append(item)
        else:
            contents_by_release.setdefault(release_id, []).append(item)

    bonus_contents_by_release = {}
    for row in bonus_contents_raw:
        release_id = row.get("release_id", "").strip()
        if not release_id:
            continue
        bonus_id = row.get("bonus_id", "").strip() or row.get("disc_name", "").strip() or "bonus"
        bonus_contents_by_release.setdefault(release_id, []).append({
            "bonus_id": bonus_id,
            "disc_name": row.get("disc_name", ""),
            "track_no": row.get("track_no", ""),
            "song_name": row.get("song_name", ""),
            "note": row.get("note", "")
        })

    releases = []
    for row in releases_raw:
        release_id = row.get("release_id", "").strip()
        if not release_id:
            continue
        editions = editions_by_release.get(release_id, [])
        for edition in editions:
            edition["contents"] = contents_by_edition.get((release_id, edition["name"]), [])
        releases.append({
            "id": release_id,
            "hash_id": hash_id(row.get("title", ""), row.get("title_jp", ""), normalize_date(row.get("release_date", ""))),
            "title": row.get("title", ""),
            "title_jp": row.get("title_jp", ""),
            "release_date": normalize_date(row.get("release_date", "")),
            "type": row.get("type", ""),
            "formats": split_list(row.get("formats", "")),
            "label": row.get("label", ""),
            "description": row.get("description", ""),
            "cover": fix_path(row.get("cover", ""), "discography"),
            "search_keywords": row.get("search_keywords", ""),
            "chart": {
                "first_day_rank": row.get("chart_first_day_rank", ""),
                "first_week_sales": row.get("chart_first_week_sales", ""),
                "first_week_rank": row.get("chart_first_week_rank", ""),
                "total_sales": row.get("chart_total_sales", ""),
                "source": row.get("chart_source", "")
            },
            "contents": contents_by_release.get(release_id, []),
            "bonus_contents": bonus_contents_by_release.get(release_id, []),
            "editions": editions
        })

    js = "// 唱片目录数据\n// 由 generate_all.py 自动生成，请勿手动修改。\n\n"
    js += "var discographyData = " + json.dumps(releases, ensure_ascii=False, indent=2) + ";\n"
    with open(OUTPUTS["discography"], "w", encoding="utf-8") as f:
        f.write(js)
    return len(releases)


# =========================== 8. 全局搜索 ===========================
def search_plain_text(value):
    """把 Markdown / HTML 压缩为适合浏览器检索的纯文本。"""
    text = str(value or "")
    text = re.sub(r"\[/?(?:br|translation)\]", " ", text)
    text = re.sub(r"\[/?(?:original|c\d+(?:\+c\d+)*)\]", "", text)
    text = text.replace("**", "")
    text = re.sub(r"```[\s\S]*?```", " ", text)
    text = re.sub(r"!\[([^\]]*)\]\([^)]*\)", r" \1 ", text)
    text = re.sub(r"\[([^\]]+)\]\([^)]*\)", r" \1 ", text)
    text = re.sub(r"<[^>]+>", " ", text)
    text = re.sub(r"(^|\s)[#>*_`~-]+", " ", text)
    text = html_lib.unescape(text)
    return re.sub(r"\s+", " ", text).strip()


def search_root_path(path):
    """数据页中的 ../images 路径转换为相对于站点根目录的路径。"""
    value = str(path or "").replace("\\", "/")
    while value.startswith("../"):
        value = value[3:]
    return value


def program_roles(wb, episodes, aliases):
    """Series defaults and per-episode overrides are independent tables on one sheet."""
    def names(value):
        return list(dict.fromkeys(aliases.get(n, n) for n in split_list(value, "|")))

    series, overrides = {}, {}
    for row in read_sheet(wb, "program_series"):
        program = row.get("program")
        if program:
            if program in series:
                raise ValueError(f"program_series 节目系列重复：{program}")
            kind = row.get("type") or "other"
            if kind not in {"livestream", "special", "radio", "other"}:
                raise ValueError(f"program_series 未识别的节目类型：{kind}")
            series[program] = (kind, names(row.get("regular_hosts", "")))
        elif row.get("type") or row.get("regular_hosts"):
            raise ValueError("program_series 缺少节目系列")
        key = row.get("program_id")
        if key:
            if key in overrides:
                raise ValueError(f"program_series 单期配置重复：{key}")
            overrides[key] = row
        elif any(row.get(k) for k in ("hosts", "guests", "participants")):
            raise ValueError("program_series 单期配置缺少 program_id")

    for item in episodes:
        kind, fixed = series.get(item["program"], ("other", []))
        key = item["program_id"]
        row = overrides.pop(key, {})
        cast = {p["name"] for p in item["performers"]}
        roles = {}
        for column, role in (("hosts", "host"), ("guests", "guest"), ("participants", "participant")):
            value = row.get(column, "")
            if column == "hosts" and value == "-":
                continue
            for name in names(value):
                if name not in cast or name in roles:
                    raise ValueError(f"program_series {key} 出演者未列入当期或身份冲突：{name}")
                roles[name] = "fixed" if role == "host" and name in fixed else role
        if not row.get("hosts"):
            for name in fixed:
                if name in cast:
                    roles.setdefault(name, "fixed")
        item.update(program_type=kind, regular_hosts=fixed, roles=roles)
    if overrides:
        raise ValueError("program_series 未找到节目：" + ", ".join(overrides))


def generate_programs(wb):
    """Read the episode table and independent N:Q cast dictionary."""
    rows = read_sheet(wb, "programs")
    cast, aliases = {}, {}
    for order, row in enumerate(rows):
        name = row.get("cast_name", "")
        if not name:
            continue
        cast[name] = {"name": name, "order": order, "bands": split_list(row.get("band", ""), "|"),
                      "color": row.get("band_color", ""), "aliases": split_list(row.get("aliases", ""), "|")}
        for alias in [name, *cast[name]["aliases"]]:
            if alias in aliases and aliases[alias] != name:
                raise ValueError(f"出演者别名冲突：{alias}")
            aliases[alias] = name
    episodes, seen = [], set()
    for row in rows:
        if not row.get("program"):
            continue
        item = {key: row.get(key, "") for key in ("program_id", "program", "episode", "date", "time", "timezone", "title", "video_url", "cover", "notes")}
        item["date"] = normalize_date(item["date"].split(" ")[0])
        if item["date"]:
            item["date"] = datetime.strptime(item["date"], "%Y/%m/%d").strftime("%Y-%m-%d")
        item["time"] = item["time"][:5]
        item["program_id"] = item["program_id"] or hash_id(item["program"], item["episode"], item["date"], item["title"])
        if item["program_id"] in seen:
            raise ValueError(f"节目 ID 重复：{item['program_id']}")
        seen.add(item["program_id"])
        names = list(dict.fromkeys(aliases.get(name, name) for name in split_list(row.get("performers", ""), "|")))
        item["performers"] = [cast.get(name, {"name": name, "bands": [], "color": "", "aliases": []}) for name in names]
        item["clips"] = split_list(row.get("clips", ""), "|")
        item["cover"] = fix_path(item["cover"], "programs")
        episodes.append(item)
    program_roles(wb, episodes, aliases)
    episodes.sort(key=lambda item: (item["date"], item["episode"]), reverse=True)
    os.makedirs(os.path.dirname(OUTPUTS["programs"]), exist_ok=True)
    with open(OUTPUTS["programs"], "w", encoding="utf-8") as file:
        file.write("// 由 generate_all.py 自动生成，请在 data.xlsx 的 programs 和 program_series 表维护。\n")
        file.write("window.programsData = " + json.dumps(episodes, ensure_ascii=False, indent=2) + ";\n")
    return len(episodes)


def generate_upcoming_events(wb, timeline_events=None):
    """汇总歌曲、演出、唱片和指定的时间线类别（含个人工作行程）。"""
    events = []
    for sheet, item_type, date_field, title_field, section, anchor in (
        ("songs", "song", "release_date", "song_name_jp", "songs", "song"),
        ("lives", "live", "live_date", "live_name", "live", "live"),
        ("discography_releases", "discography", "release_date", "title_jp", "discography", "discography"),
    ):
        for row in read_sheet(wb, sheet):
            date = normalize_date(row.get(date_field, ""))
            if not date:
                continue
            if item_type == "song":
                item_id = hash_id(row.get("song_name", ""), row.get("song_name_jp", ""), date)
                title = row.get(title_field, "") or row.get("song_name", "")
            elif item_type == "live":
                item_id = hash_id(row.get("live_name", ""), date, row.get("live_venue", ""))
                title = row.get(title_field, "")
            else:
                item_id = hash_id(row.get("title", ""), row.get("title_jp", ""), date)
                title = row.get(title_field, "") or row.get("title", "")
            events.append({"type": item_type, "date": date, "title": title,
                           "url": f"../{section}/index.html#{anchor}={quote(item_id)}"})

    timeline_types = {"anime": "animation", "game": "animation", "book": "animation",
                      "program": "activity", "offline": "activity"}
    if timeline_events is None:
        timeline_events = collect_timeline_events(wb)
    for (date, title, category, description, tag), item_id in timeline_entries(timeline_events):
        item_type = timeline_types.get(tag) if category == "organization" else None
        if category == "personal" and tag == "business_mjc":
            item_type = "activity"
        if not item_type or not date or not title:
            continue
        start_date, _, end_date = date.partition(" ~ ")
        event = {"type": item_type, "date": start_date, "title": title,
                 "url": f"../timeline/index.html#timeline={quote(item_id)}"}
        if end_date:
            event["endDate"] = end_date
        events.append(event)

    with open(OUTPUTS["upcoming_events"], "w", encoding="utf-8") as file:
        file.write("// Upcoming 日历专用事件数据，由 generate_all.py 自动生成。\n")
        file.write("window.WIJIPEDIA_UPCOMING_EVENTS = " + json.dumps(events, ensure_ascii=False, separators=(",", ":")) + ";\n")
    return len(events)


def generate_search_indexes(wb):
    """生成轻量元数据索引，以及按需加载的歌词 / 访谈 / MC 正文索引。"""
    records = []
    bodies = {}

    def add_record(kind, item_id, title, subtitle, date, image, url, terms, body=""):
        title = str(title or "").strip()
        if not title or not item_id:
            return
        key = f"{kind}:{item_id}"
        records.append({
            "key": key,
            "type": kind,
            "title": title,
            "subtitle": str(subtitle or "").strip(),
            "date": str(date or "").strip(),
            "image": search_root_path(image),
            "url": url,
            "terms": search_plain_text(" ".join(str(value or "") for value in terms))
        })
        sections = [[part, search_plain_text(value)] for part, value in body]
        sections = [section for section in sections if section[1]]
        if sections:
            bodies[key] = sections

    # 歌曲：歌词和评论进入按需正文索引。
    comments_by_song = {}
    song_ids = {}
    for row in read_sheet(wb, "song_comments"):
        name = row.get("song_name", "")
        if name:
            comments_by_song.setdefault(name, []).append(row.get("comment_text", ""))
    for row in read_songs_with_lyrics(wb):
        name = row.get("song_name", "")
        if not name:
            continue
        item_id = hash_id(name, row.get("song_name_jp", ""), normalize_date(row.get("release_date", "")))
        for alias in (name, row.get("song_name_jp", "")):
            if alias:
                song_ids[alias.strip().casefold()] = item_id
        date = normalize_date(row.get("release_date", ""))
        add_record(
            "song", item_id, row.get("song_name_jp", "") or name,
            name if row.get("song_name_jp", "") else row.get("album", ""), date,
            fix_path(row.get("cover", ""), "songs"), f"songs/index.html#song={quote(item_id)}",
            [name, row.get("song_name_jp", ""), row.get("album", ""), row.get("album_year", ""),
             row.get("type", ""), row.get("lyricist", ""), row.get("composer", ""),
             row.get("arranger", ""), row.get("first_stage", ""), row.get("search_keywords", ""),
             row.get("appearances", "")],
            [(f"{lang}-{i}", line) for lang in ("jp", "cn")
             for i, line in enumerate(row.get("lyrics_" + lang, "").split(r"\n"))] +
            [(f"comment-{i}", value.replace(r"\n", " ")) for i, value in enumerate(comments_by_song.get(name, []))]
        )

    # Live：曲目表放入轻量索引，较长的 MC 放入正文索引。
    setlists = {}
    for row in read_sheet(wb, "setlist"):
        name = row.get("live_name", "")
        if name:
            setlists.setdefault(name, []).append(row)
    for row in read_sheet(wb, "lives"):
        name = row.get("live_name", "")
        if not name:
            continue
        date = normalize_date(row.get("live_date", ""))
        item_id = hash_id(name, date, row.get("live_venue", ""))
        live_tracks = setlists.get(name, [])
        mc_parts = []
        for i, track in enumerate(live_tracks):
            mc_file = track.get("mc_file", "").strip()
            if not mc_file:
                continue
            md_path = os.path.join(ROOT, "_data", mc_file)
            if os.path.isfile(md_path):
                with open(md_path, "r", encoding="utf-8") as file:
                    mc_parts.append((f"mc-{i}", file.read()))
        add_record(
            "live", item_id, name,
            " · ".join(value for value in [date, row.get("live_venue", "")] if value), date,
            fix_path(row.get("kv", "") or row.get("poster", ""), "live"),
            f"live/index.html#live={quote(item_id)}",
            [name, row.get("live_venue", ""), row.get("live_tag", ""), row.get("description", ""),
             row.get("for short", ""), *[track.get("track_title", "") for track in live_tracks]],
            mc_parts
        )
        # 首页只需曲序，不加载整份返图和幕间正文。没有对应曲目的项目保留原名。
        records[-1]["tracks"] = [
            [song_ids.get(track.get("track_title", "").strip().casefold(), ""), track.get("track_title", "")]
            for track in live_tracks if track.get("track_num")
        ]

    # 时间线：完全复用页面生成时的合并和 hash 规则。
    timeline_events = collect_timeline_events(wb)
    for (date, title, category, description, tag), item_id in timeline_entries(timeline_events):
        add_record("timeline", item_id, title, " · ".join(value for value in [date, tag] if value), date, "",
                   f"timeline/index.html#timeline={quote(item_id)}",
                   [title, category, description, tag, date])

    # 画廊。
    for row in gallery_rows(wb):
        filename = row.get("filename", "")
        item_id = hash_id(filename)
        add_record("gallery", item_id, row.get("title", "") or os.path.basename(filename),
                   row.get("tags", ""), row.get("date", ""), filename,
                   f"gallery/index.html#gallery={quote(item_id)}",
                   [row.get("title", ""), row.get("tags", ""), row.get("description", ""), row.get("date", "")])

    # 访谈：正文只写入第二层索引。
    for row in read_sheet(wb, "interview"):
        title = row.get("title", "")
        if not title:
            continue
        date = row.get("date", "")
        interviewee = row.get("interviewee", "")
        item_id = hash_id(title.strip(), interviewee.strip(), date.strip())
        body = ""
        md_path = row.get("md_path", "").strip()
        if md_path:
            full_path = os.path.join(ROOT, "_data", md_path.lstrip("/\\"))
            if os.path.isfile(full_path):
                with open(full_path, "r", encoding="utf-8") as file:
                    body = file.read()
        add_record("interview", item_id, title, " · ".join(value for value in [interviewee, date] if value),
                   date, fix_path(row.get("poster", ""), "interview"),
                   f"interview/index.html#{quote(item_id)}", [title, interviewee, date], [("article", body)])

    # 唱片目录：版本、目录编号和收录内容都属于轻量元数据。
    editions_by_release = {}
    for row in read_sheet(wb, "discography_editions"):
        editions_by_release.setdefault(row.get("release_id", ""), []).append(row)
    contents_by_release = {}
    for row in read_sheet(wb, "discography_contents"):
        contents_by_release.setdefault(row.get("release_id", ""), []).append(row)
    bonuses_by_release = {}
    for row in read_sheet(wb, "discography_bonus_contents"):
        bonuses_by_release.setdefault(row.get("release_id", ""), []).append(row)
    for row in read_sheet(wb, "discography_releases"):
        release_id = row.get("release_id", "")
        if not release_id:
            continue
        date = normalize_date(row.get("release_date", ""))
        item_id = hash_id(row.get("title", ""), row.get("title_jp", ""), date)
        related = editions_by_release.get(release_id, []) + contents_by_release.get(release_id, []) + bonuses_by_release.get(release_id, [])
        related_terms = [" ".join(item.values()) for item in related]
        add_record("discography", item_id, row.get("title_jp", "") or row.get("title", ""),
                   " · ".join(value for value in [row.get("title", ""), row.get("type", ""), date] if value),
                   date, fix_path(row.get("cover", ""), "discography"),
                   f"discography/index.html#discography={quote(item_id)}",
                   [row.get("title", ""), row.get("title_jp", ""), row.get("type", ""),
                    row.get("formats", ""), row.get("label", ""), row.get("description", ""),
                    row.get("search_keywords", ""), *related_terms])

    with open(OUTPUTS["search_index"], "w", encoding="utf-8") as file:
        file.write("// 全局搜索轻量索引，由 generate_all.py 自动生成，请勿手动修改。\n")
        file.write("window.WIJIPEDIA_SEARCH_INDEX = ")
        file.write(json.dumps(records, ensure_ascii=False, separators=(",", ":")))
        file.write(";\n")
    archive = [
        {key: item[key] for key in ("key", "type", "date", "url")}
        for item in records if item["type"] in ("song", "live", "timeline", "interview", "discography")
    ]
    with open(OUTPUTS["daily_archive"], "w", encoding="utf-8") as file:
        file.write("// 今日随机档案专用索引，由 generate_all.py 自动生成。\n")
        file.write("window.WIJIPEDIA_DAILY_ARCHIVE = " + json.dumps(archive, ensure_ascii=False, separators=(",", ":")) + ";\n")
    generate_upcoming_events(wb, timeline_events)
    with open(OUTPUTS["search_bodies"], "w", encoding="utf-8") as file:
        file.write("// 全局搜索正文索引，首次输入搜索词时按需加载。\n")
        file.write("window.WIJIPEDIA_SEARCH_BODIES = ")
        file.write(json.dumps(bodies, ensure_ascii=False, separators=(",", ":")))
        file.write(";\n")
    return len(records), len(bodies)


# =========================== 初始化：合并旧 xlsx ===========================
def init_merged_xlsx():
    """从旧的分散 xlsx 合并创建 _data/data.xlsx"""
    os.makedirs(DATA_DIR, exist_ok=True)

    wb = openpyxl.Workbook()
    wb.remove(wb.active)  # 删除默认 sheet

    # 定义 sheet 名称映射：旧文件 key → (sheet 名称, 源 sheet 名称)
    sheet_sources = {
        "announcements":     [("announcements", None)],
        "songs":             [("songs", "songs"), ("song_comments", "comments"), ("song_live_history", "live_history")],
        "live":              [("lives", "lives"), ("setlist", "setlist"), ("backstage", "backstage")],
        "gallery":           [("gallery_images", "images")],
        "timeline":          [("timeline", "时间轴数据")],
        "interview":         [("interview", "interview")],
    }

    merged_count = 0
    for module_key, sheet_list in sheet_sources.items():
        old_path = OLD_XLSX[module_key]
        if not os.path.exists(old_path):
            print(f"  [SKIP] 旧文件不存在: {old_path}")
            continue
        old_wb = openpyxl.load_workbook(old_path)
        for new_sheet_name, old_sheet_name in sheet_list:
            src_name = old_sheet_name or old_wb.sheetnames[0] if old_wb.sheetnames else None
            if src_name and src_name in old_wb.sheetnames:
                ws_src = old_wb[src_name]
                ws_new = wb.create_sheet(new_sheet_name)
                for row in ws_src.iter_rows(values_only=True):
                    ws_new.append(list(row))
                merged_count += 1
                print(f"  [OK] {module_key}/{src_name} -> {new_sheet_name}")
        old_wb.close()

    if "something_new" not in wb.sheetnames:
        ws_new = wb.create_sheet("something_new")
        ws_new.append(["content_type", "content_ref", "update_date", "show", "update_note"])
        for col, options in (("A", NEW_CONTENT_TYPES), ("D", ("1", "0", "yes", "no"))):
            validation = openpyxl.worksheet.datavalidation.DataValidation(
                type="list", formula1='"' + ",".join(options) + '"', allow_blank=True)
            ws_new.add_data_validation(validation)
            validation.add(f"{col}2:{col}1048576")
        ws_new.column_dimensions["E"].width = 64
        print("  [OK] 创建 something_new 模板表")

    add_timeline_tag_validation(wb)
    wb.save(XLSX_PATH)
    print(f"\n合并完成！{merged_count} 个 Sheet 已写入 {XLSX_PATH}")
    return merged_count


# =========================== 画廊图片自动扫描 ===========================
def scan_gallery_images(log_func=None):
    """扫描 images/ 文件夹，将文件名写入 gallery_images sheet 的 filename 列"""
    images_dir = os.path.join(ROOT, "images")
    if not os.path.isdir(images_dir):
        (log_func or print)("  [跳过] images/ 目录不存在")
        return 0

    # 读取现有 xlsx 中的 gallery_images sheet
    try:
        import openpyxl
    except ImportError:
        (log_func or print)("  [失败] 缺少 openpyxl")
        return 0

    wb = openpyxl.load_workbook(XLSX_PATH)
    if "gallery_images" not in wb.sheetnames:
        (log_func or print)("  [失败] 找不到 gallery_images sheet")
        wb.close()
        return 0

    ws = wb["gallery_images"]
    # 找到 filename 列
    headers = [str(c.value).strip().lower() if c.value else "" for c in ws[1]]
    if "filename" not in headers:
        (log_func or print)("  [失败] gallery_images 表缺少 filename 列")
        wb.close()
        return 0
    filename_col = headers.index("filename") + 1  # 1-based

    # 收集现有文件名（跳过空行）
    existing = set()
    for row_idx in range(2, ws.max_row + 1):
        val = ws.cell(row=row_idx, column=filename_col).value
        if val and str(val).strip():
            existing.add(gallery_image_key(val))

    # 扫描 images/ 下所有图片文件
    IMG_EXTS = {".png", ".jpg", ".jpeg", ".webp", ".gif", ".bmp"}
    new_files = []
    for fname in sorted(os.listdir(images_dir)):
        ext = os.path.splitext(fname)[1].lower()
        key = gallery_image_key(fname)
        if (ext in IMG_EXTS and os.path.isfile(os.path.join(images_dir, fname))
                and key not in existing):
            new_files.append(fname)
            existing.add(key)

    if not new_files:
        (log_func or print)(f"  已扫描 {len(existing)} 张图片，无新增")
        wb.close()
        return 0

    # 写入新图片（追加到现有数据之后，路径格式为 ../images/xxx）
    next_row = ws.max_row + 1
    for fname in new_files:
        ws.cell(row=next_row, column=filename_col, value=f"../images/{fname}")
        next_row += 1

    wb.save(XLSX_PATH)
    wb.close()
    (log_func or print)(f"  新增 {len(new_files)} 张图片: {', '.join(new_files)}")
    return len(new_files)


# =========================== 主流程 ===========================
def inject_version(log_func=None):
    """数据已写完，先检查中日文用字，再刷新所有页面引用的版本号。"""
    from webfonts import update_webfonts
    font_version = update_webfonts(ROOT, log_func or print)
    version = datetime.now().strftime("%Y%m%d%H%M")
    html_files = [
        os.path.join(ROOT, "index.html"),
        os.path.join(ROOT, "songs", "index.html"),
        os.path.join(ROOT, "live", "index.html"),
        os.path.join(ROOT, "timeline", "index.html"),
        os.path.join(ROOT, "gallery", "index.html"),
        os.path.join(ROOT, "interview", "index.html"),
        os.path.join(ROOT, "discography", "index.html"),
        os.path.join(ROOT, "upcoming", "index.html"),
        os.path.join(ROOT, "programs", "index.html"),
    ]
    # 匹配所有本地 .css / .js / .svg 引用（跳过 https:// 外部链接）
    pattern = re.compile(
        r'((?:href|src)="(?!https?://)(?!data:)[^"]*\.(?:css|js|svg))'
        r'(?:\?v=[^"]*)?(")'
    )

    def versioned(match):
        tag = font_version if match[1].endswith("theme/fonts.css") else version
        return f"{match[1]}?v={tag}{match[2]}"

    for html_path in html_files:
        if not os.path.exists(html_path):
            continue
        with open(html_path, "r", encoding="utf-8") as f:
            html = f.read()
        new_html = pattern.sub(versioned, html)
        if new_html != html:
            with open(html_path, "w", encoding="utf-8") as f:
                f.write(new_html)
            (log_func or print)(f"  ✓ {os.path.relpath(html_path, ROOT)} → v={version}")
    return version


def main():
    if len(sys.argv) > 1 and sys.argv[1] == "--init":
        print("=== 初始化：从旧 xlsx 合并创建 _data/data.xlsx ===")
        init_merged_xlsx()
        print("\n现在可以运行 py generate_all.py 来生成所有 JS 文件。")
        return

    if not os.path.exists(XLSX_PATH):
        print(f"错误: 找不到 {XLSX_PATH}")
        print("请先运行 py generate_all.py --init 来从旧文件合并创建。")
        sys.exit(1)

    if len(sys.argv) > 1 and sys.argv[1] == "--programs":
        wb = openpyxl.load_workbook(XLSX_PATH, data_only=True)
        try:
            count = generate_programs(wb)
        finally:
            wb.close()
        print(f"✓ programs/data.js — {count} 期节目")
        return

    if len(sys.argv) > 1 and sys.argv[1] == "--upcoming":
        wb = openpyxl.load_workbook(XLSX_PATH, data_only=True)
        try:
            count = generate_upcoming_events(wb)
        finally:
            wb.close()
        print(f"✓ upcoming/events.js — {count} 条事件")
        return

    print("=== 唯鸡百科 · 统一数据生成 ===")
    print(f"数据源: {XLSX_PATH}\n")

    wb = openpyxl.load_workbook(XLSX_PATH, data_only=True)
    sheets = wb.sheetnames
    print(f"Sheet 列表: {', '.join(sheets)}\n")

    results = {}

    # 公告
    if "announcements" in sheets:
        n = generate_announcements(wb)
        results["公告"] = f"{n} 条"
        print(f"  ✓ announcements.js — {n} 条公告")

    # 首页精选内容
    if "something_new" in sheets:
        n = generate_something_new(wb)
        results["首页精选"] = f"{n} 条"
        print(f"  ✓ something-new.js — {n} 条精选内容")

    # 歌曲
    if "songs" in sheets:
        n = generate_songs(wb)
        results["歌曲"] = f"{n} 首"
        print(f"  ✓ songs/data.js — {n} 首歌曲")

    # 演唱会
    if "lives" in sheets:
        n, mc = generate_live(wb)
        extra = f" ({mc} MC)" if mc else ""
        results["演唱会"] = f"{n} 场{extra}"
        print(f"  ✓ live/data.js — {n} 场演唱会" + (f"，{mc} 个 MC 文件" if mc else ""))

    # 时间轴
    if "timeline" in sheets:
        n = generate_timeline(wb)
        results["时间轴"] = f"{n} 条事件"
        print(f"  ✓ timeline/data.js — {n} 条事件")

    # 画廊
    if "gallery_images" in sheets:
        n = generate_gallery(wb)
        results["画廊"] = f"{n} 张图片"
        print(f"  ✓ gallery/data.js — {n} 张图片")

    # 访谈
    if "interview" in sheets:
        n = generate_interview(wb)
        results["访谈"] = f"{n} 篇"
        print(f"  ✓ interview/data.js — {n} 篇访谈")

    # 唱片目录（发行物、版本、内容和特典内容表）
    if "discography_releases" in sheets:
        n = generate_discography(wb)
        results["唱片目录"] = f"{n} 张发行作品"
        print(f"  ✓ discography/data.js — {n} 张发行作品")

    if "programs" in sheets:
        n = generate_programs(wb)
        results["节目档案"] = f"{n} 期节目"
        print(f"  ✓ programs/data.js — {n} 期节目")

    # 全局搜索索引始终在各栏目数据之后生成，确保 hash 与页面详情一致。
    search_count, body_count = generate_search_indexes(wb)
    results["全局搜索"] = f"{search_count} 条 ({body_count} 条正文)"
    print(f"  ✓ search-index.js — {search_count} 条轻量索引")
    print(f"  ✓ search-bodies.js — {body_count} 条正文索引")

    wb.close()

    print("\n--- 注入版本号 ---")
    v = inject_version()
    print(f"  版本号: {v}")

    print("\n=== 全部完成 ===")
    for k, v in results.items():
        print(f"  {k}: {v}")


if __name__ == "__main__":
    main()
