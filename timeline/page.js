(function () {
  // ===== 生成星空背景 =====
  function generateStardust(elementId, count, colorPalette) {
    const el = document.getElementById(elementId);
    if (!el) return;
    const shadows = [];
    for (let i = 0; i < count; i++) {
      const x = (Math.random() * 100).toFixed(2);
      const y = (Math.random() * 100).toFixed(2);
      const color = colorPalette[Math.floor(Math.random() * colorPalette.length)];
      shadows.push(x + "vw " + y + "vh " + color);
    }
    el.style.boxShadow = shadows.join(", ");
  }

  // 幽暗底色系：白、红、蓝（低透明度）
  const stardustDim = [
    "rgba(255, 255, 255, 0.12)",
    "rgba(204, 41, 41, 0.15)",
    "rgba(80, 120, 180, 0.15)"
  ];
  // 高亮呼吸色系：白、红、金、蓝（较高透明度）
  const stardustBright = [
    "rgba(255, 255, 255, 0.7)",
    "rgba(230, 40, 40, 0.6)",
    "rgba(200, 160, 60, 0.55)",
    "rgba(120, 160, 220, 0.6)"
  ];

  generateStardust("stars-base", 160, stardustDim);
  generateStardust("stars-mid", 90, stardustDim);
  generateStardust("stars-blink-slow", 26, stardustBright);
  generateStardust("stars-blink-fast", 50, stardustBright);

  // 生成少量大颗“尖头十字”亮星（数量少，各自独立闪烁，几乎不占性能）
  (function generateBigStars(count) {
    const container = document.getElementById("stardustSparkles");
    if (!container) return;
    for (let i = 0; i < count; i++) {
      const s = document.createElement("span");
      s.className = "big-star";
      const size = (16 + Math.random() * 20).toFixed(1); // 16 ~ 36 px
      s.style.left = (Math.random() * 100).toFixed(2) + "vw";
      s.style.top = (Math.random() * 100).toFixed(2) + "vh";
      s.style.width = size + "px";
      s.style.height = size + "px";
      s.style.animationDuration = (3.5 + Math.random() * 4).toFixed(2) + "s";
      s.style.animationDelay = (Math.random() * 5).toFixed(2) + "s";
      container.appendChild(s);
    }
  })(11);

  const START_TOP = 9;

  const trackL = document.getElementById("trackLeft");
  const trackR = document.getElementById("trackRight");
  const ticksL = document.getElementById("ticksLeft");
  const ticksR = document.getElementById("ticksRight");
  const wrapper = document.getElementById("timelineWrapper");
  const futureDivider = document.createElement("div");
  futureDivider.id = "futureTimelineDivider";
  futureDivider.className = "future-divider";
  futureDivider.setAttribute("role", "separator");
  futureDivider.innerHTML = '<span class="future-divider-label"><span class="future-divider-spark" aria-hidden="true">✦</span> FUTURE <span class="future-divider-arrow" aria-hidden="true"></span></span>';
  futureDivider.hidden = true;
  wrapper.appendChild(futureDivider);

  const FM = ["JAN","FEB","MAR","APR","MAY","JUN","JUL","AUG","SEP","OCT","NOV","DEC"];

  function parseDate(dateStr) {
    // 支持 "2024/7/13 ~ 2024/7/14"，并兼容缓存中的旧连字符格式。
    const first = String(dateStr).match(/(\d{4})[/.\-](\d{1,2})[/.\-](\d{1,2})/);
    if (!first) return new Date(NaN);
    return new Date(Number(first[1]), Number(first[2]) - 1, Number(first[3]));
  }

  function todayStart() {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  }

  function isFutureDate(date) {
    return Number.isFinite(date.getTime()) && date > todayStart();
  }

  const YEAR_LABEL_GAP = 43; // 年份标签与月份刻度的间距（px），可自行调整

  // 生成月度刻度（统一短轴）+ 年份标签（每年第一个月份上方）
  // 左右轨共用同一个刻度位置，确保年份/月份完全对齐
  function generateMonthTicks(mergedMonthMap) {
    const sortedMonths = Object.keys(mergedMonthMap).sort((a, b) => mergedMonthMap[a].minTop - mergedMonthMap[b].minTop);
    let lastYear = null;

    sortedMonths.forEach((mk) => {
      const tickTop = mergedMonthMap[mk].minTop;
      const [y, m] = mk.split('-');
      const monthNum = parseInt(m);
      const year = parseInt(y);
      const label = FM[monthNum - 1];

      // 新年份：在第一个月份刻度上方插入年份标签（左右各一个）
      if (year !== lastYear) {
        lastYear = year;
        const yearTop = tickTop - YEAR_LABEL_GAP+4;
        ['left', 'right'].forEach(side => {
          const yl = document.createElement("div");
          yl.className = "year-label";
          yl.style.top = yearTop + "px";
          yl.textContent = String(year);
          yl.dataset.side = side;
          (side === 'left' ? ticksL : ticksR).appendChild(yl);
        });
      }

      // 左右各生成一个刻度，位置相同
      ['left', 'right'].forEach(side => {
        const t = document.createElement("div");
        t.className = "tick";
        t.style.top = tickTop + "px";
        t.dataset.side = side;
        if (side === 'left') {
          t.innerHTML = `<span class="tick-line"></span><span class="tick-label">${label}</span>`;
        } else {
          t.innerHTML = `<span class="tick-label">${label}</span><span class="tick-line"></span>`;
        }
        (side === 'left' ? ticksL : ticksR).appendChild(t);
      });
    });
  }

  // 票根类别统一使用文字、色系和同一笔触的线条图标。
  const TICKET_ICONS = {
    live: '<path d="M4 19V8l4-4h8l4 4v11M8 4v15m8-15v15M4 12h16"/>',
    music: '<path d="M9 18V5l11-2v13M9 9l11-2"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>',
    record: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2"/><path d="M12 3a9 9 0 0 1 9 9"/>',
    film: '<rect x="3" y="5" width="18" height="14" rx="1"/><path d="M8 5v14m8-14v14M3 9h5m-5 6h5m8-6h5m-5 6h5"/>',
    game: '<path d="M7 8h10a4 4 0 0 1 3.9 3.1l1 5a2 2 0 0 1-3.1 2l-2.3-1.8h-9L5.2 18a2 2 0 0 1-3.1-2l1-5A4 4 0 0 1 7 8Z"/><path d="M7 11v4m-2-2h4"/><circle cx="16" cy="12" r=".7" fill="currentColor" stroke="none"/><circle cx="18" cy="14" r=".7" fill="currentColor" stroke="none"/>',
    book: '<path d="M12 6c-2-1.5-5-2-9-1v14c4-1 7-.5 9 1.5 2-2 5-2.5 9-1.5V5c-4-1-7-.5-9 1Z"/><path d="M12 6v14.5"/>',
    screen: '<rect x="3" y="4" width="18" height="15" rx="2"/><path d="M8 22h8m-4-3v3"/>',
    ticket: '<path d="M3 7h18v4a2 2 0 0 0 0 4v4H3v-4a2 2 0 0 0 0-4V7Z"/><path d="M12 7v2m0 2v2m0 2v2"/>',
    person: '<circle cx="12" cy="8" r="3"/><path d="M5 20c0-4 3-6 7-6s7 2 7 6"/>',
    case: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 12h18m-10 0v2h2v-2"/>'
  };
  const TICKET_TYPES = {
    oml: { label: "单独Live", code: "LIVE", icon: "live", tone: "live" },
    bandori_fes: { label: "邦邦拼盘", code: "BanG Dream!", icon: "live", tone: "live" },
    fes: { label: "出演音乐节", code: "FES", icon: "live", tone: "live" },
    single: { label: "单曲发布", code: "SINGLE", icon: "music", tone: "music" },
    album: { label: "实体唱片", code: "RECORD", icon: "record", tone: "music" },
    anime: { label: "动画相关", code: "ANIME", icon: "film", tone: "anime" },
    game: { label: "游戏相关", code: "GAME", icon: "game", tone: "anime" },
    book: { label: "出版物", code: "BOOK", icon: "book", tone: "book" },
    program: { label: "节目出演", code: "PROGRAM", icon: "screen", tone: "offline" },
    offline: { label: "线下活动", code: "EVENT", icon: "ticket", tone: "offline" },
    private: { label: "私人行程", code: "PERSONAL", icon: "person", tone: "private" },
    business: { label: "工作行程", code: "WORK", icon: "case", tone: "business" },
    business_mjc: { label: "工作行程", code: "WORK", icon: "case", tone: "business" },
    business_others: { label: "工作行程", code: "WORK", icon: "case", tone: "business" },
    other: { label: "其他事件", code: "EVENT", icon: "ticket", tone: "neutral" }
  };
  // 筛选与搜索沿用票根同一套中文类别名称。
  const TAG_NAMES = Object.fromEntries(
    Object.entries(TICKET_TYPES)
      .filter(([tag]) => tag !== "other")
      .map(([tag, type]) => [tag, type.label])
  );

  // ===== 筛选器 =====
  const filterTags = document.getElementById("filterTags");
  const timelineSearchInput = document.getElementById("timelineSearchInput");
  const eventGroups = [];
  let activeFilters = new Set();
  let timelineSearchQuery = "";
  let activeFocus = "all";

  document.querySelectorAll(".focus-switch-button").forEach(button => {
    button.addEventListener("click", () => {
      activeFocus = button.dataset.focus;
      document.querySelectorAll(".focus-switch-button").forEach(option => {
        const selected = option === button;
        option.classList.toggle("active", selected);
        option.setAttribute("aria-pressed", String(selected));
      });
      wrapper.classList.toggle("focus-band", activeFocus === "organization");
      wrapper.classList.toggle("focus-nonrico", activeFocus === "personal");
      filterTags.classList.toggle("focus-band", activeFocus === "organization");
      filterTags.classList.toggle("focus-nonrico", activeFocus === "personal");
      filterTags.querySelectorAll(".tag-group .filter-chip[data-tag].active").forEach(chip => {
        if (activeFocus !== "all" && chip.dataset.category !== activeFocus) {
          activeFilters.delete(chip.dataset.tag);
        }
      });
      syncTagFilterUI();
      if (!calendarPanel.hidden) selectedCalendarDate = null;
      applyFilter();
    });
  });

  const timelineFilters = document.getElementById("timelineFilters");
  document.querySelectorAll(".filter-visibility-button").forEach(button => {
    button.addEventListener("click", () => {
      timelineFilters.hidden = button.dataset.filters === "hide";
      document.querySelectorAll(".filter-visibility-button").forEach(option => {
        const selected = option === button;
        option.classList.toggle("active", selected);
        option.setAttribute("aria-pressed", String(selected));
      });
    });
  });

  timelineSearchInput.addEventListener("input", function () {
    timelineSearchQuery = this.value.trim().toLocaleLowerCase();
    applyFilter();
  });

  // 生成 ALL 按钮
  filterTags.classList.add("timeline-tag-filters");
  const tagFilterHeading = document.createElement("div");
  tagFilterHeading.className = "tag-filter-heading";
  const tagFilterTitle = document.createElement("span");
  tagFilterTitle.textContent = "事件类别";
  tagFilterHeading.appendChild(tagFilterTitle);
  const allChip = document.createElement("button");
  allChip.className = "filter-chip active";
  allChip.type = "button";
  allChip.innerHTML = '<span class="diamond">&#9670;</span> ALL';
  allChip.addEventListener("click", () => {
    activeFilters.clear();
    syncTagFilterUI();
    applyFilter();
  });
  tagFilterHeading.appendChild(allChip);
  filterTags.appendChild(tagFilterHeading);

  const tagGroupGrid = document.createElement("div");
  tagGroupGrid.className = "tag-group-grid";
  const tagGroupChips = {};
  [["organization", "乐队", "左栏"], ["personal", "弄李", "右栏"]].forEach(([category, name, side]) => {
    const group = document.createElement("div");
    group.className = "tag-group tag-group-" + category;
    const heading = document.createElement("div");
    heading.className = "tag-group-heading";
    heading.innerHTML = `<strong>${name}</strong><span>${side}</span>`;
    const chips = document.createElement("div");
    chips.className = "tag-group-chips";
    group.append(heading, chips);
    tagGroupGrid.appendChild(group);
    tagGroupChips[category] = chips;
  });
  filterTags.appendChild(tagGroupGrid);

  // 生成筛选按钮
  // 工作行程在数据中保留细分标签，筛选仍共用一个按钮。
  const filterTagFor = tag => tag === "business_mjc" || tag === "business_others" ? "business" : tag;
  const availableTags = [...new Set((typeof timelineTagOptions !== "undefined" ? timelineTagOptions : Object.keys(TAG_NAMES)).map(filterTagFor))];
  const personalTags = new Set(["private", "business"]);
  const tagFamilies = [
    { label: "Live", tags: ["oml", "bandori_fes", "fes"] },
    { label: "音乐", tags: ["single", "album"] },
    { label: "动画相关", tags: ["anime", "game", "book"] },
    { label: "线上/线下活动", tags: ["program", "offline"] }
  ];
  const familyButtons = [];
  const familyContainers = new Map();
  tagGroupChips.organization.className = "tag-family-list";
  tagFamilies.forEach(family => {
    const tags = family.tags.filter(tag => availableTags.includes(tag));
    if (!tags.length) return;
    const row = document.createElement("div");
    row.className = "tag-family";
    const button = document.createElement("button");
    button.type = "button";
    button.className = "tag-family-button";
    button.textContent = family.label;
    button.setAttribute("aria-pressed", "false");
    const chips = document.createElement("div");
    chips.className = "tag-group-chips";
    row.append(button, chips);
    tagGroupChips.organization.appendChild(row);
    familyButtons.push({ button, tags });
    tags.forEach(tag => familyContainers.set(tag, chips));
    button.addEventListener("click", () => {
      const allSelected = tags.every(tag => activeFilters.has(tag));
      tags.forEach(tag => allSelected ? activeFilters.delete(tag) : activeFilters.add(tag));
      syncTagFilterUI();
      applyFilter();
    });
  });

  function syncTagFilterUI() {
    filterTags.querySelectorAll(".filter-chip[data-tag]").forEach(chip => {
      const selected = activeFilters.has(chip.dataset.tag);
      chip.classList.toggle("active", selected);
      chip.setAttribute("aria-pressed", String(selected));
    });
    familyButtons.forEach(({ button, tags }) => {
      const selectedCount = tags.filter(tag => activeFilters.has(tag)).length;
      button.classList.toggle("active", selectedCount === tags.length);
      button.classList.toggle("partial", selectedCount > 0 && selectedCount < tags.length);
      button.setAttribute("aria-pressed", selectedCount === 0 ? "false" : selectedCount === tags.length ? "true" : "mixed");
    });
    const allSelected = activeFilters.size === 0;
    allChip.classList.toggle("active", allSelected);
    allChip.setAttribute("aria-pressed", String(allSelected));
  }

  availableTags.forEach(tag => {
    const chip = document.createElement("button");
    chip.className = "filter-chip";
    chip.type = "button";
    chip.dataset.tag = tag;
    chip.dataset.category = personalTags.has(tag) ? "personal" : "organization";
    chip.innerHTML = '<span class="diamond">&#9670;</span> ' + (TAG_NAMES[tag] || tag);
    chip.setAttribute("aria-pressed", "false");
    chip.addEventListener("click", () => {
      if (activeFilters.has(tag)) activeFilters.delete(tag);
      else activeFilters.add(tag);
      syncTagFilterUI();
      applyFilter();
    });
    (chip.dataset.category === "personal" ? tagGroupChips.personal : familyContainers.get(tag) || tagGroupChips.organization).appendChild(chip);
  });

  function applyFilter(jumpToMatchingMonth = true) {
    eventGroups.forEach(g => {
      const focusMatches = activeFocus === "all" || g.dataset.category === activeFocus;
      const tagMatches = activeFilters.size === 0 || activeFilters.has(filterTagFor(g.dataset.tag));
      const textMatches = !timelineSearchQuery || g.dataset.search.includes(timelineSearchQuery);
      const yearMatches = activeYear === null || Number(g.dataset.year) === activeYear;
      const visible = focusMatches && tagMatches && textMatches && yearMatches;
      g.classList.toggle("hidden", !visible);
    });
    relayoutTimeline();
    if (!calendarPanel.hidden) {
      const records = visibleCalendarRecords();
      const monthStart = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth(), 1);
      const monthEnd = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 0);
      if (jumpToMatchingMonth && records.length && !records.some(record => record.start <= monthEnd && record.end >= monthStart)) {
        const latest = records.reduce((left, right) => left.end > right.end ? left : right);
        calendarMonth = new Date(latest.end.getFullYear(), latest.end.getMonth(), 1);
        selectedCalendarDate = null;
      }
      renderTimelineCalendar();
    }
  }

  // 创建事件
  timelineData.forEach((ev, idx) => {
    const isOrg = ev.category === "organization";
    const track = isOrg ? trackL : trackR;
    const d = parseDate(ev.date);
    const future = isFutureDate(d);

    const group = document.createElement("div");
    group.className = "event-group " + (isOrg ? "org" : "per");
    group.classList.toggle("is-future", future);
    group.dataset.dateKey = String(d.getTime());
    group.dataset.year = String(d.getFullYear());
    group.dataset.index = idx;
    group.dataset.category = ev.category;
    group.dataset.tag = ev.tag || "";
    group.dataset.search = [ev.title, ev.date, ev.description, ev.tag, TAG_NAMES[ev.tag] || ""]
      .join(" ").toLocaleLowerCase();

    const bubble = document.createElement("div");
    bubble.className = "bubble";
    bubble.setAttribute("role", "button");
    bubble.tabIndex = 0;
    const ticketType = TICKET_TYPES[ev.tag] || TICKET_TYPES.other;
    bubble.classList.add("ticket-" + ticketType.tone);
    bubble.innerHTML = `<div class="ticket-stub" aria-label="${ticketType.label}">
      <svg class="ticket-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${TICKET_ICONS[ticketType.icon]}</svg>
      <span class="ticket-label">${ticketType.label}</span><span class="ticket-code">${ticketType.code}</span>
    </div><div class="ticket-body"><div class="b-date">${ev.date}</div><div class="b-title">${ev.title}</div><span class="future-label" aria-label="未来事件">Coming Soon…</span></div>`;
    bubble.onclick = function () { openTimelineModal(idx); };
    bubble.onkeydown = function (event) {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        openTimelineModal(idx);
      }
    };

    const connector = document.createElement("div");
    connector.className = "connector";

    const spacer = document.createElement("div");
    spacer.className = "spacer";

    const eventWrap = document.createElement("div");
    eventWrap.className = "event-wrap";
    eventWrap.appendChild(connector);
    eventWrap.appendChild(bubble);
    eventWrap.appendChild(spacer);

    group.appendChild(eventWrap);
    track.appendChild(group);
    eventGroups.push(group);
  });

  // 相邻日期行及同一天的多条事件之间的固定间距。
  const MIN_GAP = 17;

  // ===== 模态框 =====
  const tlModalOverlay = document.getElementById("tlModalOverlay");
  const tlModalBody = document.getElementById("tlModalBody");
  const tlModalClose = document.getElementById("tlModalClose");
  let currentDetailIndex = -1;
  let detailOpener = null;
  let detailScroll = 0;
  const detailBack = () => document.querySelector(".detail-bar .detail-back") || tlModalClose;

  function highlightDetailSearch() {
    if (!timelineSearchQuery) return;
    let firstHit = null;
    tlModalBody.querySelectorAll('.tl-modal-desc,.tl-speech-bubble,.tl-translation-note,.tl-modal-title,.tl-modal-link strong').forEach(container => {
      const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT), nodes = [];
      while (walker.nextNode()) nodes.push(walker.currentNode);
      nodes.forEach(node => {
        const value = node.nodeValue, lower = value.toLocaleLowerCase();
        let start = 0, found = lower.indexOf(timelineSearchQuery);
        if (found < 0) return;
        const fragment = document.createDocumentFragment();
        while (found >= 0) {
          fragment.append(document.createTextNode(value.slice(start, found)));
          const mark = document.createElement('mark'); mark.className = 'tl-search-hit';
          mark.textContent = value.slice(found, found + timelineSearchQuery.length);
          fragment.append(mark); firstHit ||= mark;
          start = found + timelineSearchQuery.length;
          found = lower.indexOf(timelineSearchQuery, start);
        }
        fragment.append(document.createTextNode(value.slice(start))); node.replaceWith(fragment);
      });
    });
    if (firstHit) requestAnimationFrame(() => {
      if (firstHit.isConnected && tlModalOverlay.classList.contains('open')) firstHit.scrollIntoView({block:'center'});
    });
  }

  async function copyDetailLink(button) {
    try {
      if (navigator.clipboard && window.isSecureContext) await navigator.clipboard.writeText(window.location.href);
      else {
        const input = document.createElement('textarea'); input.value = window.location.href;
        input.style.cssText = 'position:fixed;opacity:0;width:1px;height:1px';
        tlModalBody.append(input); input.select();
        let copied;
        try { copied = document.execCommand('copy'); } finally { input.remove(); button.focus(); }
        if (!copied) throw new Error('copy failed');
      }
      button.textContent = '链接已复制';
    } catch (_) { button.textContent = '复制失败，请复制地址栏链接'; }
  }
  // Only explicit speaker labels create speech bubbles; unlabelled prose stays intact.
  function renderDescription(description) {
    description = description.replace(/^引用[|｜]/gm, '回复|');
    description = description.replace(/(佐佐木李子|高尾奏音)[①-⑳](?=[：:])/g, '$1');
    description = description.replace(/^点赞([|｜])(佐佐木李子|高尾奏音)[ \t]*(?=\r?$)/gm, '点赞$1$2：');
    const escapeDetail = value => String(value || '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    const people = {
      '佐佐木李子': { id: 'sasakirico' },
      '高尾奏音': { id: 'Kanon_Takao' }
    };
    const pattern = /^(?:(?:回复|点赞)[|｜])?(?:(\d{4}[./]\d{1,2}[./]\d{1,2})的)?(佐佐木李子|高尾奏音|李子→奏音|奏音→李子)[：:][ \t]*/gm;
    const matches = [...description.matchAll(pattern)];
    const prose = text => text.trim() ? `<section class="tl-editorial" aria-label="事件说明"><div class="tl-modal-desc">${text.trim().split(/\n\s*\n/).map(paragraph => `<p>${escapeDetail(paragraph).replace(/\n/g, '<br>')}</p>`).join('')}</div></section>` : '';
    if (!matches.length) return prose(description);
    let html = prose(description.slice(0, matches[0].index));
    matches.forEach((match, index) => {
      const name = match[2] === '李子→奏音' ? '佐佐木李子' : match[2] === '奏音→李子' ? '高尾奏音' : match[2];
      const person = people[name];
      const body = description.slice(match.index + match[0].length, matches[index + 1]?.index ?? description.length).trim();
      if (/^点赞[|｜]/.test(match[0])) {
        html += `<div class="tl-like"><img src="${window.bookImage('images/avatars/'+person.id+'.webp')}" alt="" width="22" height="22"><span>${name}</span><svg viewBox="0 0 24 24" width="13" height="13" aria-hidden="true"><path d="M12 21 3.4 12.5C-2 7 5.4-1 12 5.4 18.6-1 26 7 20.6 12.5Z"/></svg><span class="tl-like-label">已点赞</span>${body ? `<small>${escapeDetail(body).replace(/\n/g, '<br>')}</small>` : ''}</div>`;
        return;
      }
      const annotation = body.match(/\n(?:译注[：:]([\s\S]+)|(（原文[：:][^\n]*）))$/);
      const speech = annotation ? body.slice(0, annotation.index).trimEnd() : body;
      const note = [match[1], match[2].includes('→') ? match[2] : '', '译文'].filter(Boolean).join(' · ');
      const isReply = index > 0 && /^回复[|｜]/.test(match[0]);
      const hasReply = /^回复[|｜]/.test(matches[index + 1]?.[0] || '');
      html += `<article class="tl-speech${hasReply ? ' has-reply' : ''}${index > 0 && !isReply ? ' thread-start' : ''}"><img class="tl-speech-avatar" src="${window.bookImage('images/avatars/'+person.id+'.webp')}" alt="${name}" width="36" height="36"><div class="tl-speech-main"><header class="tl-speech-author"><strong>${name}</strong><a href="https://x.com/${person.id}" target="_blank" rel="noopener noreferrer">@${person.id}</a><small>${escapeDetail(note)}${isReply ? ' · 回复' : ''}</small></header><blockquote class="tl-speech-bubble">${escapeDetail(speech).replace(/\n/g, '<br>')}</blockquote>${annotation ? `<p class="tl-translation-note"><span>译注</span>${escapeDetail(annotation[1] || annotation[2]).replace(/\n/g, '<br>')}</p>` : ''}</div></article>`;
    });
    return html;
  }
  function interactionImageLabel(media) {
    if (media.type !== 'image') return '';
    let filename = String(media.src || '').split('/').pop().split(/[?#]/)[0];
    try { filename = decodeURIComponent(filename); } catch (_) { /* Keep literal filenames. */ }
    if (/-推特回复[^.]*\.(webp|png|jpe?g)$/i.test(filename)) return 'X 回复 · 译图';
    if (/-ins点赞[^.]*\.(webp|png|jpe?g)$/i.test(filename)) return 'Instagram · 点赞记录';
    if (/-ins(?:[-_\d][^.]*)?\.(webp|png|jpe?g)$/i.test(filename)) return 'Instagram · 互动记录';
    return '';
  }
  const detailNavigation = document.createElement('nav');
  detailNavigation.className = 'tl-detail-navigation';
  detailNavigation.setAttribute('aria-label', '切换事件');
  detailNavigation.innerHTML = '<button type="button" data-step="-1">← 上一条</button><span aria-live="polite"></span><button type="button" data-step="1">下一条 →</button>';
  tlModalBody.after(detailNavigation);

  function detailSequence() {
    const dates = new Map();
    eventGroups.filter(group => !group.classList.contains('hidden')).forEach(group => {
      const date = Number(group.dataset.dateKey);
      if (!dates.has(date)) dates.set(date, { organization: [], personal: [] });
      const side = group.dataset.category === 'organization' ? 'organization' : 'personal';
      dates.get(date)[side].push(Number(group.dataset.index));
    });
    const result = [];
    [...dates.keys()].sort((a, b) => sortReverse ? b - a : a - b).forEach(date => {
      const { organization, personal } = dates.get(date);
      organization.sort((a, b) => a - b);
      personal.sort((a, b) => a - b);
      // Follow the timeline's same-day rows, reading left then right.
      for (let i = 0; i < Math.max(organization.length, personal.length); i++) {
        if (organization[i] !== undefined) result.push(organization[i]);
        if (personal[i] !== undefined) result.push(personal[i]);
      }
    });
    return result;
  }

  function updateDetailNavigation() {
    const sequence = detailSequence();
    const position = sequence.indexOf(currentDetailIndex);
    detailNavigation.querySelector('span').textContent = position < 0 ? '当前事件不在筛选结果中' : `${position + 1} / ${sequence.length}`;
    detailNavigation.querySelectorAll('button').forEach(button => {
      const target = position + Number(button.dataset.step);
      button.disabled = position < 0 || target < 0 || target >= sequence.length;
      button.title = button.disabled ? '' : timelineData[sequence[target]].title;
    });
  }

  detailNavigation.addEventListener('click', event => {
    const button = event.target.closest('button[data-step]');
    if (!button || button.disabled || document.getElementById('tlLightbox').classList.contains('active')) return;
    const sequence = detailSequence();
    const position = sequence.indexOf(currentDetailIndex);
    const target = position + Number(button.dataset.step);
    if (position < 0 || target < 0 || target >= sequence.length) return;
    openTimelineModal(sequence[target]);
    if (button.disabled) detailBack().focus({ preventScroll: true });
  });

  const archiveTypes = {song:'曲目', live:'演出', discography:'唱片', program:'节目', interview:'访谈'};
  function renderArchives(items = []) {
    if (!items.length) return '';
    const section = document.createElement('section');
    section.className = 'tl-archives';
    section.innerHTML = '<h3>相关档案</h3>';
    for (const item of items) {
      const link = document.createElement('a');
      link.className = 'tl-archive';
      link.href = '../' + item.href;
      const thumb = document.createElement('span');
      thumb.className = 'tl-archive-thumb';
      thumb.innerHTML = window.getSymbol('book', 21);
      if (item.image) {
        const img = new Image();
        img.alt = '';
        img.loading = 'lazy';
        img.onerror = () => img.remove();
        img.src = /^https?:\/\//i.test(item.image) ? item.image : '../' + item.image;
        thumb.append(img);
      }
      const text = document.createElement('span');
      const meta = document.createElement('small');
      meta.textContent = archiveTypes[item.type] + (item.type === 'interview' ? (item.translated ? ' · 已翻译' : ' · 原文') : '');
      const title = document.createElement('strong');
      title.textContent = item.title;
      text.append(meta, title);
      link.append(thumb, text);
      link.insertAdjacentHTML('beforeend', window.getSymbol('right', 16));
      section.append(link);
    }
    return section.outerHTML;
  }

  function openTimelineModal(index, fromHistory = false) {
    const ev = timelineData[index];
    if (!ev) return;
    const wasOpen = tlModalOverlay.classList.contains('open');
    if (fromHistory && wasOpen && currentDetailIndex === index) return;
    if (!wasOpen) { detailOpener = document.activeElement; detailScroll = window.scrollY; }
    tlModalBody.querySelectorAll('iframe').forEach(frame => { frame.src = ''; });
    currentDetailIndex = index;
    updateDetailNavigation();
    const eventStart = parseDate(ev.date);
    PageTop.hide();
    if (!fromHistory) {
      const hash = '#timeline=' + encodeURIComponent(ev.hash_id);
      if (wasOpen || !window.pushDetail?.(hash)) history.replaceState(history.state, '', hash);
      window.bookRecord?.(hash);
    }
    document.body.style.overflow = "hidden";
    document.querySelector('.timeline-page').inert = true;

    // 清除上一次模态框残留的 media-mode class，避免影响新内容
    tlModalBody.classList.remove("media-mode-image", "media-mode-video");

    const mediaItems = ev.media || [];
    const interactionItems = mediaItems.filter(m => interactionImageLabel(m));
    const imageItems = mediaItems.filter(m => m.type === "image" && !interactionImageLabel(m));
    const videoItems = mediaItems.filter(m => m.type === "video");
    const linkItems = mediaItems.filter(m => m.type === "link");
    const hasBoth = imageItems.length > 0 && videoItems.length > 0;

    let mediaHTML = "";

    // 图片区域（轮播，点击可放大→灯箱）
    if (imageItems.length > 0) {
      if (imageItems.length === 1) {
        const img = imageItems[0];
        mediaHTML += `<div class="tl-modal-img-carousel${hasBoth ? ' tl-media-img' : ''}">
          <div class="tl-img-track">
            <img src="${img.src}" alt="${img.caption || ''}" class="active" onclick="openTlLightbox('${img.src}', ${JSON.stringify(imageItems.map(m => m.src)).replace(/"/g, '&quot;')}, 0)">
          </div>
          ${img.caption ? `<div class="tl-modal-img-cap">${img.caption.replace(/\n/g, "<br>")}</div>` : ""}
        </div>`;
      } else {
        mediaHTML += `<div class="tl-modal-img-carousel${hasBoth ? ' tl-media-img' : ''}" id="tlImgCarousel">`;
        mediaHTML += '<div class="tl-img-track">';
        imageItems.forEach((img, i) => {
          mediaHTML += `<img src="${img.src}" alt="${img.caption || ''}" class="${i === 0 ? 'active' : ''}" loading="lazy" data-index="${i}" onclick="openTlLightbox('${img.src}', ${JSON.stringify(imageItems.map(m => m.src)).replace(/"/g, '&quot;')}, ${i})">`;
        });
        mediaHTML += '</div>';
        mediaHTML += '<div class="tl-img-controls">';
        mediaHTML += '<button class="tl-img-arrow tl-img-prev" onclick="moveTlImg(-1)">&#10094;</button>';
        mediaHTML += `<span class="tl-img-counter">1 / ${imageItems.length}</span>`;
        mediaHTML += '<button class="tl-img-arrow tl-img-next" onclick="moveTlImg(1)">&#10095;</button>';
        mediaHTML += '</div>';
        // caption 跟随当前图片
        mediaHTML += `<div class="tl-modal-img-cap" id="tlImgCaption">${imageItems[0].caption || ""}</div>`;
        mediaHTML += '</div>';
      }
    }

    // 视频区域
    if (videoItems.length > 0) {
      if (videoItems.length === 1) {
        mediaHTML += `<div class="tl-modal-video${hasBoth ? ' tl-media-video' : ''}"><iframe ${hasBoth ? `data-src="${videoItems[0].src}"` : `src="${videoItems[0].src}"`} class="tl-single-video" allowfullscreen></iframe><div class="tl-modal-video-cap" id="tlVideoCaption"></div></div>`;
      } else {
        mediaHTML += `<div class="tl-modal-video-carousel${hasBoth ? ' tl-media-video' : ''}" id="tlVideoCarousel">`;
        mediaHTML += '<div class="tl-video-track">';
        videoItems.forEach((v, i) => {
          mediaHTML += `<iframe data-src="${v.src}" class="tl-carousel-video${i === 0 ? ' active' : ''}" allowfullscreen data-index="${i}"></iframe>`;
        });
        mediaHTML += '</div>';
        mediaHTML += '<div class="tl-video-controls">';
        mediaHTML += '<button class="tl-video-arrow tl-video-prev" onclick="moveTlVideo(-1)">&#10094;</button>';
        mediaHTML += `<span class="tl-video-counter">1 / ${videoItems.length}</span>`;
        mediaHTML += '<button class="tl-video-arrow tl-video-next" onclick="moveTlVideo(1)">&#10095;</button>';
        mediaHTML += '</div><div class="tl-modal-video-cap" id="tlVideoCaption"></div></div>';
      }
    }

    let linksHTML = renderArchives(ev.related);
    const escapeDetail = value => String(value || "").replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    // 资源列表与媒体分区，长标题可以完整阅读。
    if (linkItems.length > 0) {
      linksHTML += '<section class="tl-modal-resources"><h3>相关资源</h3><div class="tl-modal-links">';
      linkItems.forEach(l => {
        let platform;
        try { const url = new URL(l.url); if (!/^https?:$/.test(url.protocol)) return; platform = url.hostname.replace(/^www\./, ""); } catch (_) { return; }
        linksHTML += `<a class="tl-modal-link" href="${escapeDetail(l.url)}" target="_blank" rel="noopener"><span><strong>${escapeDetail(l.title || l.url)}</strong><small>${escapeDetail(platform)}</small></span><span aria-hidden="true">↗</span></a>`;
      });
      linksHTML += '</div></section>';
    }

    // 切换按钮（同时有图片和视频时显示）
    let toggleHTML = "";
    if (hasBoth) {
      toggleHTML = `<div class="tl-modal-toggle">
        <button type="button" class="tl-toggle-tab active" data-mode="image" aria-pressed="true">图片</button>
        <button type="button" class="tl-toggle-tab" data-mode="video" aria-pressed="false">视频</button>
      </div>`;
    }

    const hasMedia = imageItems.length + videoItems.length > 0;
    const hasDetails = !!(ev.description || linksHTML || interactionItems.length);
    const detailPanel = tlModalOverlay.querySelector('.tl-modal-container');
    detailPanel.setAttribute('role', 'dialog');
    detailPanel.setAttribute('aria-modal', 'false');
    detailPanel.setAttribute('aria-labelledby', 'tlDetailTitle');
    tlModalClose.setAttribute('aria-label', '关闭事件详情');
    tlModalOverlay.querySelector('.tl-modal-container').classList.toggle('has-media', hasMedia);
    tlModalBody.innerHTML = `
      <header class="tl-detail-heading">
        <div class="tl-modal-date-wrap"><div class="tl-modal-date">${escapeDetail(ev.date)}</div><span class="tl-detail-type">${escapeDetail(TAG_NAMES[ev.tag] || ev.tag)}</span><span class="tl-modal-future" data-start="${eventStart.getTime()}" ${isFutureDate(eventStart) ? "" : "hidden"}>Coming Soon…</span></div>
        <h2 class="tl-modal-title" id="tlDetailTitle">${escapeDetail(ev.title)}</h2>
        <button type="button" class="tl-share-link" aria-live="polite">复制链接 ↗</button>
      </header>
      <div class="tl-detail-layout${hasMedia && hasDetails ? ' has-sidebar' : ''}">
        ${hasMedia ? `<section class="tl-detail-media" aria-label="事件媒体">${toggleHTML || `<div class="tl-modal-toggle"><span class="tl-toggle-tab active tl-toggle-static">${imageItems.length ? '图片' : '视频'}</span></div>`}${mediaHTML}</section>` : ''}
        ${hasDetails ? `<aside class="tl-detail-info">${ev.description ? renderDescription(ev.description) : ''}${linksHTML}</aside>` : ''}
      </div>`;
    if (interactionItems.length) {
      const section = document.createElement('section');
      section.className = 'tl-interactions';
      section.setAttribute('aria-label', '互动图片');
      interactionItems.forEach((item, i) => {
        const figure = document.createElement('figure');
        const caption = document.createElement('figcaption');
        caption.textContent = interactionImageLabel(item);
        const button = document.createElement('button');
        button.type = 'button';
        button.setAttribute('aria-label', `放大${interactionImageLabel(item)} ${i + 1}`);
        button.title = item.caption || `${interactionImageLabel(item)} · 点击放大`;
        const img = document.createElement('img');
        img.src = item.src; img.alt = item.caption || interactionImageLabel(item); img.loading = 'lazy';
        button.appendChild(img);
        button.onclick = () => window.openTlLightbox(item.src, interactionItems.map(m => m.src), i);
        figure.append(button, caption); section.appendChild(figure);
      });
      const info = tlModalBody.querySelector('.tl-detail-info');
      const editorial = info.querySelector('.tl-editorial');
      if (editorial) editorial.appendChild(section);
      else info.prepend(section);
    }
    tlModalBody.scrollTop = 0;
    tlModalBody.querySelector('.tl-share-link').onclick = event => copyDetailLink(event.currentTarget);
    if (imageItems.length > 1) {
      const thumbs = document.createElement('div');
      thumbs.className = 'tl-detail-thumbs';
      imageItems.forEach((img, i) => {
        const button = document.createElement('button');
        button.type = 'button'; button.setAttribute('aria-label', `查看图片 ${i + 1}`);
        button.setAttribute('aria-pressed', String(i === 0));
        const thumbnail = document.createElement('img'); thumbnail.src = img.src; thumbnail.alt = ''; thumbnail.loading = 'lazy';
        button.appendChild(thumbnail);
        button.onclick = () => { const current = Array.from(tlModalBody.querySelectorAll('.tl-img-track img')).findIndex(el => el.classList.contains('active')); window.moveTlImg(i - current); };
        thumbs.appendChild(button);
      });
      document.getElementById('tlImgCarousel').appendChild(thumbs);
    }
    if (videoItems.length > 1) {
      const list = document.createElement('div'); list.className = 'tl-detail-video-list';
      videoItems.forEach((video, i) => {
        const button = document.createElement('button'); button.type = 'button';
        button.textContent = `${i + 1}. ${video.caption || `视频 ${i + 1}`}`;
        button.setAttribute('aria-pressed', String(i === 0));
        button.onclick = () => { const current = Array.from(tlModalBody.querySelectorAll('.tl-carousel-video')).findIndex(el => el.classList.contains('active')); window.moveTlVideo(i - current); };
        list.appendChild(button);
      });
      document.getElementById('tlVideoCarousel').appendChild(list);
    }

    // H 列描述跟随当前视频，并按纯文本保留换行。
    tlModalBody.querySelectorAll(".tl-single-video, .tl-carousel-video").forEach((video, i) => {
      video.dataset.caption = videoItems[i].caption || "";
      video.title = videoItems[i].caption || `事件视频 ${i + 1}`;
    });
    const videoCaption = tlModalBody.querySelector("#tlVideoCaption");
    if (videoCaption) {
      videoCaption.textContent = videoItems[0].caption || "";
      videoCaption.hidden = !videoCaption.textContent;
    }

    // 绑定切换事件
    if (hasBoth) {
      tlModalBody.classList.add("media-mode-image");
      tlModalBody.querySelectorAll(".tl-toggle-tab").forEach(tab => {
        tab.addEventListener("click", function() {
          const mode = this.dataset.mode;
          tlModalBody.classList.remove("media-mode-image", "media-mode-video");
          tlModalBody.classList.add("media-mode-" + mode);
          tlModalBody.querySelectorAll(".tl-toggle-tab").forEach(t => t.classList.remove("active"));
          this.classList.add("active");
          tlModalBody.querySelectorAll('.tl-toggle-tab').forEach(t => t.setAttribute('aria-pressed', String(t === this)));
          // 切换到视频时延迟加载首帧
          if (mode === "video") {
            setTimeout(() => {
              const firstVideo = tlModalBody.querySelector(".tl-carousel-video.active") || tlModalBody.querySelector(".tl-single-video[data-src]");
              if (firstVideo && firstVideo.dataset.src) firstVideo.src = firstVideo.dataset.src;
            }, 0);
          } else {
            // 切回图片时停止视频播放
            tlModalBody.querySelectorAll("iframe").forEach(f => { f.src = ""; });
          }
        });
      });
    }

    // 启动视频轮播首帧（无切换按钮时直接加载）
    if (!hasBoth) {
      setTimeout(() => {
        const firstVideo = tlModalBody.querySelector(".tl-carousel-video.active");
        if (firstVideo && firstVideo.dataset.src) firstVideo.src = firstVideo.dataset.src;
      }, 0);
    }

    tlModalOverlay.classList.add("open");
    if (!wasOpen) {
      window.detailNavigation?.('timeline', false, closeTimelineModal);
      detailBack().focus({preventScroll:true});
    }
    highlightDetailSearch();
  }

  // Keep the reading position in this history entry, never in the shared URL.
  tlModalBody.addEventListener('click', event => {
    const link = event.target.closest('.tl-archive');
    if (!link || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    const archivePosition = {
      hash: location.hash, href: link.href, scroll: tlModalBody.scrollTop,
      image: Number(tlModalBody.querySelector('.tl-img-track img.active')?.dataset.index || 0)
    };
    history.replaceState({...history.state, archivePosition}, '');
  });

  function closeTimelineModal(fromHistory = false) {
    if (!fromHistory && window.returnToOrigin?.()) return;
    tlModalOverlay.classList.remove("open");
    window.detailNavigation?.();
    if (document.getElementById('tlLightbox').classList.contains('active')) closeTlLightbox();
    document.body.style.overflow = "";
    document.querySelector('.timeline-page').inert = false;
    if (!fromHistory && window.location.hash.startsWith("#timeline=")) {
      const state = {...history.state, origin:null};
      window.history.replaceState(state, "", window.location.pathname + window.location.search);
    }
    // 停止所有视频
    tlModalBody.querySelectorAll("iframe").forEach(f => { f.src = ""; });
    if (detailOpener?.isConnected) detailOpener.focus({preventScroll:true});
    window.scrollTo({top:detailScroll,behavior:'instant'});
  }

  tlModalClose.addEventListener("click", () => closeTimelineModal());
  tlModalOverlay.addEventListener("click", function(e) {
    if (e.target === tlModalOverlay) closeTimelineModal();
  });
  document.addEventListener("keydown", function(e) {
    if (e.defaultPrevented || document.querySelector('#pop[open]')) return;
    if (e.key === 'Tab' && tlModalOverlay.classList.contains('open')) {
      const lightbox = document.querySelector('#tlLightbox.active');
      window.cycleDetailFocus?.(e, lightbox || tlModalOverlay, !lightbox);
    }
    if (e.key === "Escape" && tlModalOverlay.classList.contains("open")) {
      if (document.getElementById("tlLightbox").classList.contains("active")) {
        closeTlLightbox();
      } else {
        closeTimelineModal();
      }
    }
  });

  // 模态框内视频轮播
  window.moveTlVideo = function(dir) {
    const track = document.getElementById("tlVideoCarousel");
    if (!track) return;
    const videos = track.querySelectorAll(".tl-carousel-video");
    let current = -1;
    videos.forEach((v, i) => { if (v.classList.contains("active")) current = i; });
    if (current < 0) return;
    videos[current].classList.remove("active");
    videos[current].src = "";
    const next = (current + dir + videos.length) % videos.length;
    videos[next].classList.add("active");
    if (videos[next].dataset.src) videos[next].src = videos[next].dataset.src;
    track.querySelector(".tl-video-counter").textContent = (next + 1) + " / " + videos.length;
    const caption = track.querySelector("#tlVideoCaption");
    caption.textContent = videos[next].dataset.caption || "";
    caption.hidden = !caption.textContent;
    track.querySelectorAll('.tl-detail-video-list button').forEach((button, i) => button.setAttribute('aria-pressed', String(i === next)));
  };

  // 模态框内图片轮播
  window.moveTlImg = function(dir) {
    const carousel = document.getElementById("tlImgCarousel");
    if (!carousel) return;
    const imgs = carousel.querySelectorAll(".tl-img-track img");
    const total = imgs.length;
    let current = -1;
    imgs.forEach((img, i) => { if (img.classList.contains("active")) current = i; });
    if (current < 0) return;
    imgs[current].classList.remove("active");
    const next = (current + dir + total) % total;
    imgs[next].classList.add("active");
    carousel.querySelector(".tl-img-counter").textContent = (next + 1) + " / " + total;
    const capEl = document.getElementById("tlImgCaption");
    if (capEl) capEl.textContent = imgs[next].alt || "";
    carousel.querySelectorAll('.tl-detail-thumbs button').forEach((button, i) => button.setAttribute('aria-pressed', String(i === next)));
  };

  // ===== 灯箱 =====
  let tlLightboxGroup = null;
  let tlLightboxIndex = 0;
  const tlLightboxImages = document.getElementById("tlLightboxImages");

  let zoomOpener;
  window.openTlLightbox = function(src, group, index) {
    zoomOpener = document.activeElement;
    PageTop.hide();
    tlLightboxGroup = (group && group.length > 0) ? group : null;
    tlLightboxIndex = (index !== undefined) ? index : 0;
    const lb = document.getElementById("tlLightbox");

    // 预加载所有图片，只显示当前
    tlLightboxImages.innerHTML = "";
    if (tlLightboxGroup && tlLightboxGroup.length > 0) {
      tlLightboxGroup.forEach((imgSrc, i) => {
        const img = document.createElement("img");
        img.src = imgSrc;
        img.className = i === tlLightboxIndex ? "active" : "";
        tlLightboxImages.appendChild(img);
      });
    } else {
      const img = document.createElement("img");
      img.src = src;
      img.className = "active";
      tlLightboxImages.appendChild(img);
    }

    const counter = document.getElementById("tlLightboxCounter");
    const arrows = lb.querySelectorAll(".tl-lightbox-arrow");
    if (tlLightboxGroup && tlLightboxGroup.length > 1) {
      counter.textContent = (tlLightboxIndex + 1) + " / " + tlLightboxGroup.length;
      counter.style.display = "block";
      arrows.forEach(a => a.style.display = "flex");
    } else {
      counter.style.display = "none";
      arrows.forEach(a => a.style.display = "none");
    }
    lb.classList.add("active");
    lb.querySelector(".tl-lightbox-close").focus({preventScroll:true});
  };

  window.moveTlLightbox = function(dir) {
    if (!tlLightboxGroup) return;
    const imgs = tlLightboxImages.querySelectorAll("img");
    if (imgs.length === 0) return;
    imgs[tlLightboxIndex].classList.remove("active");
    tlLightboxIndex = ((tlLightboxIndex + dir) % tlLightboxGroup.length + tlLightboxGroup.length) % tlLightboxGroup.length;
    imgs[tlLightboxIndex].classList.add("active");
    document.getElementById("tlLightboxCounter").textContent = (tlLightboxIndex + 1) + " / " + tlLightboxGroup.length;
  };

  window.closeTlLightbox = function() {
    document.getElementById("tlLightbox").classList.remove("active");
    if (zoomOpener?.isConnected) zoomOpener.focus({preventScroll:true});
    tlLightboxGroup = null;
    tlLightboxIndex = 0;
    // 延迟清理图片，避免关闭时闪烁
    setTimeout(() => { if (!document.getElementById("tlLightbox").classList.contains("active")) tlLightboxImages.innerHTML = ""; }, 300);
  };

  // 灯箱键盘导航
  document.addEventListener("keydown", function(e) {
    if (!document.getElementById("tlLightbox").classList.contains("active")) return;
    if (e.key === "ArrowLeft") moveTlLightbox(-1);
    if (e.key === "ArrowRight") moveTlLightbox(1);
  });

  // 灯箱点击事件
  document.getElementById("tlLightbox").addEventListener("click", function(e) {
    if (!e.target.closest(".tl-lightbox-images img, .tl-lightbox-close, .tl-lightbox-arrow")) closeTlLightbox();
  });
  document.querySelector("#tlLightbox .tl-lightbox-close").addEventListener("click", closeTlLightbox);
  document.querySelector("#tlLightbox .tl-lightbox-prev").addEventListener("click", function(e) { e.stopPropagation(); moveTlLightbox(-1); });
  document.querySelector("#tlLightbox .tl-lightbox-next").addEventListener("click", function(e) { e.stopPropagation(); moveTlLightbox(1); });

  // ==================== 排序切换 & 年份筛选 ====================
  let sortReverse = false;
  let activeYear = null;

  // 收集所有年份
  const allYears = [...new Set(
    timelineData.map(e => parseDate(e.date).getFullYear())
  )].sort((a, b) => a - b);

  // 年份筛选按钮
  const yearFilterBar = document.getElementById('yearFilterBar');
  const yearFilterTags = document.getElementById('yearFilterTags');
  const clearYearSelection = () => yearFilterBar.querySelectorAll('.filter-chip')
    .forEach(button => button.classList.remove('active'));

  const allYearBtn = document.createElement('button');
  allYearBtn.className = 'filter-chip active';
  allYearBtn.innerHTML = '<span class="diamond">&#9670;</span> ALL';
  allYearBtn.addEventListener('click', () => {
    activeYear = null;
    clearYearSelection();
    allYearBtn.classList.add('active');
    applyFilter();
  });
  document.getElementById('yearFilterHeading').appendChild(allYearBtn);

  allYears.forEach(y => {
    const btn = document.createElement('button');
    btn.className = 'filter-chip';
    btn.innerHTML = '<span class="diamond">&#9670;</span> ' + y;
    btn.addEventListener('click', () => {
      activeYear = y;
      if (!calendarPanel.hidden) {
        const firstEvent = timelineData.map(e => parseDate(e.date))
          .filter(date => date.getFullYear() === y)
          .sort((left, right) => left - right)[0];
        calendarMonth = new Date(y, firstEvent ? firstEvent.getMonth() : 0, 1);
        selectedCalendarDate = null;
      }
      clearYearSelection();
      btn.classList.add('active');
      applyFilter();
    });
    yearFilterTags.appendChild(btn);
  });

  // 排序按钮
  const sortBtn = document.createElement('button');
  sortBtn.className = 'sort-btn';
  sortBtn.innerHTML = '<span>时间倒序</span>';
  sortBtn.addEventListener('click', () => {
    sortReverse = !sortReverse;
    sortBtn.innerHTML = sortReverse ? '<span>时间正序</span>' : '<span>时间倒序</span>';
    relayoutTimeline();
  });
  document.getElementById("timelineFilterActions").appendChild(sortBtn);

  const futureJumpBtn = document.createElement("button");
  futureJumpBtn.type = "button";
  futureJumpBtn.className = "future-jump-btn";
  futureJumpBtn.innerHTML = '<span aria-hidden="true">✦</span> 未来事件';
  futureJumpBtn.setAttribute("aria-controls", futureDivider.id);
  futureJumpBtn.addEventListener("click", () => {
    if (!futureDivider.hidden) futureDivider.scrollIntoView({ behavior: "smooth", block: "center" });
  });
  document.getElementById("timelineFilterActions").appendChild(futureJumpBtn);

  const emptyState = document.createElement("div");
  emptyState.className = "timeline-empty";
  emptyState.textContent = "没有符合条件的事件";
  wrapper.appendChild(emptyState);

  // 正序、倒序和所有筛选共用这一套双轨日期行布局。
  relayoutTimeline();
  let resizeTimer;
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(relayoutTimeline, 120);
  });
  if (document.fonts) document.fonts.ready.then(relayoutTimeline);

  // 日历只读取时间线事件，复用筛选结果和事件详情。
  const calendarPanel = document.getElementById("timelineCalendar");
  const calendarGrid = document.getElementById("timelineCalendarGrid");
  const calendarMonthLabel = document.getElementById("timelineMonthLabel");
  const dayHeading = document.getElementById("timelineDayHeading");
  const dayCount = document.getElementById("timelineDayCount");
  const dayEvents = document.getElementById("timelineDayEvents");
  const timelineViewButton = document.getElementById("timelineViewButton");
  const calendarViewButton = document.getElementById("calendarViewButton");
  const monthPicker = document.getElementById("timelineMonthPicker");
  const monthPickerToggle = document.getElementById("timelineMonthPickerToggle");
  const yearSelect = document.getElementById("timelineYearSelect");
  const monthSelect = document.getElementById("timelineMonthSelect");

  function dateKey(date) {
    return date.getFullYear() + "-" + String(date.getMonth() + 1).padStart(2, "0") + "-" + String(date.getDate()).padStart(2, "0");
  }

  function eventDates(event) {
    const matches = String(event.date).match(/\d{4}[/.\-]\d{1,2}[/.\-]\d{1,2}/g) || [];
    const start = parseDate(matches[0] || event.date);
    const end = matches.length > 1 ? parseDate(matches[1]) : start;
    return [start, end >= start ? end : start];
  }

  const calendarRecords = timelineData.map((event, index) => {
    const [start, end] = eventDates(event);
    return { event, index, start, end, category: event.category === "organization" ? "org" : "per" };
  });
  const initialCalendarDate = todayStart();
  let calendarMonth = new Date(initialCalendarDate.getFullYear(), initialCalendarDate.getMonth(), 1);
  let selectedCalendarDate = dateKey(initialCalendarDate);
  let displayedToday = dateKey(todayStart());

  function refreshFutureEvents() {
    const today = todayStart();
    const todayKey = dateKey(today);
    if (todayKey === displayedToday) return;
    displayedToday = todayKey;
    calendarRecords.forEach(record => {
      eventGroups[record.index].classList.toggle("is-future", record.start > today);
    });
    const modalFuture = tlModalBody.querySelector(".tl-modal-future");
    if (modalFuture) modalFuture.hidden = !(Number(modalFuture.dataset.start) > today.getTime());
    relayoutTimeline();
    if (!calendarPanel.hidden) renderTimelineCalendar();
  }

  // 本地午夜准时切换；定期及重新聚焦时校正休眠或手动调时。
  function scheduleMidnightRefresh() {
    const now = new Date();
    const nextMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    window.setTimeout(() => {
      refreshFutureEvents();
      scheduleMidnightRefresh();
    }, Math.max(1000, nextMidnight.getTime() - now.getTime() + 100));
  }
  scheduleMidnightRefresh();
  window.setInterval(refreshFutureEvents, 60 * 1000);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) refreshFutureEvents();
  });
  window.addEventListener("focus", refreshFutureEvents);

  function visibleCalendarRecords() {
    return calendarRecords.filter(record => !eventGroups[record.index].classList.contains("hidden"));
  }

  function recordsOnDay(records, date) {
    const day = date.getTime();
    return records.filter(record => record.start.getTime() <= day && day <= record.end.getTime());
  }

  function makeCalendarEvent(record, className) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = className + " " + record.category + (isFutureDate(record.start) ? " is-future" : "");
    button.textContent = record.event.title;
    button.title = record.event.date + " · " + record.event.title;
    button.addEventListener("click", event => {
      event.stopPropagation();
      openTimelineModal(record.index);
    });
    return button;
  }

  function renderDayPanel(records) {
    const [year, month, day] = selectedCalendarDate.split("-").map(Number);
    const date = new Date(year, month - 1, day);
    const entries = recordsOnDay(records, date);
    dayHeading.textContent = year + " / " + String(month).padStart(2, "0") + " / " + String(day).padStart(2, "0");
    dayCount.textContent = String(entries.length).padStart(2, "0");
    dayEvents.replaceChildren();
    if (!entries.length) {
      const empty = document.createElement("p");
      empty.className = "timeline-day-empty";
      empty.textContent = "这一天没有符合条件的事件";
      dayEvents.appendChild(empty);
      return;
    }
    entries.forEach(record => {
      const ticketType = TICKET_TYPES[record.event.tag] || TICKET_TYPES.other;
      const button = makeCalendarEvent(record, "timeline-day-event");
      button.dataset.tone = ticketType.tone;
      const meta = document.createElement("span");
      meta.className = "timeline-day-event-meta";
      const label = document.createElement("span");
      label.className = "timeline-day-event-category";
      label.textContent = ticketType.label;
      meta.appendChild(label);
      if (isFutureDate(record.start)) {
        const futureLabel = document.createElement("span");
        futureLabel.className = "timeline-day-event-future";
        futureLabel.textContent = "Coming Soon…";
        meta.appendChild(futureLabel);
      }
      const title = document.createElement("span");
      title.textContent = record.event.title;
      const dateText = document.createElement("small");
      dateText.textContent = record.event.date;
      button.replaceChildren(meta, title, dateText);
      dayEvents.appendChild(button);
    });
  }

  function selectCalendarDate(date, showPanel = true) {
    selectedCalendarDate = dateKey(date);
    if (date.getFullYear() !== calendarMonth.getFullYear() || date.getMonth() !== calendarMonth.getMonth()) {
      calendarMonth = new Date(date.getFullYear(), date.getMonth(), 1);
      if (activeYear !== null && activeYear !== date.getFullYear()) {
        activeYear = null;
        clearYearSelection();
        allYearBtn.classList.add('active');
        applyFilter();
      } else renderTimelineCalendar();
    } else renderTimelineCalendar();
    if (showPanel && window.matchMedia("(max-width: 1280px)").matches) {
      document.querySelector(".timeline-day-panel").scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  function renderTimelineCalendar() {
    const year = calendarMonth.getFullYear();
    const month = calendarMonth.getMonth();
    const records = visibleCalendarRecords();
    const firstWeekday = (new Date(year, month, 1).getDay() + 6) % 7;
    const dayCountInMonth = new Date(year, month + 1, 0).getDate();
    const rows = Math.ceil((firstWeekday + dayCountInMonth) / 7);
    calendarMonthLabel.textContent = year + " / " + String(month + 1).padStart(2, "0");
    calendarGrid.replaceChildren();

    if (!selectedCalendarDate || !selectedCalendarDate.startsWith(year + "-" + String(month + 1).padStart(2, "0") + "-")) {
      const firstWithEvent = Array.from({ length: dayCountInMonth }, (_, index) => new Date(year, month, index + 1))
        .find(date => recordsOnDay(records, date).length);
      selectedCalendarDate = dateKey(firstWithEvent || new Date(year, month, 1));
    }

    for (let row = 0; row < rows; row += 1) {
      const week = document.createElement("div");
      week.className = "timeline-calendar-week";
      const dates = Array.from({ length: 7 }, (_, column) =>
        new Date(year, month, 1 - firstWeekday + row * 7 + column));
      const weekStart = dates[0].getTime();
      const weekEnd = dates[6].getTime();
      const occupied = Array.from({ length: 3 }, () => Array(7).fill(false));
      const shown = Array(7).fill(0);

      dates.forEach((date, column) => {
        const key = dateKey(date);
        const cell = document.createElement("div");
        cell.className = "timeline-calendar-day";
        cell.style.gridColumn = String(column + 1);
        cell.addEventListener("click", () => selectCalendarDate(date));
        if (date.getMonth() !== month) cell.classList.add("is-outside");
        if (key === dateKey(new Date())) cell.classList.add("is-today");
        if (key === selectedCalendarDate) cell.classList.add("is-selected");

        const number = document.createElement("button");
        number.type = "button";
        number.className = "timeline-day-number";
        number.textContent = date.getDate();
        number.setAttribute("aria-label", key + "，查看当日事件");
        cell.appendChild(number);
        week.appendChild(cell);
      });

      const segments = records.filter(record => record.start.getTime() <= weekEnd && record.end.getTime() >= weekStart)
        .map(record => ({
          record,
          first: dates.findIndex(date => date >= record.start),
          last: dates.findLastIndex(date => date <= record.end)
        }));
      segments.forEach(segment => {
        segment.first = segment.first < 0 ? 0 : segment.first;
        segment.last = segment.last < 0 ? 6 : segment.last;
      });
      segments.sort((left, right) => left.first - right.first || right.last - left.last || left.record.index - right.record.index);

      segments.forEach(({ record, first, last }) => {
        const lane = occupied.findIndex(columns => columns.slice(first, last + 1).every(value => !value));
        if (lane < 0) return;
        for (let column = first; column <= last; column += 1) {
          occupied[lane][column] = true;
          shown[column] += 1;
        }
        const bubble = makeCalendarEvent(record, "timeline-calendar-event");
        bubble.style.gridColumn = (first + 1) + " / " + (last + 2);
        bubble.style.setProperty("--event-lane", lane);
        if(matchMedia("(max-width:930px)").matches)bubble.tabIndex=-1;week.appendChild(bubble);
      });

      dates.forEach((date, column) => {
        const hiddenCount = recordsOnDay(records, date).length - shown[column];
        if (hiddenCount <= 0) return;
        const more = document.createElement("button");
        more.type = "button";
        more.className = "timeline-calendar-more";
        more.textContent = "+ " + hiddenCount + " MORE";
        more.setAttribute("aria-label", dateKey(date) + " 查看更多事件");
        more.style.gridColumn = String(column + 1);
        more.addEventListener("click", event => {
          event.stopPropagation();
          selectCalendarDate(date);
        });
        week.appendChild(more);
      });
      calendarGrid.appendChild(week);
    }
    renderDayPanel(records);
  }

  function setView(view) {
    const isCalendar = view === "calendar";
    if (isCalendar && activeYear !== null && calendarMonth.getFullYear() !== activeYear) {
      const firstEvent = calendarRecords.map(record => record.start)
        .filter(date => date.getFullYear() === activeYear)
        .sort((left, right) => left - right)[0];
      calendarMonth = new Date(activeYear, firstEvent ? firstEvent.getMonth() : 0, 1);
      selectedCalendarDate = null;
    }
    calendarPanel.hidden = !isCalendar;
    wrapper.hidden = isCalendar;
    sortBtn.hidden = isCalendar;
    futureJumpBtn.hidden = isCalendar;
    timelineViewButton.classList.toggle("active", !isCalendar);
    calendarViewButton.classList.toggle("active", isCalendar);
    timelineViewButton.setAttribute("aria-pressed", String(!isCalendar));
    calendarViewButton.setAttribute("aria-pressed", String(isCalendar));
    if (isCalendar) renderTimelineCalendar();
    else relayoutTimeline();
  }

  timelineViewButton.addEventListener("click", () => setView("timeline"));
  calendarViewButton.addEventListener("click", () => setView("calendar"));

  allYears.forEach(year => {
    const option = document.createElement("option");
    option.value = String(year);
    option.textContent = String(year);
    yearSelect.appendChild(option);
  });
  for (let month = 1; month <= 12; month++) {
    const option = document.createElement("option");
    option.value = String(month);
    option.textContent = String(month).padStart(2, "0") + " 月";
    monthSelect.appendChild(option);
  }
  function closeMonthPicker() {
    monthPicker.hidden = true;
    monthPickerToggle.setAttribute("aria-expanded", "false");
  }
  monthPickerToggle.addEventListener("click", () => {
    if (!monthPicker.hidden) return closeMonthPicker();
    if (![...yearSelect.options].some(option => Number(option.value) === calendarMonth.getFullYear())) {
      const option = document.createElement("option");
      option.value = String(calendarMonth.getFullYear());
      option.textContent = option.value;
      yearSelect.appendChild(option);
    }
    yearSelect.value = String(calendarMonth.getFullYear());
    monthSelect.value = String(calendarMonth.getMonth() + 1);
    monthPicker.hidden = false;
    monthPickerToggle.setAttribute("aria-expanded", "true");
    yearSelect.focus();
  });
  document.getElementById("timelineMonthJump").addEventListener("click", () => {
    changeCalendarMonth(new Date(Number(yearSelect.value), Number(monthSelect.value) - 1, 1));
    closeMonthPicker();
  });
  monthPicker.addEventListener("keydown", event => { if (event.key === "Escape") closeMonthPicker(); });
  document.addEventListener("click", event => {
    if (!monthPicker.hidden && !event.target.closest(".timeline-month-picker-wrap")) closeMonthPicker();
  });

  function changeCalendarMonth(date) {
    calendarMonth = date;
    selectedCalendarDate = null;
    if (activeYear !== null && activeYear !== calendarMonth.getFullYear()) {
      activeYear = null;
      clearYearSelection();
      allYearBtn.classList.add('active');
      applyFilter();
      return;
    }
    renderTimelineCalendar();
  }
  document.getElementById("timelinePreviousMonth").addEventListener("click", () => {
    changeCalendarMonth(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() - 1, 1));
  });
  document.getElementById("timelineNextMonth").addEventListener("click", () => {
    changeCalendarMonth(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 1));
  });

  document.getElementById("resetTimelineFilters").addEventListener("click", () => {
    activeFocus = "all";
    document.querySelectorAll(".focus-switch-button").forEach(button => {
      const selected = button.dataset.focus === "all";
      button.classList.toggle("active", selected);
      button.setAttribute("aria-pressed", String(selected));
    });
    wrapper.classList.remove("focus-band", "focus-nonrico");
    filterTags.classList.remove("focus-band", "focus-nonrico");
    activeYear = null;
    clearYearSelection();
    allYearBtn.classList.add("active");
    activeFilters.clear();
    syncTagFilterUI();
    timelineSearchInput.value = "";
    timelineSearchQuery = "";
    sortReverse = false;
    sortBtn.innerHTML = '<span>时间倒序</span>';
    const today = todayStart();
    calendarMonth = new Date(today.getFullYear(), today.getMonth(), 1);
    selectedCalendarDate = dateKey(today);
    closeMonthPicker();
    applyFilter(false);
  });

  function relayoutTimeline() {
    const visibleGroups = eventGroups.filter(g => !g.classList.contains("hidden"));
    const dateRows = new Map();
    visibleGroups.forEach(g => {
      const key = Number(g.dataset.dateKey);
      if (!dateRows.has(key)) dateRows.set(key, { left: [], right: [] });
      dateRows.get(key)[g.dataset.category === "organization" ? "left" : "right"].push(g);
    });

    const orderedDates = [...dateRows.keys()].sort((a, b) => sortReverse ? b - a : a - b);
    const todayKey = todayStart().getTime();
    const hasFuture = orderedDates.some(key => key > todayKey);
    const monthMap = {};
    let currentTop = START_TOP;
    let previousYear = null;
    let previousFuture = null;
    let dividerPlaced = false;

    function placeFutureDivider() {
      futureDivider.style.top = currentTop + 24 + "px";
      futureDivider.dataset.direction = sortReverse ? "up" : "down";
      futureDivider.querySelector(".future-divider-arrow").textContent = sortReverse ? "↑" : "↓";
      futureDivider.setAttribute("aria-label", sortReverse ? "分界线上方为未来事件" : "分界线下方为未来事件");
      currentTop += 54;
      dividerPlaced = true;
    }

    orderedDates.forEach(dateKey => {
      const date = new Date(dateKey);
      const future = dateKey > todayKey;
      const year = date.getFullYear();
      const monthKey = year + "-" + String(date.getMonth() + 1).padStart(2, "0");
      if(year!==previousYear) currentTop+=YEAR_LABEL_GAP+(previousYear===null?0:30);
      previousYear = year;
      if (hasFuture && !dividerPlaced && (sortReverse ? previousFuture && !future : future)) {
        placeFutureDivider();
      }

      const row = dateRows.get(dateKey);
      row.left.sort((a, b) => Number(a.dataset.index) - Number(b.dataset.index));
      row.right.sort((a, b) => Number(a.dataset.index) - Number(b.dataset.index));
      if(matchMedia('(max-width:930px)').matches){row.left.push(...row.right);row.right=[]}
      const rowCount = Math.max(row.left.length, row.right.length);

      for (let i = 0; i < rowCount; i++) {
        const left = row.left[i];
        const right = row.right[i];
        if (!monthMap[monthKey]) monthMap[monthKey] = { minTop: currentTop };
        if (left) left.style.top = currentTop + "px";
        if (right) right.style.top = currentTop + "px";
        currentTop += Math.max(left?.offsetHeight || 0, right?.offsetHeight || 0) + MIN_GAP;
      }
      previousFuture = future;
    });
    if (sortReverse && hasFuture && !dividerPlaced) placeFutureDivider();
    futureDivider.hidden = !dividerPlaced;
    futureJumpBtn.disabled = !dividerPlaced;
    futureJumpBtn.title = dividerPlaced ? "跳转到未来事件分界线" : "当前筛选下没有未来事件";

    ticksL.replaceChildren();
    ticksR.replaceChildren();
    generateMonthTicks(monthMap);
    emptyState.hidden = visibleGroups.length > 0;
    wrapper.classList.toggle("is-empty", visibleGroups.length === 0);

    const contentHeight = visibleGroups.length ? currentTop - MIN_GAP + 80 : 220;
    wrapper.style.minHeight = contentHeight + "px";
    ticksL.style.height = contentHeight + "px";
    ticksR.style.height = contentHeight + "px";
  }

  function openTimelineFromHash() {
    if (!window.location.hash.startsWith("#timeline=")) {
      if (tlModalOverlay.classList.contains("open")) closeTimelineModal(true);
      return;
    }
    let id;
    try { id = decodeURIComponent(window.location.hash.slice(10)); } catch (_) { return; }
    const index = timelineData.findIndex(event => event.hash_id === id);
    if (index >= 0) openTimelineModal(index, true);
  }

  window.addEventListener("hashchange", openTimelineFromHash);
  window.addEventListener("popstate", openTimelineFromHash);
  openTimelineFromHash();
  const saved = history.state?.archivePosition;
  if (saved && saved.hash === location.hash) {
    const link = [...tlModalBody.querySelectorAll('.tl-archive')].find(a => a.href === saved.href);
    if (link) {
      if (saved.image) window.moveTlImg(saved.image);
      const restore = () => {
        if (!link.isConnected || saved.hash !== location.hash) return;
        tlModalBody.scrollTop = saved.scroll;
        link.focus({preventScroll:true});
      };
      document.fonts.ready.then(restore);
      window.addEventListener('load', restore, {once:true});
    }
  }

})();
