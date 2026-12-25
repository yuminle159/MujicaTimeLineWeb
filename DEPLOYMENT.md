# 发布说明

## 新版页面维护

演出详情标题图在 `_data/data.xlsx` 的 `lives` 工作表 J 列 `banner` 指定。将图片放入项目的 `images` 目录，填写例如 `../images/live/现场全景.webp`（对应 `images/live/现场全景.webp`）。支持复用 `../assets/site/` 下的设计素材。保存后执行「完整更新并预览」。这列只控制详情标题图，不影响列表海报、主视觉按钮或首页精选。留空时有歌单的场次依次使用 `kv`、`poster`，无歌单场次保留居中公告。指定图片后两种场次都可显示标题图。

日常仍然编辑 `_data/data.xlsx`、Markdown 和图片，再用更新工具执行「完整更新并预览」。八个栏目保留原地址。首页月历读取日程和演出索引，首页三场演出的曲序来自 `setlist`，全站搜索同时读取节目数据。请勿直接编辑生成的索引或 `dist/`。

- `js/featured.js` 集中设置主推曲目、唱片、封面、用途、署名和相关日程。歌曲和唱片的 ID 取自详情网址等号后面的部分。前三条影像使用 YouTube 视频 ID，后两条日程使用站内别名。默认现场可在大阪、0th 和 6th 之间切换。
- `js/curation.js` 保存精选专题、图像和栏目别名。首页按三场演出分别设计了版式。更换整场演出或改变曲目数量时，需同时检查 `js/site.js` 中对应的排版、幕间提示与摄影署名。
- `theme/` 收录主题、字体和许可说明。`assets/` 收录精选图片和成员素材。`js/site.js` 负责公共导航、首页、搜索和月历，`js/section.js` 负责栏目内预筛选与返回状态。栏目独立加载自己的页面脚本和共享弹层。
- 验收时检查「探索 → 曲目 → 歌曲详情 → 返回」、演出分段和返图、成员与访谈联动、月历跳转、手机幕间双语切换。旧网址和浏览器前进后退都应可用。
- 公开发布前请核对设计交付包中 `docs/ASSET-NOTES.md` 和 `assets/manifest.json` 记录的图片来源及再发布许可，特别是成员立绘、面具、签名和舞台照片。

### 中日文字体

「完整更新并预览」、「仅重新生成 data」和单独构建发布目录时会检查全站用字。中文使用 Noto Serif SC 和 Noto Sans SC，日文原文使用 Noto Serif JP 和 Noto Sans JP，均为 Regular。模板通过 `lang="ja"` 标注日文原文，中文译文和操作按钮保留中文字体。新增双语内容继续填写原来的 Excel 或 Markdown 字段即可。

工具只在出现字库尚未收录的字符时补字，重新生成四份完整的 WOFF2 并保留旧字。删字、调整顺序或再次使用已收录的字时，字体文件和字体版本号保持不变。字体缺失或损坏时会补建，检测到源字体或生成规则更新时也会重建。请将有变化的字库、`theme/fonts.css` 和页面引用一起提交。本机的 `_build/webfonts.json` 自动维护，无需提交或发布。

本机已安装所需字体。在其他电脑生成新字库时，请安装 Noto Serif 和 Noto Sans 的 SC、JP 两个地区版本（`NotoSerifSC-VF.ttf`、`NotoSansSC-VF.ttf`、`NotoSerifJP-VF.ttf`、`NotoSansJP-VF.ttf`）。EXE 已包含压缩工具。直接使用 Python 时需安装 `fonttools` 和 `Brotli`，可运行 `python webfonts.py` 单独检查和更新字库。

`main` 是源码分支；`deploy` 是只包含可公开网站文件的发布分支。服务器只需要检出 `deploy`。

## 日常发布

推荐直接双击 `wijipedia_数据更新工具.exe`：

1. 点击「① 同步项目」。
2. 编辑 Excel／Markdown，点击「② 完整更新并预览」。工具会依次备份 Excel、执行项目体检、重新生成全部数据与搜索索引、生成内容变更报告、构建 `dist/`，随后直接打开 `dist/index.html`，预览实际发布内容。
3. 点击「③ 提交并发布」，输入本次提交说明。

第三步会自动提交并推送 `main`、生成发布目录、更新并推送 `deploy`。若任一步失败，工作流会停止并在日志中显示原因。
此时可点击「重试：失败步骤及后续」，工具只会从失败步骤继续，不会重复已经完成的提交、构建或推送。

「维护工具」区域中的三个新增辅助入口：

- 「项目体检」只检查表格结构、日期、重复项、跨表引用以及图片／Markdown 资源，不修改文件。
- 「查看变更报告」对比当前生成内容与 Git HEAD，并将报告保存到 `_reports/`。
- 「仅重新生成 data」完成后，以及点击「打开本地预览」时，会打开项目根目录的 `index.html`。

每次完整更新前的 Excel 备份保存在 `_backups/日期时间/`；这两个维护目录均不会提交到 Git。

以下命令行方式作为备用：

更新数据并确认页面无误后，先提交并推送源码：

```powershell
git add .
git commit -m "更新网站"
git push origin main
```

再生成发布目录、创建发布提交并推送 `deploy`：

```powershell
python publish_deploy.py --push
```

发布脚本不会切换当前分支，也不会修改 `main` 的工作区。默认要求工作区已提交，避免发布内容与源码版本不一致。

只想在本地生成并检查发布目录时，可运行：

```powershell
python build_site.py
```

`dist/` 是临时生成物，不提交到 `main`。`deploy` 分支的根目录直接对应 `dist/` 的内容。

## 部署

服务器首次部署建议克隆发布分支到独立目录：

```bash
git clone --branch deploy --single-branch https://github.com/yuminle159/MujicaTimeLineWeb.git /var/www/MujicaTimeLineWeb-deploy
```

将 Web 服务器根目录设置为 `/var/www/MujicaTimeLineWeb-deploy`。以后更新只需：

```bash
cd /var/www/MujicaTimeLineWeb-deploy
git pull --ff-only origin deploy
```

服务器不需要 Python、Excel 或数据生成工具。

注意：同一 GitHub 仓库内所有分支具有相同的公开／私有属性。`deploy` 分支可以隔离服务器文件，但不能在公开仓库中隐藏 `main` 的源码；如需隐藏源码，应使用两个不同仓库。
