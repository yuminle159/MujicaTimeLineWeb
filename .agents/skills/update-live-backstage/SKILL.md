---
name: update-live-backstage
description: 为唯鸡百科 Live 详情的 backstage 收集 X 和 Instagram 演出返图，核对原图、翻译配文、将 WebP 保存至项目 images/，直接更新 _data/data.xlsx 的 backstage 表并同步 Live 页面。
---

# Live 演出返图

读 _data/_docs/数据更新规则详解.md 的 backstage 节。以 _data/data.xlsx 中 lives 的 live_name、日期和场次为准，按该键核对 backstage 的已有行。连续两日公演按原帖日本当地发布日期划分互不重叠的窗口：DAY1 收首演前一天及首演当天；DAY2 收第二天至终演后第七天（含）。每帖只归一个场次，即使回顾前一日也沿用发布日期；译文保留原帖提及的实际场次。各场内部再按发布方和宣传／返图分组。

按日本时间查开演前一天至终演后第七天，含首尾。记录实际截止日和未覆盖部分。查成员、乐队、企划、节目及主办方的 X 和 Instagram 原帖，再查相关摄影师和媒体。核对真实发帖日期、正文、背景、服装及乐屋名牌。从开演前一天起逐日检查预告、当日出演提醒、时间表、演后感谢与后续补图，同时查无标签帖。成员本人直接预告本场演出时可收配图，并用译文交代语境；宣传访谈、杂志等其他内容的帖子排除。官推逐帖看图，仅有海报、KV、时间表、歌单封面等公告素材时跳过；含本场实拍则收相关现场、后台或场馆照片，即使正文是售票、开场或回看提醒。

每次执行时分别检查 X 和 Instagram 的本机环境。以下路径是可选的 Windows 配置，按文件存在情况和模块导入结果选择。缺少某个专用环境时，沿用该平台在本机已有的脚本、虚拟环境或能导入对应包的 Python。两平台可以使用不同解释器。不要覆盖已有配置或在电脑间同步会话。

- X 使用 twikit。若 `F:\临时\x抓取` 中有 `.venv\Scripts\python.exe`、`x_session.py`、`x_check.py`，且本机有 `%LOCALAPPDATA%\xdata_twikit\session.dpapi`，在该目录用上述解释器运行。用 `from x_session import client` 和 `from x_check import prepare`，在同一个异步函数中依次执行 `c = client()`、`await prepare(c)`，再查询帖子，最后在 `finally` 中执行 `await c.http.aclose()`。可用 `x_check.py` 检查账号查询。该环境对 twikit 2.3.3 的 `withheld_in_countries` 缺失做了本地兼容处理，重装后需复查。其他环境沿用本机 twikit 的初始化及授权方式，不依赖上述辅助脚本。
- Instagram 使用 Instaloader。优先检查 `F:\临时\ins抓取\.venv\Scripts\python.exe`。若存在本机手工导出的 `%LOCALAPPDATA%\xdata_instagram\instagram-cookies.txt`，按 UTF-8 读取，每行按首个等号拆分名称和值，仅在内存中导入会话。检查 `sessionid`、`csrftoken`、`ds_user_id` 非空，用 `test_login()` 验证。没有该文件时沿用本机已有的授权会话。

禁止将凭据写入仓库、报告或日志。遇登录挑战或限流记明范围，按服务提示恢复。检索成员和主办方的 Instagram 主页时注意置顶旧帖，逐帖核对轮播数量、图序与配文。照片、视频及封面分别识别。

Instaloader 4.16.1 的 `Profile.from_username()` 会通过匿名主页解析用户名，已登录时也可能被重定向到登录页。优先从工作簿中已核实属于该成员的 Instagram 原帖取得 shortcode，用 `Post.from_shortcode(context, shortcode).owner_profile` 取得作者，对照下表核验 username 后再调用 `profile.get_posts()`。佐佐木李子可用原帖 `DVTfw-Hgei0`。种子帖只用于识别账号，收录仍按目标公演的实际发帖日期、正文和图序判断。诊断时分别记录会话验证、账号解析、分页、轮播读取结果；匿名会话也含空的 sessionid 字段，判断是否发送会话须检查非空值，日志仅保留布尔值。

企划 Instagram 为 [bang_dream_official_](https://www.instagram.com/bang_dream_official_/)，末尾带下划线。[官方资料](https://bushiroad.com/media/8f07beb271bdc149)

逐张查看高清原图，在独立暂存目录按发布文件名复用项目 image_conversion.py 的 convert_image_files_to_webp 转换。当前规则为宽度超过 1920 像素时用 Lanczos 等比缩放，有损 WebP quality=75、method=6；以共享函数源码为准。纠正压缩参数时从留存原图重新生成。跨平台共用照片时核对裁切、人物姿势与清晰度，保留出处及各帖译文，完全相同的画面可复用同一文件。截图、低清转载追溯原始发布者。

| 列 | 实际填写 |
|---|---|
| live_name | 完全复制 lives 对应名称和 DAY 后缀。 |
| photo | 图片放根目录 images/，表内 ../images/文件名.webp。近期惯例是演出简称_来源缩写加两位序号，例如 beatax_rico01.webp。核对现有前缀和已用序号。 |
| credit | 按发布方填成员舞台名、官方发布方统一署名或媒体署名。企划、节目和主办方各自成组，同一发布方的 X 与 Instagram 使用相同 credit。 |
| credit_text | X、IG 正文译为中文，保留人称、语气、曲名、话题、换行和表情；同帖各行重复译文。 |
| source_url | 各行填写对应平台原帖或原创报道完整链接，另记帖内图序和下载来源。 |
| source_label | 现有数据填 yes。 |
| group_id | 同场按发布方和用途分组，连续同值构成轮播，空值独立。事前宣传与演后返图分别使用独立 group_id，即使同一人、同一天或同一平台发布也分开。事前宣传沿用发布方 credit，在该发布方返图组名后加 _预告，每组保持连续；当天按原帖内容判定。参考 beatax李子 等按成员分组；花篮等可另分。同场不同发布方使用不同 group_id。例如本场企划官推署名 bang_dream_info，组为 ba26_bang_dream_info；节目 X @musicday_ntv 和 IG @musicday_official 均署名 best artist，组为 ba26_best_artist。每行保留各自原帖及译文。 |

沿用 BEAT AX 的署名、文件缩写和排列顺序。按平台使用下表账号；遇改名，通过本人官网或已确认的公开资料重新核对。

| 成员 | credit | 文件缩写 | X | Instagram | 核对依据 |
|---|---|---|---|---|---|
| 佐佐木李子 | Doloris | rico | sasakirico | [sasakirico_official](https://www.instagram.com/sasakirico_official/) | [本人官网](https://sasakirico.com/news.html) |
| 高尾奏音 | Oblivionis | kanon | Kanon_Takao | [takao_kanon](https://www.instagram.com/takao_kanon/) | 本人 IG 简介列有 Oblivionis，此前已核对 Best Artist 原帖 |
| 渡濑结月 | Mortis | wts | Watase_Yuzuki | [watase_yuzuki](https://www.instagram.com/watase_yuzuki/) | [本人活动报道列出的官方 IG](https://repotama.com/2025/07/194689/) |
| 冈田梦以 | Timoris | okd | okada_mei0519 | [mei_okada0519](https://www.instagram.com/mei_okada0519/) | [联名合作方列出的官方 IG](https://vvstore.jp/feature/detail/22421) |
| 米泽茜 | Amoris | akn | AkaneY_banu | [akaneyonezawa.banu](https://www.instagram.com/akaneyonezawa.banu/) | [本人 X 简介的 Instagram 链接](https://x.com/AkaneY_banu) |

成员之后排列官方及媒体，文件缩写常用 bang、media。

默认将 WebP 直接保存到项目根目录 images/，并写入 _data/data.xlsx 的 backstage 表。先备份工作簿，保存前检查外部修改，沿用相邻行样式。核对已有记录、图片路径、各发布方的分组和来源，发布图片时在 images/ 创建文件以继承目录权限，核验普通用户可读。再用 generate_all.generate_live 同步 Live 页面并验证展示顺序。用户明确要求仅交付草稿时，按指定范围交付。

## 时间线相关档案

本次涉及时间线或歌曲、唱片、演出、节目、访谈档案写入时，保存前按 `_data/_docs/数据更新规则详解.md` 的「时间线的『相关档案』」规则回查两条时间线。核对期号、场次、刊名与目录，保留原媒体。确有对应档案时检查自动匹配，必要时补齐同事件的 `internal` 行（G 列类型，J 列主键，按类型列全）。改名同步引用，生成后核对入口和访谈翻译状态。仅从时间线单向跳转，不关联画廊。没有可靠对应项时留空。遵守用户指定范围，纯正文编辑、只读或明确不加链接的任务不扩展写入。
