"""从公开页面与生成后的站内文字制作中文和日文的 Regular 网页字库。"""
from __future__ import annotations

import hashlib
import io
import json
import os
from pathlib import Path
import re
import tempfile
import unicodedata


FAMILIES = {
    "Ser": "NotoSerifSC-VF.ttf", "Zh": "NotoSansSC-VF.ttf",
    "JaSer": "NotoSerifJP-VF.ttf", "JaSans": "NotoSansJP-VF.ttf",
}
RECIPE = "regular-v1"
HAN = re.compile(r"[\u3400-\u9fff\uf900-\ufaff\U00020000-\U000323af]")
TEXT = re.compile(r"[\u2000-\u203f\u3000-\u30ff\uff01-\uffef]")
# 保留设计稿中已使用的西文、排版符号和音乐记号。
BASE = set(map(chr, range(32, 127))) | set("©°·×úαβ—‘’“”…ⅠⅡⅢⅣⅤⅥ−∞≡○◎♭♮♯　、。々《》「」『』【】〜！＆（）＋，／：？")


def site_characters(root: Path) -> set[str]:
    from build_site import PAGE_FILES, ROOT_FILES

    paths = [root / name for name in ROOT_FILES]
    for folder, entries in PAGE_FILES.items():
        paths.extend(root / folder / entry for entry in entries)
    for folder in ("js", "css", "theme", "interview/articles"):
        paths.extend((root / folder).glob("*"))
    chars = BASE.copy()
    for path in paths:
        if path.suffix not in (".html", ".js", ".css") or not path.is_file():
            continue
        text = path.read_text(encoding="utf-8")
        # live-drawer 中的正则范围终点不是页面文字。
        if path.name == "live-drawer.js":
            text = text.replace("[ぁ-鿿]", "")
        chars.update(HAN.findall(text))
        chars.update(TEXT.findall(text))
    return chars


def _subset(source: Path, chars: set[str]) -> bytes:
    from fontTools import subset
    from fontTools.ttLib import TTFont
    from fontTools.varLib.instancer import instantiateVariableFont

    with TTFont(source, recalcTimestamp=False) as font:
        # 共享用字表含中文专用字。JP 只收录原字体支持的字，其余由 SC 兜底。
        if source.name.endswith("JP-VF.ttf"):
            chars = chars.intersection(map(chr, font.getBestCmap()))
        options = subset.Options()
        options.hinting = False
        options.name_IDs += [13, 14, 16, 17]
        cutter = subset.Subsetter(options=options)
        cutter.populate(unicodes=map(ord, chars))
        cutter.subset(font)
        instantiateVariableFont(font, {"wght": 400}, inplace=True, updateFontNames=True)
        font.flavor = "woff2"
        data = io.BytesIO()
        font.save(data)
    with TTFont(data) as check:
        cmap = check.getBestCmap()
        missing = sorted(c for c in chars if HAN.fullmatch(c) and ord(c) not in cmap)
        if missing:
            raise ValueError(f"{source.name} 缺少以下汉字：{''.join(missing[:30])}")
        if "fvar" in check or check["OS/2"].usWeightClass != 400:
            raise ValueError(f"{source.name} 字重生成异常")
    return data.getvalue()


def _source(name: str) -> Path:
    folders = [Path(os.environ.get("WINDIR", "C:/Windows")) / "Fonts"]
    if os.getenv("LOCALAPPDATA"):
        folders.append(Path(os.environ["LOCALAPPDATA"]) / "Microsoft/Windows/Fonts")
    for folder in folders:
        if (folder / name).is_file():
            return folder / name
    raise FileNotFoundError(f"缺少源字体 {name}，请安装相应的 Noto Serif / Sans 可变字体。")


def _valid_woff2(path: Path) -> bool:
    if not path.is_file():
        return False
    with path.open("rb") as font:
        header = font.read(12)
    return header[:4] == b"wOF2" and int.from_bytes(header[8:12], "big") == path.stat().st_size


def _font_state(files: dict[str, Path], css: str, cache: Path) -> tuple[set[str], dict]:
    """缓存丢失时从现有字体恢复覆盖范围，兼容旧版生成的 WOFF2。"""
    versions = {m[1] for path in files.values()
                if (m := re.search(rf'url\({re.escape(path.name)}\?v=([a-f0-9]+)\)', css))}
    try:
        state = json.loads(cache.read_text(encoding="utf-8"))
        if (versions == {state["version"]} and isinstance(state["chars"], str)
                and isinstance(state["sources"], dict) and isinstance(state["recipe"], str)):
            return set(state["chars"]), state
    except (OSError, ValueError, KeyError, TypeError):
        pass

    from fontTools.ttLib import TTFont
    covered = set()
    for path in files.values():
        if _valid_woff2(path):
            with TTFont(path) as font:
                covered.update(map(chr, font.getBestCmap()))
    return covered, {}


def update_webfonts(root: Path, log=print, *, cache_root: Path | None = None) -> str:
    root = Path(root)
    theme = root / "theme"
    sheet = theme / "fonts.css"
    css = sheet.read_text(encoding="utf-8")
    chars = site_characters(root)
    count = sum(bool(HAN.fullmatch(c)) for c in chars)
    files = {key: theme / f"{key}.woff2" for key in FAMILIES}
    # 仅在本机记录上次的输入，包含源字体本身没有字形的空格、连接符等。
    cache = (cache_root or root) / "_build" / "webfonts.json"
    covered, previous = _font_state(files, css, cache)
    sources = dict(previous.get("sources", {}))
    for name in FAMILIES.values():
        try:
            sources[name] = hashlib.sha256(_source(name).read_bytes()).hexdigest()
        except FileNotFoundError:
            continue  # 只复用已有字体的电脑无需安装源字体。
    # 用新旧用字的并集生成版本号。删字保持不变，等量换字也能发现。
    chars.update(covered)
    text = "".join(sorted(chars))
    state = dict(recipe=RECIPE, sources=sources, chars=text)
    version = hashlib.sha256(json.dumps(state, sort_keys=True).encode()).hexdigest()[:16]
    if previous and all(previous[k] == value for k, value in state.items()):
        version = previous["version"]
    elif not previous and RECIPE == "regular-v1":
        # 旧字库没有记录不可见的间距与格式字符。实际字形齐全就沿用原 URL。
        if all(c.isspace() or unicodedata.category(c) == "Cf" for c in chars - covered):
            match = re.search(r'url\(Ser\.woff2\?v=([a-f0-9]+)\)', css)
            if match:
                version = match[1]
    state["version"] = version
    pending = [key for key, path in files.items()
               if not _valid_woff2(path) or f"url({path.name}?v={version})" not in css]
    if not pending:
        if not previous and cache_root is None:
            _save_state(cache, state)
        log(f"  中日文字库：全站 {count} 个汉字，已有字库覆盖，直接复用")
        return hashlib.sha256(sheet.read_bytes()).hexdigest()[:16]

    log(f"  正在生成中日文宋体和黑体，全站 {count} 个汉字…")
    rules = [line for line in css.splitlines() if not any(f"font-family:{family};" in line for family in FAMILIES)]
    # 所有字体均生成并通过检查后再替换，最后更新引用。
    outputs = {}
    for family, target in files.items():
        if family in pending:
            outputs[target] = _subset(_source(FAMILIES[family]), chars)
        rules.append(f'@font-face{{font-family:{family};src:url({target.name}?v={version}) format("woff2");font-display:swap}}')
    outputs[sheet] = ("\n".join(rules) + "\n").encode()
    # Windows 上直接在 theme 下创建文件，使其继承站点权限而非私有临时目录的权限。
    staged = {}
    try:
        for path, data in outputs.items():
            with tempfile.NamedTemporaryFile(dir=theme, delete=False) as tmp:
                staged[path] = Path(tmp.name)
                tmp.write(data)
        for path, temp in staged.items():
            temp.replace(path)
    finally:
        for temp in staged.values():
            temp.unlink(missing_ok=True)
    if cache_root is None:
        _save_state(cache, state)
    log(f"  中日文字库已更新：{len(files)} 份 WOFF2 共 {sum(p.stat().st_size for p in files.values()) / 1e6:.2f} MB")
    return hashlib.sha256(outputs[sheet]).hexdigest()[:16]


def _save_state(path: Path, state: dict) -> None:
    try:
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(json.dumps(state, ensure_ascii=False), encoding="utf-8")
    except OSError:
        pass  # 本机缓存不可写时，下一次从 WOFF2 恢复。


def version_font_links(root: Path, version: str) -> None:
    from build_site import PAGE_FILES

    for folder in ("", *PAGE_FILES):
        path = root / folder / "index.html"
        if path.is_file():
            old = path.read_bytes()
            new = re.sub(rb'theme/fonts\.css(?:\?v=[\w.-]+)?(?=")', b'theme/fonts.css?v=' + version.encode(), old)
            if old != new:
                path.write_bytes(new)


if __name__ == "__main__":
    root = Path(__file__).resolve().parent
    version_font_links(root, update_webfonts(root))
