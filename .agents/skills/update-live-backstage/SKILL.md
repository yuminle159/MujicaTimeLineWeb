---
name: update-live-backstage
description: 为唯鸡百科 Live 详情的 backstage 收集 X 和 Instagram 演出返图，核对原图、翻译配文、将 WebP 保存至项目 images/，直接更新 _data/data.xlsx 的 backstage 表并同步 Live 页面。
---

# Live 演出返图

读 _data/_docs/数据更新规则详解.md 的 backstage 节。以 _data/data.xlsx 中 lives 的 live_name、日期和场次为准，按该键核对 backstage 的已有行。连续两日公演按原帖日本当地发布日期划分互不重叠的窗口：DAY1 收首演前一天及首演当天；DAY2 收第二天至终演后第七天（含）。每帖只归一个场次，即使回顾前一日也沿用发布日期；译文保留原帖提及的实际场次。各场内部再按发布方和宣传／返图分组。

按日本时间查开演前一天至终演后第七天，含首尾。记录实际截止日和未覆盖部分。查成员、乐队、企划、节目及主办方的 X 和 Instagram 原帖，再查相关摄影师和媒体。核对真实发帖日期、正文、背景、服装及乐屋名牌。从开演前一天起逐日检查预告、当日出演提醒、时间表、演后感谢与后续补图，同时查无标签帖。成员本人直接预告本场演出时可收配图，并用译文交代语境；宣传访谈、杂志等其他内容的帖子排除。官推逐帖看图，仅有海报、KV、时间表、歌单封面等公告素材时跳过；含本场实拍则收相关现场、后台或场馆照片，即使正文是售票、开场或回看提醒。

X 复用本机 twikit；Instagram 可用 Instaloader，从本机已授权的会话读取。此机手工导出的文件在 %LOCALAPPDATA%/xdata_instagram/instagram-cookies.txt，逐行名称=值，仅在内存中导入 Instagram 会话。禁止将凭据写入仓库、报告或日志。遇登录挑战或限流记明范围，按服务提示恢复。检索成员和主办方的 Instagram 主页时注意置顶旧帖，逐帖核对轮播数量、图序与配文。照片、视频及封面分别识别。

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

参考 BEAT AX 的顺序：Doloris（李子，rico，X sasakirico）、Oblivionis（奏音，kanon，Kanon_Takao）、Mortis（结月，wts，Watase_Yuzuki）、Timoris（梦以，okd，okada_mei0519）、Amoris（茜，akn，AkaneY_banu），然后官方及媒体。官推和媒体常用 bang、media。IG 账号通过成员官方主页或已有原帖核对。

默认将 WebP 直接保存到项目根目录 images/，并写入 _data/data.xlsx 的 backstage 表。先备份工作簿，保存前检查外部修改，沿用相邻行样式。核对已有记录、图片路径、各发布方的分组和来源，发布图片时在 images/ 创建文件以继承目录权限，核验普通用户可读。再用 generate_all.generate_live 同步 Live 页面并验证展示顺序。用户明确要求仅交付草稿时，按指定范围交付。