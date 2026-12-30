"""
 wijipedia 数据更新工具
 统一数据生成 + 图片转 WebP
"""
import os
import sys
import io
import logging
import subprocess
import threading
import tempfile
import webbrowser
from pathlib import Path
# Reapply the extended Tcl paths after PyInstaller's standard runtime hook.
import tk_runtime_hook
import tkinter as tk
from tkinter import ttk, messagebox, simpledialog
from tkinterdnd2 import TkinterDnD
from image_renamer import RenameDialog
from gallery_editor import GalleryEditor

try:
    from PIL import Image
    HAS_PILLOW = True
except ImportError:
    HAS_PILLOW = False

# PyInstaller --onefile 会将数据文件解压到临时目录
if getattr(sys, 'frozen', False):
    BASE_DIR = sys._MEIPASS
    PROJECT_DIR = os.path.dirname(sys.executable)  # exe 所在目录（用于输出 JS 文件）
else:
    BASE_DIR = os.path.dirname(os.path.abspath(__file__))
    PROJECT_DIR = BASE_DIR

# 发布模块在源码模式下默认使用自身目录；打包后则必须显式指向 EXE 所在的项目目录。
import build_site
import publish_deploy
import maintenance

build_site.ROOT = Path(PROJECT_DIR)
build_site.DIST = build_site.ROOT / "dist"
publish_deploy.ROOT = Path(PROJECT_DIR)

GIT_COMMAND_TIMEOUT_SECONDS = 300
SELF_UPDATE_UNLOCK_TIMEOUT_SECONDS = 60


def open_preview_file(relative_path, log_func):
    """Open a homepage file directly in the default browser."""
    index_file = (Path(PROJECT_DIR) / relative_path).resolve()
    if not index_file.is_file():
        raise WorkflowError(f"找不到预览文件：{index_file}")

    log_func(f"[OK] 本地预览：{index_file}")
    if not webbrowser.open(index_file.as_uri()):
        raise WorkflowError(f"浏览器未能打开预览，请手动双击：{index_file}")
    return f"{relative_path} 已在浏览器中打开。"


def open_local_preview(log_func):
    """Preview data updates from the authoring homepage."""
    return open_preview_file("index.html", log_func)


def open_dist_preview(log_func):
    """Preview the exact public tree produced by a complete build."""
    return open_preview_file(Path("dist") / "index.html", log_func)


def run_project_check(log_func):
    report = maintenance.check_project(PROJECT_DIR)
    for line in maintenance.format_check_report(report).splitlines():
        log_func(line)
    if report.errors:
        raise WorkflowError(f"项目体检发现 {len(report.errors)} 个错误，请先修复后再更新。")
    return f"项目体检通过；{len(report.warnings)} 个提醒已列在日志中。"


def run_complete_maintenance(log_func):
    result = maintenance.run_full_update(PROJECT_DIR, log_func)
    open_dist_preview(log_func)
    changes = result["changes"]
    return (
        "完整更新完成："
        f"新增 {len(changes['added'])}、修改 {len(changes['modified'])}、删除 {len(changes['removed'])}；"
        "数据已备份，发布目录已生成并打开 dist 预览。"
    )


def run_change_report(log_func):
    text = maintenance.git_change_report(PROJECT_DIR)
    for line in text.splitlines():
        log_func(line)
    report_path = maintenance.write_report(PROJECT_DIR, text, "changes")
    log_func(f"[OK] 报告已保存：{report_path.relative_to(Path(PROJECT_DIR))}")
    return "变更报告已生成。"

# 模块名称映射
MODULE_NAMES = {
    "announcements":     "公告",
    "something_new":     "最新收录（Something New）",
    "songs":             "歌曲（Songs）",
    "lives":             "演唱会（Live）",
    "timeline":          "时间线（Timeline）",
    "gallery_images":    "画廊（Gallery）",
    "interview":         "访谈（Interview）",
    "discography_releases": "唱片目录（Discography）",
    "programs":           "节目档案（Programs）",
}


def convert_images_to_webp(folder_path, log_func=None):
    """Convert a folder using the same rules as the batch rename dialog."""
    from image_conversion import convert_image_files_to_webp
    if not os.path.isdir(folder_path):
        (log_func or print)(f"  [跳过] 目录不存在: {folder_path}")
        return 0
    paths = [path for path in Path(folder_path).iterdir() if path.is_file()]
    return len(convert_image_files_to_webp(paths, log_func)["created"])


def discover_sheets():
    """扫描 _data/data.xlsx，返回可用模块列表"""
    xlsx_path = os.path.join(PROJECT_DIR, "_data", "data.xlsx")
    if not os.path.exists(xlsx_path):
        return []
    try:
        import openpyxl
        wb = openpyxl.load_workbook(xlsx_path)
        sheets = wb.sheetnames
        wb.close()
        modules = []
        for sn in sheets:
            if sn in MODULE_NAMES:
                modules.append({"id": sn, "label": MODULE_NAMES[sn]})
        return modules
    except Exception:
        return []


class CapturedOperationError(Exception):
    def __init__(self, cause, output):
        super().__init__(str(cause))
        self.cause = cause
        self.output = output


class WorkflowError(Exception):
    """可直接展示给用户的 Git 工作流错误。"""


class WorkflowStepError(WorkflowError):
    """记录失败步骤，并携带从该步骤继续执行所需的信息。"""

    def __init__(self, workflow_name, step_index, step_label, cause):
        self.workflow_name = workflow_name
        self.step_index = step_index
        self.step_label = step_label
        self.cause = cause
        self.retry_operation = None
        super().__init__(f"步骤「{step_label}」失败：\n{cause}")


class SelfUpdateRequired(Exception):
    """远端包含当前正在运行的 EXE，需要退出后由辅助进程完成更新。"""


def run_git_command(*arguments, check=True, timeout=GIT_COMMAND_TIMEOUT_SECONDS):
    """在项目目录执行 Git，并返回合并后的输出。"""
    creationflags = 0
    if os.name == "nt":
        creationflags = subprocess.CREATE_NO_WINDOW | subprocess.CREATE_NEW_PROCESS_GROUP
    try:
        process = subprocess.Popen(
            ("git", *arguments),
            cwd=PROJECT_DIR,
            text=True,
            encoding="utf-8",
            errors="replace",
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,
            creationflags=creationflags,
        )
    except FileNotFoundError as exc:
        raise WorkflowError("找不到 Git。请先安装 Git，并确保 git 命令已加入 PATH。") from exc

    try:
        output, _ = process.communicate(timeout=timeout)
    except subprocess.TimeoutExpired as exc:
        if os.name == "nt":
            subprocess.run(
                ("taskkill", "/PID", str(process.pid), "/T", "/F"),
                check=False,
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
                creationflags=subprocess.CREATE_NO_WINDOW,
            )
        else:
            process.kill()
        process.communicate()
        command = "git " + " ".join(arguments)
        raise WorkflowError(
            f"{command} 超过 {timeout} 秒仍未完成，已自动终止。请检查网络后重试。"
        ) from exc
    output = output.strip()
    if check and process.returncode != 0:
        command = "git " + " ".join(arguments)
        raise WorkflowError(f"{command} 执行失败：\n{output or '未知 Git 错误'}")
    return process.returncode, output


def require_git_repository():
    code, output = run_git_command("rev-parse", "--show-toplevel", check=False)
    if code != 0:
        raise WorkflowError("EXE 所在目录不是 Git 仓库，请把工具放在项目根目录后重试。")
    if os.path.normcase(os.path.abspath(output)) != os.path.normcase(os.path.abspath(PROJECT_DIR)):
        raise WorkflowError(f"Git 仓库根目录与工具目录不一致：{output}")


def git_status():
    return run_git_command("status", "--porcelain", "--untracked-files=normal")[1]


def require_executable_closed_for_update():
    """Avoid checking out a running EXE, including when retry starts at the merge step."""
    if not getattr(sys, "frozen", False):
        return
    # -z keeps non-ASCII paths unquoted, so the Chinese EXE name can be matched.
    changed_files = run_git_command("diff", "--name-only", "-z", "HEAD..origin/main")[1].split("\0")
    executable_name = os.path.basename(sys.executable)
    if any(
        os.path.normcase(path) == os.path.normcase(executable_name)
        for path in changed_files
    ):
        raise SelfUpdateRequired()


def run_workflow_steps(workflow_name, steps, start_step, log_func):
    """从指定步骤执行工作流，并将失败位置包装为可重试错误。"""
    total = len(steps)
    for index in range(start_step, total):
        label, operation = steps[index]
        log_func(f"[步骤 {index + 1}/{total}] {label}…")
        try:
            operation()
        except SelfUpdateRequired:
            raise
        except Exception as exc:
            raise WorkflowStepError(workflow_name, index, label, exc) from exc
        log_func(f"[完成] {label}")


def run_start_workflow(log_func, start_step=0):
    """同步 main 与 deploy；工作区不干净时拒绝拉取。"""
    require_git_repository()

    def prepare_main():
        if git_status():
            raise WorkflowError("检测到未提交修改。请先处理上次留下的修改，再开始同步。")
        branch = run_git_command("branch", "--show-current")[1]
        if branch == "main":
            return
        log_func(f"当前分支为 {branch or 'detached HEAD'}，正在切换到 main…")
        _, output = run_git_command("switch", "main")
        if output:
            log_func(output)

    def fetch_main():
        _, output = run_git_command("fetch", "origin", "main")
        if output:
            log_func(output)
        require_executable_closed_for_update()

    def merge_main():
        require_executable_closed_for_update()
        _, output = run_git_command("merge", "--ff-only", "origin/main")
        if output:
            log_func(output)

    def fetch_deploy():
        _, output = run_git_command("fetch", "origin", "deploy:deploy")
        if output:
            log_func(output)

    steps = (
        ("检查工作区并切换到 main", prepare_main),
        ("获取 origin/main", fetch_main),
        ("快进同步 main", merge_main),
        ("同步 deploy 发布基线", fetch_deploy),
    )
    try:
        run_workflow_steps("开始工作", steps, start_step, log_func)
    except WorkflowStepError as exc:
        exc.retry_operation = lambda retry_log, index=exc.step_index: run_start_workflow(retry_log, index)
        raise
    return "main 与 deploy 已同步，可以开始工作。"


def powershell_quote(value):
    return "'" + str(value).replace("'", "''") + "'"


def create_self_update_helper():
    """创建一次性 PowerShell 助手，在当前 EXE 退出后更新并重新启动。"""
    if not getattr(sys, "frozen", False):
        raise WorkflowError("源码模式不需要 EXE 自更新。")
    descriptor, script_path = tempfile.mkstemp(prefix="wijipedia-self-update-", suffix=".ps1")
    os.close(descriptor)
    project = powershell_quote(PROJECT_DIR)
    executable = powershell_quote(sys.executable)
    process_ids = sorted({os.getpid(), os.getppid()})
    process_id_list = ", ".join(str(pid) for pid in process_ids if pid > 0)
    script = f"""$ErrorActionPreference = 'Continue'
$processIds = @({process_id_list})
foreach ($processId in $processIds) {{
    Wait-Process -Id $processId -ErrorAction SilentlyContinue
}}
$executable = {executable}
$unlockDeadline = [DateTime]::UtcNow.AddSeconds({SELF_UPDATE_UNLOCK_TIMEOUT_SECONDS})
$executableUnlocked = $false
while ([DateTime]::UtcNow -lt $unlockDeadline) {{
    try {{
        $stream = [System.IO.File]::Open(
            $executable,
            [System.IO.FileMode]::Open,
            [System.IO.FileAccess]::ReadWrite,
            [System.IO.FileShare]::None
        )
        $stream.Dispose()
        $executableUnlocked = $true
        break
    }} catch {{
        Start-Sleep -Milliseconds 500
    }}
}}
if (-not $executableUnlocked) {{
    Add-Type -AssemblyName PresentationFramework
    [System.Windows.MessageBox]::Show(
        '工作流工具退出后仍被其他程序占用，Git 同步尚未执行。请关闭工具后重试。',
        '无法更新工作流工具',
        'OK',
        'Error'
    ) | Out-Null
    Remove-Item -LiteralPath $PSCommandPath -Force
    exit 1
}}
Set-Location -LiteralPath {project}
$messages = New-Object System.Collections.Generic.List[string]
& git merge --ff-only origin/main 2>&1 | ForEach-Object {{ $messages.Add($_.ToString()) }}
$exitCode = $LASTEXITCODE
if ($exitCode -eq 0) {{
    & git fetch origin deploy:deploy 2>&1 | ForEach-Object {{ $messages.Add($_.ToString()) }}
    $exitCode = $LASTEXITCODE
}}
if ($exitCode -ne 0) {{
    $messages.Add('正在恢复同步前的工作区状态...')
    & git reset --hard HEAD 2>&1 | ForEach-Object {{ $messages.Add($_.ToString()) }}
    $resetExitCode = $LASTEXITCODE
    $statusStart = $messages.Count
    & git status --porcelain 2>&1 | ForEach-Object {{ $messages.Add($_.ToString()) }}
    $statusExitCode = $LASTEXITCODE
    $restoreFailed = $resetExitCode -ne 0 -or $statusExitCode -ne 0 -or $messages.Count -gt $statusStart
    if ($restoreFailed) {{
        $messages.Add('工作区恢复失败，请勿继续使用此目录；关闭占用文件的程序后检查 git status。')
    }}
    Add-Type -AssemblyName PresentationFramework
    [System.Windows.MessageBox]::Show(($messages -join "`n"), 'Git 同步失败', 'OK', 'Error') | Out-Null
    if ($restoreFailed) {{
        Remove-Item -LiteralPath $PSCommandPath -Force
        exit 1
    }}
}}
Start-Process -FilePath $executable
Remove-Item -LiteralPath $PSCommandPath -Force
"""
    Path(script_path).write_text(script, encoding="utf-8-sig")
    return script_path


def run_finish_workflow(commit_message, log_func, start_step=0):
    """提交并推送 main，然后构建和推送 deploy。"""
    require_git_repository()
    branch = run_git_command("branch", "--show-current")[1]
    if branch != "main":
        raise WorkflowError(f"当前分支是 {branch or 'detached HEAD'}，请先回到 main。")

    def commit_main():
        status_before = git_status()
        if not status_before:
            log_func("工作区没有需要提交的源码修改。")
            return
        log_func("正在暂存全部工作区修改…")
        run_git_command("add", "-A")
        staged_code, _ = run_git_command("diff", "--cached", "--quiet", check=False)
        if staged_code not in (0, 1):
            raise WorkflowError("无法检查暂存区状态。")
        if staged_code == 1:
            log_func(f"正在提交：{commit_message}")
            _, output = run_git_command("commit", "-m", commit_message)
            if output:
                log_func(output)

    def pull_main():
        _, output = run_git_command("pull", "--rebase", "origin", "main")
        if output:
            log_func(output)

    def push_main():
        _, output = run_git_command("push", "origin", "main")
        if output:
            log_func(output)

    def fetch_deploy():
        _, output = run_git_command("fetch", "origin", "deploy:deploy")
        if output:
            log_func(output)

    def build_deploy():
        commit, changed = publish_deploy.create_deploy_commit(False)
        if changed:
            log_func(f"已生成 deploy 提交：{commit[:12]}")
        else:
            log_func("公开网站内容没有变化，无需创建新的 deploy 提交。")

    def push_deploy():
        _, output = run_git_command(
            "push", "origin", "refs/heads/deploy:refs/heads/deploy"
        )
        if output:
            log_func(output)

    steps = (
        ("提交本地修改", commit_main),
        ("变基同步 origin/main", pull_main),
        ("推送 main", push_main),
        ("同步 deploy 发布基线", fetch_deploy),
        ("生成并校验 deploy", build_deploy),
        ("推送 deploy", push_deploy),
    )
    try:
        run_workflow_steps("结束工作", steps, start_step, log_func)
    except WorkflowStepError as exc:
        exc.retry_operation = lambda retry_log, index=exc.step_index: run_finish_workflow(
            commit_message, retry_log, index
        )
        raise
    return "main 与 deploy 均已推送；服务器执行 git pull 即可上线。"


def capture_output(operation):
    """捕获生成器的附加输出，避免默认日志被依赖库的内部信息淹没。"""
    old_stdout, old_stderr = sys.stdout, sys.stderr
    stream = io.StringIO()
    # 库可能在导入时已将日志绑定到 windowed exe 的空 stderr。
    # 重定向 sys.stderr 不会更新这些现有处理器，需临时同步其输出流。
    redirected_handlers = []
    loggers = [logging.getLogger()] + [
        logger for logger in list(logging.Logger.manager.loggerDict.values())
        if isinstance(logger, logging.Logger)
    ]
    seen_handlers = set()
    for logger in loggers:
        for handler in logger.handlers:
            if (id(handler) not in seen_handlers
                    and isinstance(handler, logging.StreamHandler)
                    and not isinstance(handler, logging.FileHandler)
                    and (handler.stream is None or handler.stream is old_stdout
                         or handler.stream is old_stderr)):
                seen_handlers.add(id(handler))
                redirected_handlers.append((handler, handler.stream))
                handler.setStream(stream)
    sys.stdout = stream
    sys.stderr = stream
    try:
        return operation(), stream.getvalue().strip()
    except Exception as exc:
        raise CapturedOperationError(exc, stream.getvalue().strip()) from exc
    finally:
        for handler, previous_stream in redirected_handlers:
            handler.setStream(previous_stream)
        sys.stdout, sys.stderr = old_stdout, old_stderr


def run_update(selected_modules, do_webp, log_func):
    """执行更新并返回可供界面汇总的结构化结果。"""
    result = {"success": [], "skipped": [], "failed": [], "details": []}

    def add_detail(title, output):
        if output.strip():
            result["details"].append((title, output.strip()))

    if do_webp:
        if not HAS_PILLOW:
            result["failed"].append(("图片转 WebP", "缺少 Pillow 依赖"))
            log_func("[FAIL] 图片转 WebP：缺少 Pillow 依赖")
        else:
            for folder_name in ["images", "icons"]:
                details = []
                try:
                    count = convert_images_to_webp(
                        os.path.join(PROJECT_DIR, folder_name), log_func=details.append
                    )
                    add_detail(f"图片转 WebP / {folder_name}", "\n".join(details))
                    result["success"].append((f"图片转 WebP / {folder_name}", f"转换 {count} 张"))
                    log_func(f"[OK] 图片转 WebP / {folder_name}：转换 {count} 张")
                except Exception as exc:
                    result["failed"].append((f"图片转 WebP / {folder_name}", str(exc)))
                    log_func(f"[FAIL] 图片转 WebP / {folder_name}：{exc}")

    if not selected_modules:
        return result

    gen_path = os.path.join(BASE_DIR, "generate_all.py")
    if not os.path.exists(gen_path):
        result["failed"].append(("数据生成器", "找不到 generate_all.py"))
        log_func("[FAIL] 数据生成器：找不到 generate_all.py")
        return result

    sys.path.insert(0, BASE_DIR)
    try:
        import generate_all
        import openpyxl
        xlsx_path = os.path.join(PROJECT_DIR, "_data", "data.xlsx")
        try:
            wb = openpyxl.load_workbook(xlsx_path, data_only=True)
        except Exception as exc:
            result["failed"].append(("读取 data.xlsx", str(exc)))
            log_func(f"[FAIL] 读取 data.xlsx：{exc}")
            return result

        try:
            sheets = wb.sheetnames
            # Detail IDs, cover images and translation flags also feed the timeline.
            archives = {"songs", "lives", "discography_releases", "programs", "interview"}
            if "timeline" in sheets and "timeline" not in selected_modules and archives.intersection(selected_modules):
                selected_modules = [*selected_modules, "timeline"]
            for mod_id in selected_modules:
                label = MODULE_NAMES.get(mod_id, mod_id)

                def generate_module():
                    if mod_id == "announcements" and "announcements" in sheets:
                        return f"announcements.js · {generate_all.generate_announcements(wb)} 条公告"
                    if mod_id == "something_new" and "something_new" in sheets:
                        return f"something-new.js · {generate_all.generate_something_new(wb)} 条最新收录"
                    if mod_id == "songs" and "songs" in sheets:
                        return f"songs/data.js · {generate_all.generate_songs(wb)} 首歌曲"
                    if mod_id == "lives" and "lives" in sheets:
                        count, mc = generate_all.generate_live(wb)
                        return f"live/data.js · {count} 场演唱会" + (f" · {mc} 个 MC" if mc else "")
                    if mod_id == "timeline" and "timeline" in sheets:
                        # 自检时生成目录是临时目录，图片仍在项目中。
                        return f"timeline/data.js · {generate_all.generate_timeline(wb, media_root=PROJECT_DIR)} 条事件"
                    if mod_id == "gallery_images" and "gallery_images" in sheets:
                        return f"gallery/data.js · {generate_all.generate_gallery(wb)} 张图片"
                    if mod_id == "interview" and "interview" in sheets:
                        return f"interview/data.js · {generate_all.generate_interview(wb)} 篇访谈"
                    if mod_id == "discography_releases" and "discography_releases" in sheets:
                        return f"discography/data.js · {generate_all.generate_discography(wb)} 张发行作品"
                    if mod_id == "programs" and "programs" in sheets:
                        return f"programs/data.js · {generate_all.generate_programs(wb)} 期节目"
                    return None

                try:
                    summary, output = capture_output(generate_module)
                    add_detail(label, output)
                    if summary is None:
                        result["skipped"].append((label, "缺少对应 sheet"))
                        log_func(f"[SKIP] {label}：缺少对应 sheet")
                    else:
                        result["success"].append((label, summary))
                        log_func(f"[OK] {label}：{summary}")
                except CapturedOperationError as exc:
                    add_detail(label, exc.output)
                    result["failed"].append((label, str(exc.cause)))
                    log_func(f"[FAIL] {label}：{exc.cause}")

            try:
                search_summary, output = capture_output(lambda: generate_all.generate_search_indexes(wb))
                add_detail("全局搜索", output)
                search_count, body_count = search_summary
                summary = f"search-index.js · {search_count} 条索引 · {body_count} 条正文"
                result["success"].append(("全局搜索", summary))
                log_func(f"[OK] 全局搜索：{summary}")
                result["success"].append(("Upcoming", "upcoming/events.js 已更新"))
                log_func("[OK] Upcoming：upcoming/events.js 已更新")
            except CapturedOperationError as exc:
                add_detail("全局搜索", exc.output)
                result["failed"].append(("全局搜索", str(exc.cause)))
                log_func(f"[FAIL] 全局搜索：{exc.cause}")

            try:
                version, output = capture_output(lambda: generate_all.inject_version(log_func))
                add_detail("版本号注入", output)
                result["success"].append(("版本号注入", f"v={version}"))
                log_func(f"[OK] 版本号注入：v={version}")
            except Exception as exc:
                result["failed"].append(("版本号注入", str(exc)))
                log_func(f"[FAIL] 版本号注入：{exc}")
        finally:
            wb.close()
    finally:
        sys.path.remove(BASE_DIR)

    return result


class App:
    def __init__(self, root):
        self.root = root
        self.root.protocol('WM_DELETE_WINDOW', self.close)
        root.title(" wijipedia 工作流工具")
        root.geometry("900x820")
        root.minsize(800, 680)
        root.resizable(True, True)
        root.configure(bg="#0d0d0d")
        self.action_buttons = []
        self.operation_running = False
        self.retry_operation = None
        self.retry_step_label = ""

        # 标题
        header = tk.Label(
            root, text=" wijipedia 工作流工具",
            font=("Microsoft YaHei", 14, "bold"),
            fg="#ff4d4d", bg="#0d0d0d",
        )
        header.pack(pady=(16, 4))

        sub = tk.Label(
            root, text="同步 → 体检、备份、生成与构建 → 提交发布",
            font=("Microsoft YaHei", 9),
            fg="#666", bg="#0d0d0d",
        )
        sub.pack(pady=(0, 12))

        # 数据源状态
        self.modules = discover_sheets()
        data_status = "data.xlsx + lyrics.xlsx" if self.modules else "未找到 _data/data.xlsx"
        tk.Label(root, text=data_status, font=("Microsoft YaHei", 9),
                 fg="#777" if self.modules else "#ff8080", bg="#0d0d0d").pack(pady=(0, 8))

        # 日常工作流：三个步骤按真实使用顺序排列。
        workflow_frame = tk.LabelFrame(
            root, text=" 日常工作流 ", font=("Microsoft YaHei", 9, "bold"),
            fg="#aaa", bg="#0d0d0d", bd=1, relief="solid",
            highlightbackground="#2a2a2a",
        )
        workflow_frame.pack(fill="x", padx=24, pady=(4, 14))
        workflow_buttons = tk.Frame(workflow_frame, bg="#0d0d0d")
        workflow_buttons.pack(fill="x", padx=10, pady=(10, 5))

        self.btn_start_work = tk.Button(
            workflow_buttons, text="① 同步项目", command=self.start_work,
            font=("Microsoft YaHei", 10, "bold"), fg="#ddd", bg="#202830",
            relief="flat", padx=18, pady=9, cursor="hand2",
            activebackground="#2d3a46", activeforeground="#fff",
        )
        self.btn_start_work.pack(side="left", expand=True, fill="x", padx=(0, 5))

        self.btn_maintain_update = tk.Button(
            workflow_buttons, text="② 完整更新并预览", command=self.complete_maintenance,
            font=("Microsoft YaHei", 10, "bold"), fg="#fff", bg="#a83338",
            relief="flat", padx=18, pady=9, cursor="hand2",
            activebackground="#cc454b", activeforeground="#fff",
        )
        self.btn_maintain_update.pack(side="left", expand=True, fill="x", padx=5)

        self.btn_finish_work = tk.Button(
            workflow_buttons, text="③ 提交并发布", command=self.finish_work,
            font=("Microsoft YaHei", 10, "bold"), fg="#fff", bg="#682529",
            relief="flat", padx=18, pady=9, cursor="hand2",
            activebackground="#c43a3a", activeforeground="#fff",
        )
        self.btn_finish_work.pack(side="left", expand=True, fill="x", padx=(5, 0))

        workflow_hints = tk.Frame(workflow_frame, bg="#0d0d0d")
        workflow_hints.pack(fill="x", padx=10, pady=(0, 5))
        for column, hint_text in enumerate((
            "拉取 main 与 deploy",
            "备份 · 体检 · 生成 · 构建 · 预览",
            "推送源码与 deploy",
        )):
            workflow_hints.grid_columnconfigure(column, weight=1, uniform="workflow")
            tk.Label(
                workflow_hints, text=hint_text, font=("Microsoft YaHei", 8),
                fg="#666", bg="#0d0d0d",
            ).grid(row=0, column=column, sticky="ew", padx=5)

        self.btn_retry_work = tk.Button(
            workflow_frame, text="重试失败步骤及后续", command=self.retry_workflow,
            font=("Microsoft YaHei", 9, "bold"), fg="#777", bg="#171717",
            relief="flat", padx=18, pady=7, cursor="hand2", state="disabled",
            activebackground="#3a3020", activeforeground="#fff",
            disabledforeground="#555",
        )
        self.btn_retry_work.pack(fill="x", padx=10, pady=(5, 5))
        self.action_buttons.extend((self.btn_start_work, self.btn_maintain_update, self.btn_finish_work, self.btn_retry_work))

        # 低频维护操作独立放置，避免与三步主流程混淆。
        tools_frame = tk.LabelFrame(
            root, text=" 维护工具 ", font=("Microsoft YaHei", 9, "bold"),
            fg="#999", bg="#0d0d0d", bd=1, relief="solid",
            highlightbackground="#242424",
        )
        tools_frame.pack(fill="x", padx=24, pady=(0, 14))
        tools_grid = tk.Frame(tools_frame, bg="#0d0d0d")
        tools_grid.pack(fill="x", padx=10, pady=10)
        for column in range(3):
            tools_grid.grid_columnconfigure(column, weight=1, uniform="tools")

        btn_check = tk.Button(
            tools_grid, text="项目体检", command=self.project_check,
            font=("Microsoft YaHei", 9, "bold"), fg="#d9d9dc", bg="#20252a",
            relief="flat", padx=12, pady=7, cursor="hand2",
            activebackground="#303840", activeforeground="#fff",
        )
        btn_check.grid(row=0, column=0, sticky="ew", padx=(0, 5), pady=(0, 7))
        self.action_buttons.append(btn_check)

        btn_report = tk.Button(
            tools_grid, text="查看变更报告", command=self.change_report,
            font=("Microsoft YaHei", 9, "bold"), fg="#d9d9dc", bg="#252329",
            relief="flat", padx=12, pady=7, cursor="hand2",
            activebackground="#35313b", activeforeground="#fff",
        )
        btn_report.grid(row=0, column=1, sticky="ew", padx=5, pady=(0, 7))
        self.action_buttons.append(btn_report)

        btn_build = tk.Button(
            tools_grid, text="仅重新生成 data", command=self.update_all_data,
            font=("Microsoft YaHei", 9), fg="#bbb", bg="#1a1a1a",
            relief="flat", padx=12, pady=7, cursor="hand2",
            activebackground="#2a2a2a", activeforeground="#fff",
        )
        btn_build.grid(row=0, column=2, sticky="ew", padx=(5, 0), pady=(0, 7))
        self.action_buttons.append(btn_build)

        btn_webp = tk.Button(
            tools_grid, text="图片转 WebP", command=self.convert_webp,
            font=("Microsoft YaHei", 9), fg="#bbb", bg="#1a1a1a",
            relief="flat", padx=12, pady=7, cursor="hand2",
            activebackground="#2a2a2a", activeforeground="#fff",
        )
        btn_webp.grid(row=1, column=0, sticky="ew", padx=(0, 5))
        self.action_buttons.append(btn_webp)

        btn_scan = tk.Button(
            tools_grid, text="扫描图片写入画廊", command=self.scan_gallery,
            font=("Microsoft YaHei", 9), fg="#bbb", bg="#1a1a1a",
            relief="flat", padx=12, pady=7, cursor="hand2",
            activebackground="#2a2a2a", activeforeground="#fff",
        )
        btn_scan.grid(row=1, column=1, sticky="ew", padx=5)
        self.action_buttons.append(btn_scan)

        btn_preview = tk.Button(
            tools_grid, text="打开本地预览", command=self.open_preview,
            font=("Microsoft YaHei", 9), fg="#bbb", bg="#1a1a1a",
            relief="flat", padx=12, pady=7, cursor="hand2",
            activebackground="#2a2a2a", activeforeground="#fff",
        )
        btn_preview.grid(row=1, column=2, sticky="ew", padx=(5, 0))
        self.action_buttons.append(btn_preview)

        btn_rename = tk.Button(
            tools_grid, text="图片批量重命名", command=lambda: RenameDialog(self.root),
            font=("Microsoft YaHei", 9), fg="#bbb", bg="#1a1a1a",
            relief="flat", padx=12, pady=7, cursor="hand2",
            activebackground="#2a2a2a", activeforeground="#fff",
        )
        btn_rename.grid(row=2, column=0, sticky="ew", padx=(0, 5), pady=(7, 0))
        self.action_buttons.append(btn_rename)

        btn_gallery_tags = tk.Button(
            tools_grid, text="看图填标签", command=self.open_gallery_editor,
            font=("Microsoft YaHei", 9), fg="#ddd", bg="#1a1a1a",
            relief="flat", padx=12, pady=7, cursor="hand2",
            activebackground="#2a2a2a", activeforeground="#fff",
        )
        btn_gallery_tags.grid(row=2, column=1, sticky="ew", padx=5, pady=(7, 0))
        self.action_buttons.append(btn_gallery_tags)

        # 运行状态与折叠的详细日志
        status_frame = tk.Frame(root, bg="#141414", highlightthickness=1, highlightbackground="#2a2a2a")
        status_frame.pack(fill="x", padx=24, pady=(0, 12))
        self.status_var = tk.StringVar(value="就绪 · 等待操作")
        self.status_label = tk.Label(
            status_frame, textvariable=self.status_var, anchor="w",
            font=("Microsoft YaHei", 9, "bold"), fg="#aaa", bg="#141414", padx=12, pady=8,
        )
        self.status_label.pack(side="left", fill="x", expand=True)
        self.detail_button = tk.Button(
            status_frame, text="查看详细日志", command=self.show_details,
            font=("Microsoft YaHei", 8), fg="#aaa", bg="#202020", relief="flat",
            padx=10, pady=4, state="disabled", cursor="hand2",
            activebackground="#2a2a2a", activeforeground="#fff",
        )
        self.detail_button.pack(side="right", padx=6, pady=4)
        self.last_result = None

        # 输出日志
        log_frame = tk.Frame(root, bg="#0d0d0d")
        log_frame.pack(fill="both", expand=True, padx=24, pady=(0, 16))
        tk.Label(log_frame, text="运行日志", anchor="w", font=("Microsoft YaHei", 9),
                 fg="#999", bg="#0d0d0d").pack(fill="x", pady=(0, 5))
        output_frame = tk.Frame(log_frame, bg="#141414")
        output_frame.pack(fill="both", expand=True)
        scrollbar = tk.Scrollbar(output_frame, relief="flat")
        scrollbar.pack(side="right", fill="y")
        self.output = tk.Text(
            output_frame, height=20, font=("Consolas", 9),
            bg="#141414", fg="#aaa",
            relief="flat", padx=10, pady=8,
            highlightthickness=1, highlightcolor="#2a2a2a", highlightbackground="#2a2a2a",
            yscrollcommand=scrollbar.set,
        )
        self.output.pack(side="left", fill="both", expand=True)
        scrollbar.config(command=self.output.yview)
        self.output.tag_configure("success", foreground="#8fcf8f")
        self.output.tag_configure("warning", foreground="#e8c778")
        self.output.tag_configure("error", foreground="#ff8080")
        self.output.tag_configure("detail", foreground="#777")
        self.output.insert("end", "就绪。\n")

    def set_busy(self, busy):
        self.operation_running = busy
        for button in self.action_buttons:
            retry_unavailable = button is self.btn_retry_work and self.retry_operation is None
            state = "disabled" if busy or retry_unavailable else "normal"
            button.config(state=state)

    def clear_retry(self):
        self.retry_operation = None
        self.retry_step_label = ""
        self.btn_retry_work.config(
            text="重试失败步骤及后续", state="disabled", fg="#777", bg="#171717"
        )

    def run_background(self, title, operation, clear_retry=True):
        if self.operation_running:
            return
        if clear_retry:
            self.clear_retry()
        self._start_log(title + "\n")
        self.set_busy(True)

        def thread_log(message, tag=None):
            self.root.after(0, lambda m=message, t=tag: self.log(m, t))

        def worker():
            try:
                message = operation(thread_log)
            except SelfUpdateRequired:
                self.root.after(0, self.launch_self_update)
            except Exception as exc:
                self.root.after(0, lambda error=exc: self.workflow_failed(error))
            else:
                self.root.after(0, lambda result=message: self.workflow_succeeded(result))

        threading.Thread(target=worker, daemon=True).start()

    def launch_self_update(self):
        try:
            script_path = create_self_update_helper()
            creationflags = subprocess.CREATE_NO_WINDOW if os.name == "nt" else 0
            subprocess.Popen(
                (
                    "powershell.exe", "-NoProfile", "-ExecutionPolicy", "Bypass",
                    "-WindowStyle", "Hidden", "-File", script_path,
                ),
                cwd=PROJECT_DIR,
                creationflags=creationflags,
            )
        except Exception as exc:
            self.workflow_failed(f"无法启动自更新助手：{exc}")
            return
        self.status_var.set("检测到工具更新 · 正在重启")
        self.status_label.config(fg="#e8c778")
        self.log("[INFO] 远端包含新版工作流工具，当前窗口将退出并自动重新打开。", "warning")
        self.root.after(500, self.root.destroy)

    def workflow_succeeded(self, message):
        self.clear_retry()
        self.set_busy(False)
        self.status_var.set("工作流执行成功")
        self.status_label.config(fg="#8fcf8f")
        self.log("=" * 50, "detail")
        self.log(f"[OK] {message}", "success")
        self.log("=" * 50, "detail")
        messagebox.showinfo("执行成功", message, parent=self.root)

    def workflow_failed(self, error):
        if isinstance(error, WorkflowStepError) and error.retry_operation:
            self.retry_operation = error.retry_operation
            self.retry_step_label = error.step_label
            self.btn_retry_work.config(
                text=f"重试：{error.step_label}及后续",
                fg="#f0c879", bg="#3a3020",
            )
        self.set_busy(False)
        self.status_var.set("工作流执行失败")
        self.status_label.config(fg="#ff8080")
        self.log("=" * 50, "detail")
        self.log(f"[FAIL] {error}", "error")
        if self.retry_operation:
            self.log(f"[INFO] 可点击「重试：{self.retry_step_label}及后续」继续，无需重复已完成步骤。", "warning")
        self.log("=" * 50, "detail")
        messagebox.showerror("执行失败", str(error), parent=self.root)

    def retry_workflow(self):
        if self.operation_running or self.retry_operation is None:
            return
        operation = self.retry_operation
        label = self.retry_step_label
        self.run_background(
            f"从失败步骤继续：{label}…",
            operation,
            clear_retry=False,
        )

    def start_work(self):
        self.run_background("开始工作：同步 Git…", run_start_workflow)

    def project_check(self):
        self.run_background("项目体检：检查数据、引用与资源…", run_project_check)

    def complete_maintenance(self):
        self.run_background("完整更新：备份、体检、生成、构建、报告与预览…", run_complete_maintenance)

    def open_preview(self):
        self.run_background("正在打开本地预览…", open_local_preview)

    def change_report(self):
        self.run_background("内容变更报告：对比当前内容与 Git HEAD…", run_change_report)

    def finish_work(self):
        if self.operation_running:
            return
        try:
            has_changes = bool(git_status())
        except Exception as exc:
            messagebox.showerror("无法读取 Git 状态", str(exc), parent=self.root)
            return
        if has_changes:
            commit_message = simpledialog.askstring(
                "提交说明",
                "请输入本次 git commit 的说明：",
                parent=self.root,
            )
            if commit_message is None:
                return
            commit_message = commit_message.strip()
            if not commit_message:
                messagebox.showwarning("缺少提交说明", "提交说明不能为空。", parent=self.root)
                return
        else:
            commit_message = "同步发布"
        self.run_background(
            "结束工作：提交 main 并生成 deploy…",
            lambda log_func: run_finish_workflow(commit_message, log_func),
        )

    def log(self, msg, tag=None):
        if tag is None:
            tag = "success" if msg.startswith("[OK]") else "error" if msg.startswith("[FAIL]") else "warning" if msg.startswith("[SKIP]") else None
        self.output.insert("end", msg + "\n", tag)
        self.output.see("end")
        self.root.update()

    def _start_log(self, title):
        self.output.delete("1.0", "end")
        self.last_result = None
        self.detail_button.config(text="查看详细日志", state="disabled")
        self.status_var.set("正在运行…")
        self.status_label.config(fg="#e8c778")
        self.log(title + "\n")

    def finish_run(self, result, success_message):
        self.last_result = result
        success_count = len(result["success"])
        skipped_count = len(result["skipped"])
        failed_count = len(result["failed"])
        self.log("=" * 50, "detail")
        if result["details"]:
            self.detail_button.config(state="normal")
            self.log(f"[INFO] 已折叠 {len(result['details'])} 组附加日志，可点击右上角「查看详细日志」。", "detail")
        if failed_count:
            self.status_var.set(f"更新未完成 · 成功 {success_count} · 失败 {failed_count}")
            self.status_label.config(fg="#ff8080")
            self.log(f"[FAIL] 更新未完成：成功 {success_count} 项，失败 {failed_count} 项。", "error")
            for label, reason in result["failed"]:
                self.log(f"  - {label}：{reason}", "error")
        else:
            self.status_var.set(f"更新成功 · 已完成 {success_count} 项" + (f" · 跳过 {skipped_count} 项" if skipped_count else ""))
            self.status_label.config(fg="#8fcf8f")
            self.log(f"[OK] {success_message}（共 {success_count} 项）", "success")
        if skipped_count:
            for label, reason in result["skipped"]:
                self.log(f"  - {label}：{reason}", "warning")
        self.log("=" * 50, "detail")

    def show_details(self):
        if not self.last_result or not self.last_result["details"]:
            return
        self.log("\n----- 详细日志 -----", "detail")
        for title, output in self.last_result["details"]:
            self.log(f"[{title}]", "detail")
            for line in output.splitlines():
                self.log("  " + line, "detail")
        self.detail_button.config(text="已显示详细日志", state="disabled")

    def update_all_data(self):
        if not self.modules:
            messagebox.showwarning("无法更新", "未找到 _data/data.xlsx 或可用数据分页。")
            return
        self._start_log("开始更新所有 data...\n")

        try:
            result = run_update([m["id"] for m in self.modules], False, self.log)
        except Exception as e:
            result = {"success": [], "skipped": [], "failed": [("更新程序", str(e))], "details": []}
        self.finish_run(result, "所有 data 已更新，请刷新浏览器查看变化。")

    def convert_webp(self):
        if not HAS_PILLOW:
            messagebox.showwarning("无法转换", "缺少 Pillow，请先安装 Pillow。")
            return
        self._start_log("开始把图片转为 WebP...\n")
        try:
            result = run_update([], True, self.log)
        except Exception as e:
            result = {"success": [], "skipped": [], "failed": [("图片转 WebP", str(e))], "details": []}
        self.finish_run(result, "WebP 转换已完成。")

    def close(self):
        editor = getattr(self, 'gallery_editor', None)
        if editor is not None and editor.winfo_exists():
            editor.close(on_closed=self.root.destroy)
        else:
            self.root.destroy()

    def open_gallery_editor(self):
        existing = getattr(self, 'gallery_editor', None)
        if existing is not None and existing.winfo_exists():
            existing.deiconify()
            existing.lift()
            return
        self.gallery_editor = GalleryEditor(self.root, PROJECT_DIR)

    def scan_gallery(self):
        self._start_log("开始把所有图片写入画廊...\n")
        try:
            sys.path.insert(0, BASE_DIR)
            import generate_all
            try:
                n = generate_all.scan_gallery_images(log_func=self.log)
                self.log("=" * 50)
                if n > 0:
                    self.log(f"  新增 {n} 张图片，已写入 gallery_images sheet。")
                    self.log("  接下来请点击「更新所有 data」来生成新的 gallery/data.js。")
                else:
                    self.log("  无新增图片。")
                self.log("=" * 50)
            finally:
                sys.path.remove(BASE_DIR)
        except Exception as e:
            self.log(f"[FAIL] 执行出错: {e}")


def main():
    if '--check-project' in sys.argv:
        report = maintenance.check_project(PROJECT_DIR)
        output = Path(PROJECT_DIR) / '_reports' / 'project-check-exe.txt'
        output.parent.mkdir(exist_ok=True)
        output.write_text(maintenance.format_check_report(report), encoding='utf-8')
        if report.errors:
            raise SystemExit(1)
        return
    if "--smoke-test-gallery-editor" in sys.argv:
        from gallery_editor import smoke_test
        smoke_test()
        (Path(PROJECT_DIR) / "exe-gallery-editor-test.log").write_text(
            "PASS: gallery editor thumbnail, preview, tag selection, inheritance, save-next, filtering, workbook persistence and continuous scrolling through 100 images with bounded thumbnail cache.\n",
            encoding="utf-8")
        return
    if "--smoke-test-gallery" in sys.argv:
        import tempfile
        import openpyxl
        import generate_all
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            (root / "images" / "excluded").mkdir(parents=True)
            for name in ("old.png", "new.png", "excluded/hidden.png"):
                Image.new("RGB", (8, 8), "red").save(root / "images" / name)
            workbook = openpyxl.Workbook()
            sheet = workbook.active
            sheet.title = "gallery_images"
            sheet.append(["filename", "tags"])
            sheet.append(["images/OLD.png", "人物:高尾奏音, 类型:合照"])
            source = root / "data.xlsx"
            workbook.save(source)
            workbook.close()
            generate_all.ROOT = folder
            generate_all.XLSX_PATH = str(source)
            generate_all.OUTPUTS["gallery"] = str(root / "data.js")
            assert generate_all.scan_gallery_images(lambda _: None) == 1
            first_scan = source.read_bytes()
            assert generate_all.scan_gallery_images(lambda _: None) == 0
            assert source.read_bytes() == first_scan
            workbook = openpyxl.load_workbook(source)
            assert workbook["gallery_images"].max_row == 3
            assert workbook["gallery_images"]["B2"].value == "人物:高尾奏音, 类型:合照"
            # 模拟手工误填重复行，生成端依然只输出唯一图片。
            workbook["gallery_images"].append(["../images/old.png", "类型:访谈"])
            for _ in range(2):
                assert generate_all.generate_gallery(workbook) == 2
                output = (root / "data.js").read_text(encoding="utf-8")
                assert output.count("filename:") == 2
                assert "高尾奏音" in output and "访谈" not in output
            workbook.close()
        (Path(PROJECT_DIR) / "exe-gallery-test.log").write_text(
            "PASS: repeated scan adds no duplicates; manual tags preserved; subfolders excluded; repeated generation stays unique.\n",
            encoding="utf-8")
        return
    if "--smoke-test-rename" in sys.argv:
        import tempfile
        import time
        from types import SimpleNamespace
        from image_renamer import make_plan, execute
        root = TkinterDnD.Tk()
        root.withdraw()
        dialog = RenameDialog(root)
        dialog.withdraw()
        with tempfile.TemporaryDirectory() as folder:
            paths = [Path(folder) / "原图 2.jpg", Path(folder) / "原图 1.PNG"]
            for path in paths:
                Image.new('RGB', (40, 20), 'red').save(path)
            dialog.drop(SimpleNamespace(data=tk._join([str(path) for path in paths])))
            dialog.prefix.set("20240411邦tv212")
            root.update_idletasks()
            assert len(dialog.plan) == 2
            assert dialog.convert_webp.get() is True
            dialog.run()
            deadline = time.monotonic() + 30
            while dialog.busy and time.monotonic() < deadline:
                root.update()
                time.sleep(0.02)
            assert not dialog.busy, 'WebP conversion timeout'
            assert len(dialog.created_webp) == 2
            assert not (Path(folder) / "20240411邦tv212-01.PNG").exists()
            assert (Path(folder) / "20240411邦tv212-01.webp").is_file()
            assert not dialog.undo_plan
            assert all(path.suffix == '.webp' and path.is_file() for path in dialog.paths)
            dialog.clear()
            for path in paths:
                Image.new('RGB', (40, 20), 'red').save(path)
            dialog.add(paths)
            dialog.convert_webp.set(False)
            dialog.prefix.set('只重命名')
            dialog.run()
            assert not dialog.busy
            assert not (Path(folder) / '只重命名-01.webp').exists()
            dialog.undo()
        dialog.destroy()
        root.destroy()
        Path(PROJECT_DIR, "_build", "rename-smoke-ok.txt").write_text("OK", encoding="utf-8")
        return
    if "--smoke-test-full-update" in sys.argv:
        # Exercise the frozen generator AND the frozen publication manifest.
        # This uses the same workflow as the GUI; only opening a browser is skipped.
        required = {"statistics.js", "statistics.css"}
        if not required.issubset(build_site.PAGE_FILES.get("programs", ())):
            raise RuntimeError("exe 的发布清单缺少节目统计资源，请重新打包。")
        lines = []
        result = maintenance.run_full_update(PROJECT_DIR, lines.append)
        if "节目档案" not in result["generated"]:
            raise RuntimeError("完整更新未生成节目档案数据。")
        for name in required:
            target = Path(PROJECT_DIR) / "dist" / "programs" / name
            source = Path(PROJECT_DIR) / "programs" / name
            if not target.is_file() or target.read_bytes() != source.read_bytes():
                raise RuntimeError(f"发布目录的节目统计资源缺失或不是最新版本：{name}")
        build_site.validate_public_tree(Path(PROJECT_DIR) / "dist")
        lines.append(f"OK: 完整更新与发布清单自检通过，{result['build'][0]} 个公开文件。")
        (Path(PROJECT_DIR) / "exe-full-update-test.log").write_text("\n".join(lines), encoding="utf-8")
        return
    if "--smoke-test-update" in sys.argv:
        import json
        import shutil
        import tempfile
        import generate_all
        # 验证实际更新流程，但把生成文件和版本注入放到临时目录。
        with tempfile.TemporaryDirectory() as test_dir:
            generate_all.ROOT = test_dir
            theme = Path(test_dir) / "theme"
            theme.mkdir()
            shutil.copyfile(Path(PROJECT_DIR) / "theme/fonts.css", theme / "fonts.css")
            generate_all.OUTPUTS = {
                key: os.path.join(test_dir, os.path.relpath(path, PROJECT_DIR))
                for key, path in generate_all.OUTPUTS.items()
            }
            for path in generate_all.OUTPUTS.values():
                os.makedirs(os.path.dirname(path), exist_ok=True)
            modules = [m["id"] for m in discover_sheets()]
            if not modules:
                raise RuntimeError("无法读取 _data/data.xlsx 或未发现可更新的工作表")
            result = run_update(modules, False, lambda msg: None)
            for name in ("Ser.woff2", "Zh.woff2", "JaSer.woff2", "JaSans.woff2"):
                if not (theme / name).is_file():
                    raise RuntimeError(f"未生成 {name}：{result['failed']}")
            # 数据模块 + 全局搜索 + Upcoming + 版本号注入。
            if result["failed"] or len(result["success"]) != len(modules) + 3:
                raise RuntimeError(json.dumps(result, ensure_ascii=False))
            if "programs" in modules:
                with open(generate_all.OUTPUTS["programs"], encoding="utf-8") as file:
                    programs = json.loads(file.read().split(" = ", 1)[1].rstrip(";\n"))
                if not programs or any(not item["program_id"] for item in programs):
                    raise RuntimeError("节目档案生成不完整")
            with open(generate_all.OUTPUTS["timeline"], encoding="utf-8") as file:
                timeline_js = file.read()
            with open(generate_all.OUTPUTS["upcoming_events"], encoding="utf-8") as file:
                upcoming_events = json.loads(file.read().split(" = ", 1)[1].rstrip(";\n"))
            if "something_new" in modules:
                with open(generate_all.OUTPUTS["something_new"], encoding="utf-8") as file:
                    additions = json.loads(file.read().split(" = ", 1)[1].rstrip(";\n"))
                for entry in additions:
                    if "update_note" not in entry:
                        raise RuntimeError("最新收录缺少更新说明字段")
                    if entry["type"] == "timeline" and entry["href"].split("#timeline=")[-1] not in timeline_js:
                        raise RuntimeError("最新收录链接与时间线不匹配")
            if 'tag: "business"' in timeline_js:
                raise RuntimeError("时间线仍使用已迁移的 business 标签")
            for event in upcoming_events:
                if event["type"] in {"business", "business_mjc", "business_others"}:
                    raise RuntimeError("Upcoming 收录了不支持的工作行程标签")
                if event["type"] == "activity" and event["url"].split("=", 1)[1] not in timeline_js:
                    raise RuntimeError("Upcoming 活动链接与时间线不匹配")
            if any("--- Logging error ---" in output or "Traceback (most recent call last)" in output
                   for _, output in result["details"]):
                raise RuntimeError(json.dumps(result, ensure_ascii=False))
            with open(os.path.join(PROJECT_DIR, "exe-update-test.log"), "w", encoding="utf-8") as log:
                log.write(json.dumps(result, ensure_ascii=False, indent=2))
        return
    if "--smoke-test-nlp" in sys.argv:
        test_root = tk.Tk()
        test_root.withdraw()
        test_root.update_idletasks()
        test_root.destroy()
        sys.path.insert(0, BASE_DIR)
        try:
            import generate_all
            generate_all.require_lexicon_nlp()
            tokenizer = generate_all.Dictionary(dict="small").create()
            if not generate_all.japanese_lexicon_tokens("月明かりの世界を歩く", tokenizer):
                raise RuntimeError("日文分词未返回结果")
            if not generate_all.chinese_lexicon_tokens("月光照亮世界"):
                raise RuntimeError("中文分词未返回结果")
        finally:
            sys.path.remove(BASE_DIR)
        return

    root = TkinterDnD.Tk()
    App(root)
    root.mainloop()


if __name__ == "__main__":
    if any(flag in sys.argv for flag in ("--smoke-test-nlp", "--smoke-test-update", "--smoke-test-full-update", "--smoke-test-gallery", "--smoke-test-gallery-editor")):
        import traceback
        log_path = os.path.join(PROJECT_DIR, "exe-update-test.log" if "--smoke-test-update" in sys.argv else "exe-smoke-test.log")
        if "--smoke-test-full-update" in sys.argv:
            log_path = os.path.join(PROJECT_DIR, "exe-full-update-test.log")
        if "--smoke-test-gallery" in sys.argv:
            log_path = os.path.join(PROJECT_DIR, "exe-gallery-test.log")
        if "--smoke-test-gallery-editor" in sys.argv:
            log_path = os.path.join(PROJECT_DIR, "exe-gallery-editor-test.log")
        try:
            main()
        except Exception:
            with open(log_path, "w", encoding="utf-8") as log:
                log.write(traceback.format_exc())
            sys.exit(1)
        if "--smoke-test-nlp" in sys.argv:
            with open(log_path, "w", encoding="utf-8") as log:
                log.write("OK: Tk and NLP smoke test passed.\n")
    else:
        main()
