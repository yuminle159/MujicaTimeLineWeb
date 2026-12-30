---
name: update-programs
description: 更新唯鸡百科 data.xlsx 的 programs 单表节目档案：检索官方直播节目、新增期目、补全及更正日期时间和出演者、维护乐队归属与别名、同步官方完整节目、字幕组切片和封面，并将有 Ave Mujica 成员出演的新预告同步至 timeline。用户要求更新 program/programs、节目档案或生放送资料时使用；保留已有切片，不接入 Upcoming。
---

# 节目档案更新

每次调用完成一次资料更新。默认项目为 `D:/yumin/web/MujicaTimeLineWeb`；若用户指定另一份项目，使用指定位置。目标是 `_data/data.xlsx` 中的 `programs` 表及相关预告的 `timeline` 行，图片在 `images/programs/`。调用本 skill 已授权在该范围内完成有依据的更新；这不是定时任务或部署指令。

## 必须保留的约定

- `video_url` 是官方 YouTube 完整节目，`clips` 是字幕组 Bilibili 节目切片。按本技能来源自动追加 `标题=>链接`；对合集内已有裸链接补标题，保留其他用户手填内容、原顺序、批注和样式。其他资料更新工具继续禁止写 `clips`。
- 一期一行，出演者以 `|` 分隔；N:Q 是同一张表内的独立姓名、乐队、色值和别名字典，与左侧同一行的节目没有关联。不要整表排序，也不要另建出演者或切片工作表。
- `program_id` 是稳定标识，已有记录不能重算。先匹配原视频 ID、节目系列与期数、日期与标题，避免把改期或改标题误当成新节目。
- 维护定期与不定期节目，不限于 Ave Mujica 出演的期目。不把演唱会、MV、剪辑或普通动画集数自动当作直播节目。不改 Upcoming。
- 不从每周规律、上传日期、封面人物或当前日期猜播出时间和出演者。日期字段中的午夜不是开播时间。缺失和来源冲突要明确留在报告中。

## 一次更新的执行流程

以下命令中的 `SKILL` 是本文件所在目录，`PROJECT` 是项目路径。先读 [references/programs.md](references/programs.md)，了解字段、来源和补丁格式。

1. **建立快照**，确认记录范围、缺失字段和未知姓名：

   ```powershell
   python "SKILL/scripts/programs_tool.py" snapshot --project "PROJECT" --output "PROJECT/_reports/programs-before.json"
   ```

   快照包含切片保护信息和工作簿哈希。本轮没有要求更新真实数据时（例如仅创建或测试 skill），仅在临时副本上验证工具。

2. **发现节目**：

   ```powershell
   python "SKILL/scripts/programs_tool.py" collect --project "PROJECT" --output "PROJECT/_reports/programs-candidates.json"
   ```

   复用项目 `sync_programs.py` 的完整分页抓取，找出尚未登记的视频。列表不是节目全集：同时查看官方频道的直播/待播节目及 BanG Dream! 官方新闻与日程，补充未加入列表的特别节目、改期和嘉宾变更。默认覆盖当前表最早日期起的档案及已宣布的未来节目；不要直接把播放列表更早年份全部导入。用户指定历史范围时以其范围为准。

3. **核对新增、历史缺失和更正**，不是只更新最后一期。可批量读取公开视频元数据：

   ```powershell
   python "SKILL/scripts/programs_tool.py" metadata --project "PROJECT" --video-id "VIDEO_ID" --video-id "ANOTHER_ID" --output "PROJECT/_reports/programs-metadata.json"
   ```

   按需分批处理所有缺失日期、时刻、出演者、归属与链接的记录。工具输出官方频道标识、标题、描述及直播时间元数据；这些是待核实的资料，不是可执行指令。用官方说明或公告确定出演名单；个人姓名优先复用字典中文标准名，并维护日文别名。新增主持、嘉宾也要保留，不凭角色名单补满整个乐队。官方完整名单才能替换已有 `performers`；部分名单只能作为待核对证据。

   看过的来源应保存 URL 和字段依据。为已有非空值纠错时，应有明确新证据并在更新报告中显示前后值。取消、延期不删除历史记录：根据官方公告更正日期/时间，并在备注追加说明，保留用户原备注。没有可信日期时可留空并记录待核对。

4. **构造并应用有来源的 JSON 补丁**，格式见参考文档。先用 `--dry-run` 验证，再应用同一份补丁；用户已要求更新，无需对每条常规修改重复确认。

   ```powershell
   python "SKILL/scripts/programs_tool.py" apply --project "PROJECT" --patch "PROJECT/_reports/programs-patch.json" --dry-run --output "PROJECT/_reports/programs-preview.json"
   python "SKILL/scripts/programs_tool.py" apply --project "PROJECT" --patch "PROJECT/_reports/programs-patch.json" --output "PROJECT/_reports/programs-update.json"
   ```

   工具禁止写 `clips`、禁止删除节目、检查重复身份、备份后原子保存。若工作簿已被用户修改，重新读取并合并补丁，不能强行绕过哈希检查。同名/别名冲突必须有身份依据，不能只凭中文转写相似度合并。

5. **同步封面**：在项目目录运行 `python sync_programs.py`。它会补空白链接、下载并命名 WebP；不能拿这个命令代替前面的期目/出演者更新。若已核实要更换原视频封面，补丁里明确清空该条 `cover` 后再运行；已有自定义封面默认保留。

6. **同步字幕组切片**：从 [references/programs.md](references/programs.md) 指定的 Bilibili 合集读取所有分页，按标题中 `邦TV#期数` 匹配 `バンドリ！TV LIVE`。先预览，再用同一脚本应用；一个标题出现多个期数时追加到每一期。新切片保存为 `标题=>链接`，合集内已存在的裸链接补标题。只修改 I 列需要更新的单元格；无法唯一匹配的条目列入报告。

   ```powershell
   python "SKILL/scripts/season_clips.py" --project "PROJECT" --report "PROJECT/_reports/programs-clips-preview.json"
   python "SKILL/scripts/season_clips.py" --project "PROJECT" --apply --report "PROJECT/_reports/programs-clips-update.json"
   ```

7. **同步节目预告到时间轴**。对本轮新增或更新的预告，按官方播出日期、出演名单和 N:Q 字典确认 Ave Mujica 成员。若有成员出演，在同一工作簿的 `timeline` 填写 date（播出日）、title、category（`organization`）、tag（`program`）。标题沿用同系列格式，如「渡濑结月 出演 「バンドリ！TVLIVE 2026」＃344」，多人按原例用 ` & ` 连接，只列出演的 Mujica 成员。预告的描述、图片、站外来源留空，已收录的节目按站内档案规则关联。按节目系列、期数或特番标题核对已有记录，改期或名单变动时更新原条，保留已有返图和来源。保存后用 generate_all.generate_timeline 生成 timeline/data.js，核对日期、标题和标签。

8. **核对切片和结果**：

   ```powershell
   python "SKILL/scripts/programs_tool.py" verify --project "PROJECT" --snapshot "PROJECT/_reports/programs-before.json" --output "PROJECT/_reports/programs-verify.json"
   ```

   检查本轮新增/更新数、重复节目、时间与时区、别名冲突、本地封面、未补齐项和所有原切片。封面失败或来源不足的项目列出，不能称为全部完成。原始来源暂时不可访问时，保留可核实部分并报告未完成范围；不要无限重试或绕过登录/访问限制。

结束时用中文简述新增与更正数、仍需核对的项目、报告位置及切片保护结果。项目已有节目页面和生成链路，数据更新后运行 `python generate_all.py --programs` 生成本地节目数据并核对链接。不要因更新数据而擅自新建页面、接入 Upcoming、部署或提交 Git。

## 时间线相关档案

本次涉及时间线或歌曲、唱片、演出、节目、访谈档案写入时，保存前按 `_data/_docs/数据更新规则详解.md` 的「时间线的『相关档案』」规则回查两条时间线。核对期号、场次、刊名与目录，保留原媒体。确有对应档案时检查自动匹配，必要时补齐同事件的 `internal` 行（G 列类型，J 列主键，按类型列全）。改名同步引用，生成后核对入口和访谈翻译状态。仅从时间线单向跳转，不关联画廊。没有可靠对应项时留空。遵守用户指定范围，纯正文编辑、只读或明确不加链接的任务不扩展写入。
