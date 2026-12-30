---
name: update-song-history
description: 根据唯鸡百科 data.xlsx 的 lives、setlist 和 songs 核对并补全 song_live_history，核对 AcFun 合集歌曲分 P 与演出场次。用于歌曲演出履历、漏场或视频链接修正。
---

# 核对歌曲演出履历

读取当前工作区的 _data/data.xlsx。以表头识别字段，用 songs 的 song_name 与 song_name_jp 将 setlist.track_title 对应到歌曲。匹配时可规范化全半角、空格和标点，保留 Symbol 系列的编号及元素区别，遇到别名冲突或未匹配的编号曲目时逐项判断。排除 MC、Intro 等环节，列明曲库外的演奏曲目。

用 setlist.live_name 关联 lives，按歌曲、完整场次和实际演唱次数比对 song_live_history。核实 DAY、城市、日期及场馆，同场重复演唱按曲序区分（例如 KiLLKiSS 免费 Live 的 M1、M13）。新记录沿用 songs.song_name 与 lives 的名称、日期、场馆；保留已有行上有意义的曲序后缀。

读取 [AcFun 合集](https://www.acfun.cn/a/aa6145361) 全部分页。页面内的资源含 resourceId 和 videoList；分页可用站点的 arubamu/content/list 接口并核对 totalSize。歌曲可能拆成多稿，分别读取各稿 window.videoInfo.videoList 的标题、顺序和 fileName。按歌曲、场名、日期、城市与 DAY 对照，不按上传顺序推断演出。首 P 使用视频地址，后续追加下划线和从 1 开始的分 P 序号。已有 _1 等价于首 P。检查已有链接是否越界，核对 no 的记录是否已有分 P；标题日期冲突时结合演出名、文件名与其他证据，无法唯一定位则列为待核。video_url 优先使用已核实为同一首歌、同一场次的 AcFun 单曲切片，直接链接对应分 P。暂缺 AcFun 切片时，可使用已核实的其他来源单曲切片；若整场只有这一首歌，也可使用整场录像，例如「ベストアーティスト 2026」的 KiLLKiSS。后续复核发现对应的 AcFun 切片时，将原地址更新为该切片。

补上每个缺少的演唱记录，分别核对 has_video 与 video_url。已知存在单曲影像，或整场录像、播出版覆盖该曲时写 yes。切片待制作或地址缺失时允许 yes 加空地址；确认无该曲影像时写 no。部分播出需逐曲核实覆盖范围。清除失效地址时同时清除 Excel 超链接对象。3rd LIVE「Veritas」实际为 2024-10-13，分 P 标题的 20241003 为误记。SUMMER SONIC 2026 大阪场无录像，现有 KiLLKiSS、Alter Ego 切片属东京场。7th DAY2 和 Exitus FINAL DAY2 有整场录像，待切歌曲标 yes，地址留空。保存前检查工作簿是否已被其他进程修改，保留其他表及既有编辑。重新打开，复算逐场逐曲的次数差、日期场馆差以及视频状态与地址的一致性。汇报新增、更正、未能验证的项目及依据。

## 时间线相关档案

本次涉及时间线或歌曲、唱片、演出、节目、访谈档案写入时，保存前按 `_data/_docs/数据更新规则详解.md` 的「时间线的『相关档案』」规则回查两条时间线。核对期号、场次、刊名与目录，保留原媒体。确有对应档案时检查自动匹配，必要时补齐同事件的 `internal` 行（G 列类型，J 列主键，按类型列全）。改名同步引用，生成后核对入口和访谈翻译状态。仅从时间线单向跳转，不关联画廊。没有可靠对应项时留空。遵守用户指定范围，纯正文编辑、只读或明确不加链接的任务不扩展写入。
