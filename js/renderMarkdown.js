/**
 * 统一 Markdown 标签渲染器
 * 用于处理 Python render_md_to_html 预渲染后的 HTML，应用项目自定义标签。
 *
 * 支持标签：
 *   [original]...[/original] → 原文标记（浅灰小字，可被"隐藏原文"按钮控制）
 *   [c1]...[/c1]、[c1+c2]...[/c1+c2] → 单色或多色渐变
 *   [br]                       → 空行
 *   [translation]              → 中日双栏分列标记（MC 模式专用）
 *
 * @param {string} html - 预渲染后的 HTML 字符串
 * @param {object} [options] - 可选配置
 * @param {string} [options.mode] - 模式: 'mc'（MC 双栏）或 'default'（默认）
 * @returns {string} 处理后的 HTML
 */
function renderMarkdown(html, options) {
  if (!html) return "";
  const mode = (options && options.mode) || "default";

  // 1. 归一化：移除包裹标签的独立 <p> 标签
  //    （当 md 中标签前后有空行时，render_md_to_html 会将其包入独立 <p>，
  //     导致后续正则替换产生无效 HTML，使样式失效）
  html = html.replace(/<p>\[original\]<\/p>/g, '[original]');
  html = html.replace(/<p>\[\/original\]<\/p>/g, '[/original]');
  html = html.replace(/<p>\[translation\]<\/p>/g, '[translation]');

  // 归一化：去除 [/original] 前后的行分隔 <br>
  // （当 [/original] 标签与相邻内容/图片之间只有单换行时，Python 预渲染会把该换行转成 <br>，
  //   但这不是 [br] 空行语义，需移除，避免图片等内容上方出现意外空行）
  html = html.replace(/<br>\[\/original\]/g, '[/original]');
  html = html.replace(/\[\/original\]<br>/g, '[/original]');

  // 2. [original]...[/original] → 原文标记
  //    跨段落时使用 <div> 包裹，避免 <span> 嵌套 <p> 产生无效 HTML
  //    浏览器解析无效 HTML 时会进行不可预测的 DOM 重构，导致图片等后续内容被误包入 .md-original
  html = html.replace(/\[original\]([\s\S]*?)\[\/original\]/g, function(match, content) {
    if (/<p>|<\/p>/.test(content)) {
      return '<div class="md-original" lang="ja">' + content + '</div>';
    }
    return '<span class="md-original" lang="ja">' + content + '</span>';
  });

  // 3. 只接受 c 加数字，闭合标签须按相同顺序重复整个组合。
  html = html.replace(/\[(c\d+(?:\+c\d+)*)\](.+?)\[\/\1\]/g, renderMarkdownColor);

  // 4. [br] 空行
  html = html.replace(/\[br\]/g, '<br>');

  // 5. [translation] 中日双栏分列（仅 MC 模式）
  if (mode === "mc") {
    const parts = html.split("[translation]");
    const jp = parts[0] || "";
    const cn = parts.slice(1).join("[translation]") || "";
    if (cn.trim()) {
      return renderMcColumns(jp, cn);
    }
    return jp;
  }

  return html;
}

function renderMarkdownColor(match, key, content) {
  const colors = key.split("+");
  if (colors.length === 1) return '<span class="mc-' + key + '">' + content + '</span>';

  // 两色时留出两端的纯色区，短台词也能看清两种颜色。
  const stops = colors.map((color, i) => {
    const position = colors.length === 2 ? (i ? " 84%" : " 16%") : "";
    return "var(--mc-" + color + ", var(--mc-fallback))" + position;
  });
  return '<span class="mc-color-gradient" data-colors="' + colors.join(" ") +
    '" style="--mc-stops: ' + stops.join(", ") + '">' + content + '</span>';
}

// 先按手动空行分段，再逐行配对，避免一段缺译影响后续段落。
function renderMcColumns(jp, cn) {
  function splitLines(source) {
    const root = document.createElement("template");
    root.innerHTML = source;
    const content = root.content;
    // 预渲染的段落和标题也构成行边界。保留标题本身及行内样式。
    content.querySelectorAll("p,h1,h2,h3,h4,h5,h6").forEach(block => {
      block.before(document.createElement("br"));
      block.after(document.createElement("br"));
    });
    const groups = [[]];
    const range = document.createRange();
    range.selectNodeContents(content);
    function saveLine() {
      const fragment = range.cloneContents();
      if (fragment.textContent.trim() || fragment.querySelector("img,hr")) {
        groups[groups.length - 1].push(fragment);
      }
    }
    content.querySelectorAll("br,.manual-br").forEach(separator => {
      range.setEndBefore(separator);
      saveLine();
      if (separator.classList.contains("manual-br")) groups.push([]);
      range.setStartAfter(separator);
    });
    range.setEnd(content, content.childNodes.length);
    saveLine();
    return groups;
  }

  const left = splitLines(jp);
  const right = splitLines(cn);
  const grid = document.createElement("div");
  grid.className = "mc-columns";
  function addCell(lang, line) {
    const cell = document.createElement("div");
    cell.className = "mc-col mc-col-" + lang;
    cell.lang = lang === "jp" ? "ja" : "zh-CN";
    if (line) cell.append(line);
    grid.append(cell);
  }
  for (let i = 0; i < Math.max(left.length, right.length); i++) {
    if (i) {
      const space = document.createElement("div");
      space.className = "manual-br";
      grid.append(space);
    }
    const a = left[i] || [];
    const b = right[i] || [];
    for (let j = 0; j < Math.max(a.length, b.length); j++) {
      addCell("jp", a[j]);
      addCell("cn", b[j]);
    }
  }
  return grid.outerHTML;
}
