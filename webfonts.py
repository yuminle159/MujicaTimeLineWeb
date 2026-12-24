"""从公开页面与生成后的站内文字制作中文和日文的 Regular 网页字库。"""
from __future__ import annotations

import hashlib
import io
import os
from pathlib import Path
import re
import tempfile


FAMILIES = {
    "Ser": "NotoSerifSC-VF.ttf", "Zh": "NotoSansSC-VF.ttf",
    "JaSer": "NotoSerifJP-VF.ttf", "JaSans": "NotoSansJP-VF.ttf",
}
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


def update_webfonts(root: Path, log=print) -> str:
    root = Path(root)
    theme = root / "theme"
    sheet = theme / "fonts.css"
    css = sheet.read_text(encoding="utf-8")
    chars = site_characters(root)
    # 站点数据时间戳不参与字库版本。字符不变时不需要源字体，也不重新压缩。
    version = hashlib.sha256(("regular-v1:" + "".join(sorted(chars))).encode()).hexdigest()[:16]
    count = sum(bool(HAN.fullmatch(c)) for c in chars)
    files = {key: theme / f"{key}.woff2" for key in FAMILIES}
    pending = [key for key, path in files.items()
               if not _valid_woff2(path) or f"{path.name}?v={version}" not in css]
    if not pending:
        log(f"  中日文字库：全站 {count} 个汉字，用字未变化")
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
    log(f"  中日文字库已更新：{len(files)} 份 WOFF2 共 {sum(p.stat().st_size for p in files.values()) / 1e6:.2f} MB")
    return hashlib.sha256(outputs[sheet]).hexdigest()[:16]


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
