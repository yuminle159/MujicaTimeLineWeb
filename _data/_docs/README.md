# Ave Mujica · 唯鸡百科 (wijipedia) — 维护指南

黑色背景 + 红色主题的乐队资料站，包含三个页面：
- **导航页** — 入口导航
- **时间线** — 双轨时间轴，展示 Band / Nonrico 事件
- **曲目** — 歌曲百科，含歌词、制作人讲解、Live 履历
- **演唱会** — 演唱会存档，含曲目列表、幕后照片

---

## 目录

- [通用工作流程](#通用工作流程)
- [时间线 (Timeline)](#时间线-timeline)
  - [文件结构](#文件结构)
  - [XLSX 列说明](#xlsx-列说明)
  - [票根类别](#票根类别)
  - [媒体类型详解](#媒体类型详解)
  - [重要规则](#重要规则)
- [曲目 (Songs)](#曲目-songs)
  - [XLSX 列说明](#songs-xlsx-列说明)
  - [显示效果](#songs-显示效果)
- [演唱会 (Live)](#演唱会-live)
  - [XLSX 列说明](#live-xlsx-列说明)
  - [显示效果](#live-显示效果)
- [修改样式](#修改样式)
- [部署](#部署)
- [常见问题](#常见问题)

---

## 通用工作流程

所有页面的数据更新都遵循相同的流程：

```
编辑对应页面的 data.xlsx（Excel） → 双击「一键更新数据.bat」 → 刷新网页（Ctrl+F5）
```

每个子页面有独立的 `data.xlsx` 和 `generate_data.py`，互不干扰。

### 节目档案单表（programs）

节目数据统一放在 `_data/data.xlsx` 的 `programs` 工作表，不接入 Upcoming。

- 左侧 A:L：一期节目一行。平时主要填写 `program`（节目系列）、`episode`（期数）、`date`（播出日期）、`performers`（出演者）和 `clips`（切片）。
- `performers` 用半角 `|` 分隔姓名，例如 `佐佐木李子|高尾奏音`。同一期重复出现的姓名只视为一个出演者。
- `clips` 用半角 `|` 分隔链接，例如 `https://www.bilibili.com/video/BVxxx|https://www.bilibili.com/video/BVyyy`；需要标题时可写 `切片标题=>https://...|另一个标题=>https://...`。
- `time` 和 `timezone` 可选；知道具体开播时间时同时填入，例如 `21:00`、`+09:00`。原表只有日期，导入时不会把午夜当作开播时间。
- `title` 用于特别节目或本期主题。`episode` 可以留空，特别节目标题不再挤进期数列。
- `video_url` 是完整节目链接，`cover` 是本地封面路径；封面脚本自动补全空白字段，也允许手动填写。
- A 列 `program_id` 默认隐藏，由脚本生成稳定标识；请勿随意修改。排序和筛选只针对 A:L，不能把右侧字典当作同一条节目数据。
- N:Q 是同一工作表内的独立出演者字典：`cast_name`、`band`、`band_color`、`aliases`。字典行与左侧节目行无关联；新出演者只需登记一次。色值如 `#881144`，无需给单元格涂色。别名用 `|` 分隔，用于将不同姓名写法归为同一人；加入别名时应合并重复的标准名条目。多乐队及其色值按相同顺序用 `|` 分隔。
- 原表未登记乐队的嘉宾保留姓名，乐队字段留空，等待核对。所有字段说明也已写入表头批注。

在项目目录运行 `python sync_programs.py`，会读取指定的 YouTube 播放列表，按节目期数和年份匹配，下载封面并转换为 WebP，保存为 `images/programs/节目ID-视频ID.webp`，然后填入链接和封面路径。仅抓取公开列表信息和封面，不下载视频。依赖 `openpyxl`、`Pillow`、`requests`。

- 已有手动值不会被覆盖；再次运行只补充空白项。播放列表不会自动增加或删除节目记录。
- 无法唯一匹配的节目留空，并在 `_reports/programs-sync.json` 中列出。可手动填 `video_url` 后再运行，脚本将按指定视频抓取封面。
- `python sync_programs.py --offline` 使用已保存的列表缓存与本地封面，不访问网络。若需要重新下载某张封面，应先清空该行 `cover` 并删除对应本地图片，再联网运行。
- 每次修改工作簿前自动备份至 `_backups/programs-时间戳/`。运行时若检测到工作簿被其他程序修改，会停止覆盖。
- 首次导入命令：`python sync_programs.py --import-source "原始文件.xlsx" --import-only`。重复导入仅追加未收录期目，保留已编辑的节目、切片和封面。

### 首页 Something New

首页精选内容由 `_data/data.xlsx` 中的 `something_new` 工作表维护。每行只填写四列：

| content_type | content_ref | update_date | show |
| --- | --- | --- | --- |
| song | 对应 `songs.song_name` | 2026/9/12 | yes |
| live | 对应 `lives.live_name` | 2026/9/12 | yes |
| interview | 对应 `interview.title` | 2026/9/12 | yes |
| discography | 对应 `discography_releases.release_id` | 2026/9/12 | yes |

- `content_type` 只能填写 `song`、`live`、`interview` 或 `discography`。
- `content_ref` 必须与对应来源表中的可读名称完全一致；此功能不使用 `hash_id`。
- `update_date` 决定首页排序，也决定已经看过的内容在改日期后是否重新标记为 NEW。
- 只有 `show=yes` 的行会展示；标题、封面、副信息和目标组件链接均由生成器自动补齐。
- Song 使用 `cover`，Interview 使用 `poster`，Live 优先使用 `kv`、缺失时使用 `poster`，Discography 使用发行物的 `cover`。
- 如果名称不存在或重复，生成器会报告具体行号并跳过该条，避免打开错误内容。

---

## 时间线 (Timeline)

### 文件结构

```
web/
├── index.html              # 导航页
├── nav-style.css           # 导航页样式
├── README.md               # 本文件
│
├── timeline/
│   ├── index.html          # 时间线页面
│   ├── style.css           # 时间线样式
│   ├── data.js             # 数据文件（由 generate_data.py 生成，勿手动改）
│   ├── data.xlsx           # 数据源（Excel 编辑）
│   ├── generate_data.py    # 转换脚本：data.xlsx → data.js
│   ├── 一键更新数据.bat      # 一键运行脚本
│   ├── icons/              # 标签图标文件夹
│   └── images/             # 图片文件夹
│
├── songs/
│   ├── index.html          # 曲目页面
│   ├── style.css           # 曲目样式
│   ├── data.js             # 数据文件（由 generate_data.py 生成）
│   ├── data.xlsx           # 数据源（Excel 编辑）
│   ├── generate_data.py    # 转换脚本
│   └── 一键更新数据.bat      # 一键运行脚本
│
├── live/
│   ├── index.html          # 演唱会页面
│   ├── style.css           # 演唱会样式
│   ├── data.js             # 数据文件（由 generate_data.py 生成）
│   ├── data.xlsx           # 数据源（Excel 编辑，3 个 Sheet）
│   ├── generate_data.py    # 转换脚本
│   └── 一键更新数据.bat      # 一键运行脚本
│
└── images/                 # 共享图片文件夹
```

**工作流程：**

```
编辑 data.xlsx（Excel） → 双击「一键更新数据.bat」 → 刷新网页
```

---

### 快速上手：添加事件

#### 第一步：用 Excel 打开 `data.xlsx`

双击 `data.xlsx`，Excel 会打开。看到以下列（**tag、category、media_type 列有下拉选择，tag 列根据 category 联动筛选**）：

| date     | title               | category     | description | tag  | media_type | media_src      | media_caption | media_url           | media_title | group |
| -------- | ------------------- | ------------ | ----------- | ---- | ---------- | -------------- | ------------- | ------------------- | ----------- |
| 2023/6/4 | Ave Mujica 0th LIVE | organization | 「初次登台」      | oml  | image      | images/0th.png | 0th Live 主视图  |                     |             |
| 2023/6/4 | Ave Mujica 0th LIVE | organization | 「初次登台」      | oml  | link       |                |               | https://example.com | 在线观看        |

#### 第二步：填写你的事件

每一行 = 一个事件的一条媒体。**同一个事件有多个媒体时，重复填写前 5 列，只在媒体列填不同内容。**

#### 示例：添加一个带 3 张图片的事件（自动轮播）

在 Excel 中填 3 行：

| date      | title | category     | description | tag   | media_type | media_src     | media_caption |
| --------- | ----- | ------------ | ----------- | ----- | ---------- | ------------- | ------------- |
| 2024/1/15 | 新专辑发布 | organization | 首张专辑        | album | image      | images/p1.jpg | 封面            |
| 2024/1/15 | 新专辑发布 | organization | 首张专辑        | album | image      | images/p2.jpg | 内页            |
| 2024/1/15 | 新专辑发布 | organization | 首张专辑        | album | image      | images/p3.jpg | 封底            |

> 多图/多视频自动切换为轮播模式，详见[媒体类型详解](#媒体类型详解)。

#### 示例：只有描述、没有媒体的事件

`media_type` 列留空即可，tag 留空则显示“其他事件”票根。

#### 第三步：运行脚本

**方式一（推荐）：** 双击 `一键更新数据.bat`，自动完成转换。

**方式二：** 在 `web` 文件夹下打开终端（PowerShell），运行：

```powershell
python generate_data.py
```

看到 `Done! X events written to data.js` 即成功。

#### 第四步：刷新网页

打开 `index.html`（或已部署的网址），Ctrl+F5 强制刷新即可看到新事件。

---

## XLSX 列说明

| 列名              | 必填    | 说明                                                   | 示例                    |
| --------------- | ----- | ---------------------------------------------------- | --------------------- |
| `date`          | 是     | 日期，格式 `YYYY/M/D`（如 `2023/6/4`）                       | `2023/6/4`            |
| `title`         | 是     | 事件标题（显示在气泡上）                                         | `Ave Mujica 0th LIVE` |
| `category`      | 是     | `organization`（左侧/Band）或 `personal`（右侧/Nonrico），下拉选择 | `organization`        |
| `description`   | 是     | 事件描述（展开后显示，支持多行换行）                                   | `「初次登台」`              |
| `tag`           | 否     | 事件类别，决定票根文字、图标和颜色；可从下拉列表选择，留空显示为“其他事件”             | `game`                |
| `media_type`    | 否     | 媒体类型：`image` / `video` / `link`（留空 = 无媒体），下拉选择       | `image`               |
| `media_src`     | 媒体时   | 图片路径（相对路径）或视频 Bilibili 嵌入 URL                        | `images/photo.jpg`    |
| `media_caption` | 否     | 图片/视频的说明文字（显示在下方）                                    | `现场照片`                |
| `media_url`     | link时 | 外部链接地址                                               | `https://example.com` |
| `media_title`   | link时 | 链接显示文字                                               | `详细报道`                |
| `group`         | 否     | 跨日事件分组（见下方说明），留空 = 独立事件                            | `MyGO 7th`            |

### 支持的 tag 值

| tag 值 | 票根名称 | 常用轨道 | 票根色系 |
| --- | --- | --- | --- |
| `oml` | 单独Live | 组织相关 | 紫色 |
| `bandori_fes` | 邦邦拼盘 | 组织相关 | 紫色 |
| `fes` | 出演音乐节 | 组织相关 | 紫色 |
| `single` | 单曲发布 | 组织相关 | 红色 |
| `album` | 实体唱片 | 组织相关 | 红色 |
| `anime` | 动画相关 | 组织相关 | 绿色 |
| `game` | 游戏相关 | 组织相关 | 绿色 |
| `book` | 出版物 | 组织相关 | 绿色 |
| `program` | 节目出演 | 组织相关 | 深蓝色 |
| `offline` | 线下活动 | 组织相关 | 深蓝色 |
| `private` | 私人行程 | 个人相关 | 金色 |
| `business_mjc` | 工作行程 | 个人相关 | 蓝色 |
| `business_others` | 工作行程 | 个人相关 | 蓝色 |
| （留空） | 其他事件 | 任一轨道 | 中性色 |

`business_mjc` 与 `business_others` 仅在数据和 JS 内部区分，时间线统一显示“工作行程”，共用一个筛选按钮。Upcoming 仅收录 `category=personal` 且 `tag=business_mjc` 的工作行程，统一归入“线上/线下活动”（`activity`），不收录 `business_others`。原有 `business` 数据已迁移为 `business_mjc`。

如需新增 tag 类型，请同时：

1. 在 `generate_all.py` 的 `TIMELINE_TAGS` 中添加 tag，并更新 Excel 的 tag 下拉选项。
2. 在 `timeline/page.js` 的 `TICKET_TYPES` 中添加票根名称、英文标识、线条图标和色系。
3. 运行数据生成工具，重新生成 `timeline/data.js`；已有事件不会自动改分类，需要在 Excel 的 `tag` 列填写新值。

### 媒体类型详解

**image（图片）**：放在 `images/` 文件夹，用相对路径引用

> **多图轮播**：同一事件 ≥ 2 张图片时，详情框内自动显示为轮播模式（左右箭头切换 + 计数器 "1 / N"），单图仍为普通显示。

**video（视频）**：支持 Bilibili 嵌入。从 Bilibili 分享按钮获取嵌入代码，提取 `src` 中的 URL：

```
https://player.bilibili.com/player.html?bvid=BVxxxxxx
```

> **多视频轮播**：同一事件 ≥ 2 个视频时，同样自动切换为轮播模式。切换到某个视频时自动从头播放，非活跃视频不加载（节省带宽）。

**link（外部链接）**：填写 `media_url` 和 `media_title`，展开详情后显示为可点击链接。

### 重要规则

1. **同一事件的多个媒体**：重复 `date/title/category/description/tag`，在不同行填不同媒体，脚本会自动合并
2. **多图/多视频自动轮播**：≥ 2 张同类型媒体时自动切换轮播模式，无需手动配置
3. **日期格式**：统一使用 `YYYY/M/D`（如 `2023/6/4`），脚本会自动规范化 Excel 日期格式
4. **事件顺序**：按 `date` 从早到晚排列，页面从顶部到底部显示
5. **换行支持**：description 和 media_caption 支持多行文字（Excel 中 Alt+Enter 换行）

### 跨日事件分组（group 列）

当同一场活动跨越多天（如演唱会 D1 + D2），不希望拆成两个气泡时，使用 `group` 列合并：

| date     | title         | group  | media_type | media_src  |
| -------- | ------------- | ------ | ---------- | ---------- |
| 2024/7/13 | MyGO 7th LIVE | MyGO 7th | image      | D1图1.jpg  |
| 2024/7/13 | MyGO 7th LIVE | MyGO 7th | image      | D1图2.jpg  |
| 2024/7/14 | MyGO 7th LIVE | MyGO 7th | image      | D2图1.jpg  |

效果：
- 合并为**一个气泡**，日期显示为 `2024/7/13 ~ 2024/7/14`
- 所有媒体合并到一个数组，≥ 2 张图时自动轮播
- 不填 group 的行仍然独立显示，完全兼容

---

## 票根类别

时间轴卡片由 `timeline/page.js` 的 `TICKET_TYPES` 根据 `tag` 显示中文名称、英文标识和线条图标；配色在 `timeline/style.css` 中定义。`anime`、`game`、`book` 使用相同绿色；`program` 与 `offline` 使用相同深蓝色。筛选器使用同一套中文名称。

---

## 曲目 (Songs)

歌曲百科页面，按专辑分组展示，支持搜索、排序。点击歌曲打开详情弹窗，显示歌词、制作人讲解、Live 演唱履历。

### Songs XLSX 列说明

`data.xlsx` 包含 3 个 Sheet：

#### Sheet 1 — "songs"（歌曲信息）

| 列名 | 必填 | 说明 | 示例 |
|------|------|------|------|
| `song_name` | 是 | 歌曲名（中文） | `Ave Mujica` |
| `song_name_jp` | 否 | 歌曲名（日文） | `Ave Mujica` |
| `album` | 是 | 所属专辑 | `Alea jacta est` |
| `album_year` | 是 | 专辑年份 | `2023` |
| `release_date` | 是 | 发行日期 `YYYY/M/D` | `2023/9/13` |
| `cover` | 否 | 封面图片路径 | `images/cover.jpg` |
| `type` | 是 | 原创 / 翻唱 | `原创` |
| `lyricist` | 否 | 作词 | `Diggy-MO'` |
| `composer` | 否 | 作曲 | `長谷川大介` |
| `arranger` | 否 | 编曲 | `長谷川大介` |
| `first_stage` | 否 | 首次登台 | `2023/6/4 0th LIVE` |
| `mv_url` | 否 | MV 链接 | `https://...` |
| `appearances` | 否 | 收录履历（逗号分隔） | `1st Single, ELEMENTS` |


### 独立歌词表 `_data/lyrics.xlsx`

每首歌一页。B1 填写与 songs.song_name 完全一致的歌名，工作表标签可以缩写。新歌复制一个空歌页，修改标签和 B1。第二行保留表头。

从第三行开始，B 列日文，C 列中文，同一行左右对照。A 列序号供阅读，D 列备注不公开。按实际行顺序生成，分段空几行就保留几行，插入或删除请操作整行。Alt+Enter 只在同一句内换行，不要手写反斜杠 n。末尾无内容的行默认忽略。若需保留尾换行，在最后空行 A 列填「日文尾空行」「中文尾空行」或「双语尾空行」。Sophie 的日文末尾已有此标记。

词频规则在最后的 lyrics_atlas_rules 页。两个工作簿保存后照常完整更新。

#### Sheet 2 — "comments"（制作人讲解）

| 列名 | 必填 | 说明 |
|------|------|------|
| `song_name` | 是 | 歌曲名（与 Sheet1 对应） |
| `comment_text` | 是 | 讲解内容 |
| `comment_source` | 否 | 出处链接 |

#### Sheet 3 — "live_history"（Live 演唱履历）

| 列名 | 必填 | 说明 |
|------|------|------|
| `song_name` | 是 | 歌曲名（与 Sheet1 对应） |
| `live_date` | 是 | Live 日期 |
| `live_venue` | 否 | 场地 |
| `live_name` | 否 | Live 名称 |
| `has_video` | 否 | 有无影像：`yes` / `no` |
| `video_url` | 否 | 影像链接（has_video=yes 时） |

### Songs 显示效果

- 页面顶部显示歌曲总数和专辑列表
- 按专辑分组，每组显示专辑名、年份和分隔线
- 点击排序按钮切换「时间正序/倒序」排列
- 搜索框支持搜索歌名和歌词
- 点击封面 / 歌曲名打开详情弹窗：
  - 左侧：封面图 + 歌曲信息 + 制作人讲解（多条）
  - 右侧：日文歌词 + 中文歌词（可滚动，可选折叠）
  - 底部：Live 演唱履历时间线 + 影像链接

---

## 演唱会 (Live)

演唱会存档页面，画廊卡片展示所有演唱会。点击卡片进入详情抽屉，查看曲目列表、幕后照片、KV 主视觉。

### Live XLSX 列说明

`data.xlsx` 包含 3 个 Sheet：

#### Sheet 1 — "lives"（演唱会信息）

| 列名 | 必填 | 说明 | 示例 |
|------|------|------|------|
| `live_name` | 是 | 演唱会名称 | `Ave Mujica 0st LIVE「Primo die in scaena」` |
| `live_date` | 是 | 日期 `YYYY/M/D` | `2023/6/4` |
| `live_venue` | 是 | 场地 | `中野サンプラザ` |
| `poster` | 否 | 海报图片路径（用于画廊卡片缩略图） | `../images/0th.png` |
| `kv` | 否 | KV 主视觉图片路径（用于详情页，点击放大） | `../images/1st_live_kv.jpg` |
| `video_url` | 否 | 影像链接（留空则显示灰色 UNRECORDED） | `https://www.bilibili.com/video/...` |
| `description` | 否 | 简介（显示在按钮右侧）；仅供展示，不参与 Setlist 或 Live 统计筛选 | `「初次登台」` |

> **KV 与 Poster 的区别**：`poster` 用于画廊卡片缩略图，`kv` 用于详情页左上角主视觉图。两者可设为不同图片。点击 KV 可放大查看全图。

#### Sheet 2 — "setlist"（曲目列表）

| 列名 | 必填 | 说明 |
|------|------|------|
| `live_name` | 是 | 演唱会名称（与 Sheet1 对应） |
| `track_num` | 否 | 曲目序号（如 `01`, `M0`, `SE` 等，留空显示占位符） |
| `track_title` | 是 | 歌曲名 |
| `highlight_label` | 否 | 高亮标签（如 `Live Highlight`） |
| `highlight_text` | 否 | 高亮说明 |
| `mc_file` | 否 | MC Markdown 文件路径（相对于 `_data`） |
| `manual_link` | 否 | 手动链接，优先于自动匹配；留空时由生成器自动查找 |

生成器会将 `track_title` 按 `songs.song_name_jp` 转换为 `song_name`（也支持直接填写 `song_name`），再按演出名和曲名匹配 `song_live_history.live_name`、`song_live_history.song_name`，使用对应的 `video_url`。重复记录使用第一条；找不到或链接为空时不显示链接。原 setlist 的 `songname`、`link` 公式列无需保留，自动匹配结果直接写入 `live/data.js`，不会写回 Excel。编辑后保存并关闭 Excel，再运行新版 `wijipedia_数据更新工具.exe` 的「更新所有 data」。

> **序号填写注意**：`track_num` 支持自定义（如 `01`, `M0`, `SE`, `-` 等），也可以留空（显示两个空格占位符，保持与歌名对齐）。

#### Sheet 3 — "backstage"（幕后照片）

| 列名 | 必填 | 说明 |
|------|------|------|
| `live_name` | 是 | 演唱会名称（与 Sheet1 对应） |
| `photo` | 是 | 照片路径 |
| `credit` | 否 | 来源署名（如 `@Official_Info`） |
| `credit_text` | 否 | 来源说明文字 |
| `source_url` | 否 | 来源链接 |
| `source_label` | 否 | 链接标签（如 `View on X`） |

### Live 显示效果

- 画廊卡片网格展示所有演唱会，显示海报、日期、名称、场地
- 点击卡片打开右侧抽屉详情：
  - **Hero 区**：KV 主视觉图（点击放大全图）+ 日期、标题、场地、影像按钮
  - **有影像**：红色 `WATCH ARCHIVE` 按钮，可点击跳转
  - **无影像**：灰色 `UNRECORDED` 标签，不可点击
  - **简介**：斜体灰色文字显示在按钮右侧
  - **Setlist**：左侧列，独立滚动，曲目序号自定义，支持高亮标记
  - **Backstage**：右侧列，独立滚动，照片网格，hover 显示来源信息，点击照片放大全图
- 点击 KV 或 Backstage 照片弹出全屏灯箱，× / 遮罩 / ESC 关闭

---

## 修改样式

所有样式在 `style.css` 中，分为以下区块：

### CSS 变量（最常用，第 4-9 行）

```css
:root {
  --detail-width: 340px;                              /* 未展开时详情框宽度 */
  --detail-expanded-width: clamp(400px, 50vw, 750px); /* 展开时详情框宽度（响应式） */
  --edge-gap: clamp(16px, 3vw, 28px);                 /* 刻度/连接线离边缘距离 */
  --bubble-max-width: clamp(360px, 36vw, 520px);      /* 气泡最大宽度 */
}
```

> 详情框高度由媒体内容自动决定，无需手动设置。

### 页面标题（style.css 第 28-40 行）

```css
.page-header h1 { font-size: 26px; color: #ff4d4d; }  /* 大标题 */
.page-header p  { font-size: 13px; color: #666; }      /* 副标题 */
```

### 刻度轴（style.css 第 84-100 行）

```css
.tick-line  { width: 12px; background: #ff4d4d; }  /* 刻度线 */
.tick-label { font-size: 10px; color: #ff4d4d; }   /* 刻度标签（月份） */
```

### 年份标签（style.css 第 102-116 行）

```css
.year-label { font-size: 16px; font-weight: 700; }
```

### 事件气泡（style.css 第 209-258 行）

```css
.b-date  { font-size: 11px; }                    /* 气泡日期 */
.b-title { font-size: 14px; font-weight: 700; }  /* 气泡标题 */

/* 左侧（组织）气泡：红色渐变 */
.event-group.org .bubble { background: linear-gradient(135deg, #b71c1c, #e53935); }
/* 右侧（个人）气泡：蓝黄渐变 */
.event-group.per .bubble { background: linear-gradient(135deg, #1565c0, #f9a825); }
```

### 票根图标与颜色

```css
.ticket-anime, .ticket-book { --ticket-ink: #acd9ba; --ticket-stub: #254034; }
```

`anime`、`game` 与 `book` 都使用绿色票根；图标和文字由 `timeline/page.js` 决定。
`program` 与 `offline` 共用 `ticket-offline` 色系，并使用不同的图标和文字。

### 详情框（style.css 第 273-322 行）

```css
.detail { width: var(--detail-width); }           /* 未展开宽度 */
.detail.open { max-height: 2000px; }              /* 展开最大高度 */
```

### 多图/多视频轮播（style.css 第 324-358 行）

```css
.carousel-arrow { /* 左右箭头按钮 */ }
.carousel-counter { /* "1 / N" 计数器 */ }
```

### 连接虚线（style.css 第 167-183 行）

```css
.connector { flex: 1; }   /* 虚线长度 */
.spacer    { flex: 3; }   /* 缩短虚线的占位器（调大 flex 值虚线更短） */
```

虚线长度 = `connector的flex / (connector的flex + spacer的flex)`。当前 `1/(1+3) = 25%`。

### 详情框内媒体（style.css 第 394-410 行）

```css
.detail img    { width: 100%; height: auto; }         /* 图片自适应宽度 */
.detail iframe { width: 100%; aspect-ratio: 16/9; }   /* 视频 16:9 */
.detail .mc    { font-size: 12px; color: #888; }      /* 媒体说明文字 */
```

### 响应式断点（style.css 第 465-528 行）

- `@media (max-width: 768px)` — 平板/小屏
- `@media (max-width: 480px)` — 手机

---

## 修改页面标题

在 `index.html` 第 12-14 行：

```html
<h1>Ave Mujica TimeLine</h1>
<p>Band & Nonrico</p>
```

改完保存即可，无需运行脚本。

---

## 调整时间轴间距

在 `data.js` 最后一行的 `timelineConfig` 中：

```javascript
pixelsPerDay: 4   // 每天占多少像素，数值越大事件间距越大
```

修改后刷新页面。

> 注意：`pixelsPerDay` 需要手动在 `data.js` 中修改（脚本不覆盖此值）。

### 调整事件间最小间距

在 `index.html` 第 176 行：

```javascript
const MIN_GAP = 10; // 事件之间的最小间距（px）
```

### 调整年份标签与月份刻度间距

在 `index.html` 第 60 行：

```javascript
const YEAR_LABEL_GAP = 60; // 年份标签与月份刻度的间距（px）
```

---

## Discography 榜单字段

`discography_releases` 使用以下四个榜单字段，生成后显示在详情页的 `SALES` 区域：

| Excel 字段 | 页面标签 | 含义 |
|---|---|---|
| `chart_first_day_rank` | `FIRST-DAY RANK` | 首日排名 |
| `chart_first_week_sales` | `FIRST-WEEK SALES` | 首周销量 |
| `chart_first_week_rank` | `FIRST-WEEK RANK` | 首周排名 |
| `chart_total_sales` | `TOTAL SALES` | 累计销量 |

`chart_source` 仍用于显示数据来源或发售状态备注，例如 `Coming Soon`。

`discography_editions.cover_gallery` 可填写同一版本的多张封面或 Case 图片，使用 `|` 分隔。第一张作为默认图，详情灯箱中通过左右箭头切换；留空时继续使用单张 `cover`。

### `discography_bonus_contents`（特典 CD）

特典 CD 不属于某一个版本，按发行物单独归档。每行代表一首收录曲；同一 `bonus_id` 的第一行图片会作为该特典的汇总盘面图展示在 Discography 详情最底部。

| 字段 | 含义 |
|---|---|
| `release_id` | 对应的发行物 ID |
| `bonus_id` | 特典 CD ID，用于区分多个特典 |
| `disc_name` | 盘面名称 |
| `track_no` | 曲目编号 |
| `song_name` | 收录曲名称 |
| `note` | 备注 |

## 部署

本项目是纯静态网站，可部署到任何静态托管服务：

### 方式一：GitHub Pages（免费）

1. 在 GitHub 创建仓库，上传 `web/` 文件夹内容
2. Settings → Pages → Source 选择 `main` 分支
3. 访问 `https://你的用户名.github.io/仓库名`

### 方式二：Vercel（免费）

1. 在 Vercel 导入 GitHub 仓库
2. 自动部署，获得 `https://xxx.vercel.app` 域名

### 方式三：自有域名 + 服务器

将 `web/` 文件夹内容上传到服务器的网站根目录即可。

---

## 常见问题

### Q：运行 `python generate_data.py` 报错？

确保已安装 Python 3 和 openpyxl：

```powershell
pip install openpyxl
```

### Q：图片不显示？

检查路径是否正确。图片放在 `images/` 文件夹，xlsx 中写 `images/文件名.jpg`（相对路径）。

### Q：视频不显示？

目前只支持 Bilibili 嵌入链接。格式为：

```
https://player.bilibili.com/player.html?bvid=BVxxxxxx
```

从 Bilibili 视频页 → 分享 → 嵌入代码 → 复制 `src` 中的 URL。

### Q：票根类别不正确？

1. 确认 Excel `timeline` 表的 `tag` 值在 `generate_all.py` 的 `TIMELINE_TAGS` 中。
2. 确认 `timeline/page.js` 的 `TICKET_TYPES` 中有对应的展示配置。
3. 重新生成 `timeline/data.js` 并刷新页面。

### Q：如何新增标签类型？

在 `generate_all.py` 的 `TIMELINE_TAGS` 和 `timeline/page.js` 的 `TICKET_TYPES` 中添加类型，再运行 `add_timeline_tag_validation` 更新 Excel 下拉并重新生成数据。

### Q：展开事件后详情框与后续事件重叠？

Ctrl+F5 强制刷新浏览器，避免缓存旧版 CSS/JS。

### Q：如何修改详情框展开时的宽度？

修改 `style.css` 第 6 行 `--detail-expanded-width` 的值。

### Q：如何修改刻度/事件气泡离页面边缘的距离？

修改 `style.css` 第 7 行 `--edge-gap` 的值。

### Q：Excel 中换行在网页中不显示？

已支持。在 Excel 单元格中按 Alt+Enter 换行，网页中会自动转为换行显示。如果仍有问题，运行 `python generate_data.py` 重新生成数据。

---

## 前端维护陷阱：事件委托的 `closest()` 命中祖先状态属性

Lyrics Atlas 的外层使用 `data-language="jp|cn"` 保存当前语言，同时语言页签按钮也使用了同名属性。若在整个 Atlas 上做事件委托并写成：

```javascript
const tab = event.target.closest("[data-language]");
```

`closest()` 不只检查点击目标，也会沿祖先向上查找。因此 Atlas 内任意词语或曲名被点击时，都会命中带 `data-language` 的外层，误执行语言切换逻辑中的 `state.word = ""` 和 `render()`。

这个错误会同时表现为：

- 开场动画结束后第一次点击词语，WordCloud2 突然重新排布、产生闪烁。
- 选词后点击歌曲，打开歌曲灯箱前选词已被清空；关闭灯箱后右侧恢复为 `SELECT A WORD`。
- 每次普通交互都会额外调用 WordCloud2。它会清空词云容器并重新生成绝对定位节点，因此视觉上像随机重排。

委托选择器必须限定在真正的控件容器内：

```javascript
const tab = event.target.closest(".lyrics-atlas-tabs button[data-language]");
```

维护规则：不要让“组件状态属性”和“子控件动作属性”共用一个无范围的委托选择器。使用 `closest()` 时，应把控件容器、元素类型和动作属性一起写入选择器；新增交互后至少回归测试一次“选词 → 歌曲 A → 关闭 → 歌曲 B → 关闭”，并确认选词、高亮、右侧列表及词云节点位置均保持不变。

---

## Lyrics Atlas：词云权重

词云不直接使用总出现次数 `count` 排序或决定字号。单曲中大量重复的词仍应显眼，但不应压过跨多首原创曲反复出现的意象。

对每个词，按每首歌的出现次数 `countInSong` 计算：

```javascript
score = Σ log1p(countInSong) + 0.35 * log1p(trackCount)
```

- `Σ log1p(countInSong)`：同一首歌内的重复会继续加分，但边际收益递减。
- `0.35 * log1p(trackCount)`：给予跨歌曲覆盖面额外奖励。
- `score` 只用于词云排序和字号；右侧详情的总次数、每首歌的 `×次数` 仍使用原始 `count`。
- 每个语言页签显示加权分数最高的 50 个词；日文词云字号额外乘以 `1.12`，补偿日文衬线字的视觉尺寸。
- 打开 Atlas 或切换日文/中文页签时播放词云渐入动画；仅因窗口尺寸变化而重新布局时不播放。

如需调节倾向，修改 `songs/lyrics-atlas.js` 中的 `coverageWeight`：`0.2` 更保留单曲反复，`0.5` 更强调跨歌曲意象。


## Programs 节目档案

单表字段、筛选和更新说明见 [programs.md](programs.md)。
