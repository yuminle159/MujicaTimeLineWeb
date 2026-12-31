(function() {
  const gallery = document.getElementById("gallery");
  const noResults = document.getElementById("noResults");
  const upcomingLiveSpotlight = document.getElementById("upcomingLiveSpotlight");
  let upcomingRotationTimer;
  let upcomingTransitionTimer;
  const JAPAN_OFFSET_MS = 9 * 60 * 60 * 1000;

  function reportDataLoadError(error, target) {
    console.error(error);
    if (target) target.innerHTML = '<div class="stats-loading">关联资料载入失败，请刷新页面后重试。</div>';
    else window.alert("关联资料载入失败，请检查网络后重试。");
  }
  if (typeof livesData !== "undefined") {
    // 解析日期为可比较数值（处理 YYYY/M/D 和 YYYY-M-D 格式）
    function parseDateStamp(d) {
      if (!d) return 0;
      const m = d.match(/(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})/);
      return m ? parseInt(m[1]) * 10000 + parseInt(m[2]) * 100 + parseInt(m[3]) : 0;
    }
    livesData.sort((a, b) => parseDateStamp(a.date) - parseDateStamp(b.date));
  }

  function escapeHTML(str) {
    const div = document.createElement("div");
    div.textContent = str || "";
    return div.innerHTML;
  }

  function stripTime(dateStr) {
    if (!dateStr) return "";
    return dateStr.replace(/\s[\d:]+$/, "").trim();
  }

  function japanTodayTimestamp() {
    const today = new Date(Date.now() + JAPAN_OFFSET_MS);
    return Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());
  }

  function liveDay(live) {
    const match = String(live.date || "").match(/^(\d{4})[\/-](\d{1,2})[\/-](\d{1,2})/);
    if (!match) return null;
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    const date = new Date(Date.UTC(year, month - 1, day));
    if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
    return Date.UTC(year, month - 1, day);
  }

  function daysUntilLive(live) {
    const date = liveDay(live);
    if (date === null) return null;
    return Math.round((date - japanTodayTimestamp()) / 86400000);
  }

  function hasCompleteLiveCard(live) {
    return [live.name, live.date, live.venue].every(value => String(value || "").trim());
  }

  function renderUpcomingLiveCard(lives, activeIndex) {
    const live = lives[activeIndex];
    const days = daysUntilLive(live);
    const today = days === 0;
    const countdownUrgency = Math.max(0, Math.min(1, (90 - days) / 90));
    const countdownColor = `hsl(${Math.round(355 + countdownUrgency * 5)} ${Math.round(16 + countdownUrgency * 79)}% ${Math.round(84 - countdownUrgency * 29)}%)`;
    const countdownGlow = `rgba(255, 77, 85, ${(0.04 + countdownUrgency * 0.38).toFixed(2)})`;
    const countdownStyle = today ? "" : ` style="--upcoming-countdown-color: ${countdownColor}; --upcoming-countdown-glow: ${countdownGlow};"`;
    const visual = live.kv || live.poster;
    const poster = live.poster && live.poster !== live.kv ? live.poster : "";
    const date = new Date(liveDay(live)).toISOString().slice(0,10).replaceAll("-", ".");
    const pager = lives.length > 1 ? '<span class="spot-position">' +
      String(activeIndex + 1).padStart(2,"0") + '　/　' + String(lives.length).padStart(2,"0") +
      '</span><button type="button" data-step="-1" aria-label="上一则演出预告">←</button>' +
      '<button type="button" data-step="1" aria-label="下一则演出预告">→</button>' : "";
    upcomingLiveSpotlight.innerHTML = `
      <div class="spot-controls"><span class="upcoming-live-kicker"><i></i>${today ? '今日演出' : '即将上演'}</span>${pager}</div>
      <button class="upcoming-live-card is-rotating${today ? ' is-live-today' : ''}${days >= 100 ? ' is-long-countdown' : ''}" type="button" data-live-index="${livesData.indexOf(live)}" aria-label="查看 ${escapeHTML(live.name).replace(/"/g, '&quot;')} 的演出详情">
        <span class="upcoming-live-visual" aria-hidden="true">
          ${visual ? `<img src="${escapeHTML(visual).replace(/"/g, '&quot;')}" alt="">` : `<span class="upcoming-live-visual-placeholder"><i></i><strong>${escapeHTML(live.name)}</strong><small>UNKNOWN</small></span>`}
        </span>
        <span class="upcoming-live-content">
          <strong class="upcoming-live-title"${window.hasKana(live.name) ? ' lang="ja"' : ""}>${escapeHTML(live.name)}</strong>
          ${live.tag || live.venue || live.description || poster ? `<span class="upcoming-live-details">
            <span class="upcoming-live-meta">
              <span class="spot-phase">${date} ${window.concertPhase(liveDay(live))}</span>
              ${live.tag ? `<span class="upcoming-live-tag">${escapeHTML(live.tag)}</span>` : ''}
              ${live.venue ? `<span class="upcoming-live-venue"${window.hasKana(live.venue) ? ' lang="ja"' : ""}>⌖ ${escapeHTML(live.venue)}</span>` : ''}
              ${live.description ? `<span class="upcoming-live-description">${escapeHTML(live.description)}</span>` : ''}
            </span>
            ${poster ? `<span class="upcoming-live-poster" aria-hidden="true"><img src="${escapeHTML(poster).replace(/"/g, '&quot;')}" alt=""></span>` : ''}
          </span>` : ''}
          <span class="upcoming-live-open">EXPLORE LIVE <b data-native-emoji aria-hidden="true">↗</b></span>
        </span>
        <span class="upcoming-live-countdown"${countdownStyle} aria-label="${today ? '演出就在今天' : `距离演出还有 ${days} 天`}">
          ${today ? '<strong>LIVE<br>TODAY</strong><small>THE STAGE IS READY</small>' : `<small>COUNTDOWN</small><strong>${days}</strong><small>DAYS TO GO</small>`}
        </span>
      </button>`;
  }

  function renderUpcomingLiveSpotlight() {
    const lives = livesData
      .filter(live => {
        const days = daysUntilLive(live);
        return String(live.name || "").trim() && days !== null && days >= 0;
      })
      .sort((a, b) => liveDay(a) - liveDay(b));
    window.clearInterval(upcomingRotationTimer);
    window.clearTimeout(upcomingTransitionTimer);
    if (!lives.length) {
      upcomingLiveSpotlight.hidden = true;
      upcomingLiveSpotlight.innerHTML = "";
      upcomingLiveSpotlight.onmouseenter = null;
      upcomingLiveSpotlight.onmouseleave = null;
      return;
    }
    upcomingLiveSpotlight.hidden = false;
    let activeIndex = 0;
    renderUpcomingLiveCard(lives, activeIndex);
    upcomingLiveSpotlight.onclick = event => {
      const step = event.target.closest("[data-step]")?.dataset.step;
      if (!step) return;
      pauseRotation();
      activeIndex = (activeIndex + Number(step) + lives.length) % lives.length;
      renderUpcomingLiveCard(lives, activeIndex);
      upcomingLiveSpotlight.querySelector('[data-step="' + step + '"]').focus({preventScroll:true});
    };
    upcomingLiveSpotlight.onfocusin = pauseRotation;
    upcomingLiveSpotlight.onfocusout = () => requestAnimationFrame(resumeRotation);
    function rotateLive() {
      const card = upcomingLiveSpotlight.querySelector(".upcoming-live-card");
      const showNext = function() {
        activeIndex = (activeIndex + 1) % lives.length;
        renderUpcomingLiveCard(lives, activeIndex);
      };
      if (!card) return showNext();
      card.classList.add("is-leaving");
      upcomingTransitionTimer = window.setTimeout(showNext, 420);
    }
    function pauseRotation() {
      window.clearInterval(upcomingRotationTimer);
      window.clearTimeout(upcomingTransitionTimer);
      upcomingLiveSpotlight.querySelector(".upcoming-live-card")?.classList.remove("is-leaving");
    }
    function resumeRotation() {
      if (matchMedia("(prefers-reduced-motion: reduce)").matches || lives.length < 2 || upcomingLiveSpotlight.matches(":focus-within,:hover")) return;
      window.clearInterval(upcomingRotationTimer);
      upcomingRotationTimer = window.setInterval(rotateLive, 6000);
    }
    upcomingLiveSpotlight.onmouseenter = pauseRotation;
    upcomingLiveSpotlight.onmouseleave = resumeRotation;
    if (!upcomingLiveSpotlight.matches(":hover")) resumeRotation();
  }

  upcomingLiveSpotlight.addEventListener("click", event => {
    const card = event.target.closest("[data-live-index]");
    if (card) openDrawer(Number(card.dataset.liveIndex));
  });

  function scheduleUpcomingDayRefresh() {
    const nextDay = japanTodayTimestamp() + 86400000 - JAPAN_OFFSET_MS;
    window.setTimeout(() => {
      renderUpcomingLiveSpotlight();
      renderGallery();
      if (document.getElementById("statsOverlay").classList.contains("active")) renderStats();
      scheduleUpcomingDayRefresh();
    }, Math.max(1000, nextDay - Date.now() + 1000));
  }

  // ===== 筛选 =====
  let activeLiveTag = null;
  let liveSortReverse = false;
  let liveSearchQuery = "";

  function buildLiveFilter() {
    const bar = document.getElementById("liveFilterBar");
    if (!bar) return;
    // 收集所有唯一的 tag
    const tags = new Set();
    livesData.filter(hasCompleteLiveCard).forEach(l => { if (l.tag) tags.add(l.tag); });
    if (tags.size === 0) return;

    let html = '<div class="filter-group"><button class="main-tag active" data-tag=""><span class="diamond">◆</span> ALL</button></div>';
    const sorted = [...tags].sort();
    sorted.forEach((t) => {
      html += '<div class="separator"></div>';
      html += '<div class="filter-group"><button class="main-tag" data-tag="' + escapeHTML(t) + '"><span class="diamond">◆</span> ' + escapeHTML(t) + '</button></div>';
    });
    bar.innerHTML = html;

    bar.querySelectorAll(".main-tag").forEach(btn => {
      btn.addEventListener("click", function() {
        bar.querySelectorAll(".main-tag").forEach(b => b.classList.remove("active"));
        this.classList.add("active");
        activeLiveTag = this.getAttribute("data-tag") || null;
        renderGallery();
      });
    });

    // 数据统计按钮（放在排序按钮左边，紧靠）
    const statsBtn = document.createElement("button");
    statsBtn.className = "live-stats-trigger";
    statsBtn.textContent = "演出统计";
    statsBtn.addEventListener("click", openStats);

    // 排序按钮
    const sortBtn = document.createElement("button");
    sortBtn.className = "sort-btn";
    sortBtn.style.marginLeft = "0";
    sortBtn.innerHTML = '<span>最早在前</span>';
    sortBtn.addEventListener("click", () => {
      liveSortReverse = !liveSortReverse;
      sortBtn.innerHTML = liveSortReverse ? '<span>最新在前</span>' : '<span>最早在前</span>';
      renderGallery();
    });
    const filterActions = document.createElement("div");
    filterActions.className = "filter-actions";
    const searchBox = document.createElement("div");
    searchBox.className = "search-box live-search-box";
    searchBox.innerHTML = '<span class="search-icon" aria-hidden="true">⌕</span><input type="search" placeholder="搜索 Live…" autocomplete="off">';
    searchBox.querySelector("input").addEventListener("input", function () {
      liveSearchQuery = this.value.trim().toLocaleLowerCase();
      renderGallery();
    });
    const resultCount = document.createElement("span");
    resultCount.className = "result-count";
    resultCount.id = "liveResultCount";
    filterActions.append(searchBox, resultCount, statsBtn, sortBtn);
    bar.appendChild(filterActions);
  }

  // ===== 渲染画廊 =====
  let galleryOrder = [];
  function renderGallery() {
    gallery.innerHTML = "";
    let filtered = livesData.filter(hasCompleteLiveCard);
    galleryOrder = [];
    if (activeLiveTag) {
      filtered = filtered.filter(l => l.tag === activeLiveTag);
    }
    if (liveSearchQuery) {
      filtered = filtered.filter(live => window.wiIncludes(window.wiSearchKey([
        live.name, live.date, live.venue, live.tag, live.description,
        ...(live.setlist || []).map(track => track.title)
      ].join(" ")), window.wiSearchKey(liveSearchQuery)));
    }
    const liveResultCount = document.getElementById("liveResultCount");
    if (liveResultCount) liveResultCount.textContent = filtered.length + " 条结果";
    if (filtered.length === 0) {
      gallery.appendChild(noResults);
      noResults.style.display = "block";
      return;
    }
    noResults.style.display = "none";

    // 按日期排列
    filtered.sort((a, b) => {
      const cmp = parseDateStamp(a.date) - parseDateStamp(b.date);
      return liveSortReverse ? -cmp : cmp;
    });

    galleryOrder = filtered;
    filtered.forEach((live, i) => {
      // 使用原始索引以便打开抽屉
      const origIdx = livesData.indexOf(live);
      const days = daysUntilLive(live);
      const isUpcoming = days !== null && days > 0;
      const card = document.createElement("article");
      card.tabIndex = 0;
      card.setAttribute("role", "button");
      card.addEventListener("keydown", event => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          openDrawer(origIdx);
        }
      });
      card.className = "live-card" + (isUpcoming ? " is-upcoming" : "");
      card.innerHTML = `
        <div class="card-image${live.tag ? ' tag-' + live.tag.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/-+$/, '') : ''}" onclick="openDrawer(${origIdx})">
          ${live.poster ? `<img src="${escapeHTML(live.poster)}" alt="${escapeHTML(live.name)}" loading="${i < 4 ? 'eager' : 'lazy'}" decoding="async">` : `<div class="card-placeholder"><i></i><strong>${escapeHTML(live.name)}</strong><small>UNKNOWN</small></div>`}
          ${isUpcoming ? `<span class="card-upcoming-countdown">${days} 天后</span>` : ''}
        </div>
        <div class="card-info" onclick="openDrawer(${origIdx})">
          <div class="card-date">${stripTime(escapeHTML(live.date))}</div>
          <h2 class="card-title"${window.hasKana(live.name) ? ' lang="ja"' : ""}>${escapeHTML(live.name)}</h2>
          <div class="card-meta-row">${live.tag ? `<span class="card-tag">${escapeHTML(live.tag)}</span>` : ""}<span class="card-venue"${window.hasKana(live.venue) ? ' lang="ja"' : ""}>${escapeHTML(live.venue)}</span></div>
        </div>`;
      gallery.appendChild(card);
    });
  }

  // Live 页面保留原有入口名，具体 DOM、渲染与嵌套灯箱均由共享组件负责。
  window.openDrawer = function(index, updateHash = true) {
    const opened = LiveDrawer.open(index, {
      lives: livesData,
      pageOrder: galleryOrder,
      openVenue: showLiveVenue,
      songs: WijipediaData.get("songs") || [],
      discography: WijipediaData.get("discography") || [],
      updateHash
    });
    if (opened) WijipediaData.loadRelated(["songs", "discography", "interview"], function (data) {
      LiveDrawer.refreshContext({ songs: data.songs, discography: data.discography });
    });
    return opened;
  };

  buildLiveFilter();
  renderGallery();
  renderUpcomingLiveSpotlight();
  scheduleUpcomingDayRefresh();
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) {
      renderUpcomingLiveSpotlight();
      renderGallery();
    }
  });

  // Something New 入口：使用可读的 live_name 定位，并直接打开 Live Drawer。
  const directLiveName = new URLSearchParams(window.location.search).get("live");
  if (directLiveName) {
    const directIdx = livesData.findIndex(l => l.name === directLiveName);
    const cleanUrl = new URL(window.location.href);
    cleanUrl.searchParams.delete("live");
    window.history.replaceState(null, "", cleanUrl.pathname + cleanUrl.search + cleanUrl.hash);
    if (directIdx >= 0) {
      openDrawer(directIdx);
    }
  }

  // 哈希自动打开：/live/index.html#live=HASH_ID
  if (!directLiveName && window.location.hash.startsWith('#live=')) {
    const hashId = decodeURIComponent(window.location.hash.slice(6));
    const idx = livesData.findIndex(l => l.hash_id === hashId);
    if (idx >= 0) setTimeout(function() { openDrawer(idx); }, 200);
  }

// ==================== 数据统计 ====================
  // 全屏沉浸式统计浮窗（参考 interview 的 cinematic-overlay + Live Statistics 交互原型）

  function statsScopeOf(live) {
    const t = (live.tag || "").toLowerCase();
    if (t.indexOf("one man") >= 0) return "one-man";
    if (t.indexOf("fes") >= 0) return "fes";
    if (t.indexOf("bang dream") >= 0 || t.indexOf("bandori") >= 0 || t.indexOf("mygo") >= 0) return "bandori";
    return "other";
  }

  function statsNormId(s) { return (s || "").replace(/\s+/g, ""); }

  const STATS_SONG_BY_KEY = {};
  function indexStatsSongs(songs) {
    Object.keys(STATS_SONG_BY_KEY).forEach(key => { delete STATS_SONG_BY_KEY[key]; });
    songs.forEach(s => { if (s.name_jp) STATS_SONG_BY_KEY[statsNormId(s.name_jp)] = s; });
  }
  function statsSongMeta(title) { return STATS_SONG_BY_KEY[statsNormId(title)] || null; }

  function statsIsSong(e) { return !!(e && e.num && /^M\d/.test(e.num)); }

  // 统计只计算原创曲：排除翻唱曲、以及未收录进歌曲库（songs）的曲子（如 Greensleeves）
  function statsIsOriginal(s) { return !!(s && (s.type || "").toLowerCase() !== "cover"); }
  function statsIsCountedSong(e) {
    if (!statsIsSong(e)) return false;
    const meta = statsSongMeta(e.title);
    return !!(meta && statsIsOriginal(meta));
  }

  function statsStampToDate(s) {
    const y = Math.floor(s / 10000), m = Math.floor((s % 10000) / 100), d = s % 100;
    return new Date(Date.UTC(y, m - 1, d));
  }
  function statsStampDisplay(s, sep) {
    if (!s) return "—";
    const y = Math.floor(s / 10000), m = Math.floor((s % 10000) / 100), d = s % 100;
    const ss = sep || "/";
    return y + ss + String(m).padStart(2, "0") + ss + String(d).padStart(2, "0");
  }
  function statsDayDiff(a, b) {
    const da = (typeof a === "number") ? statsStampToDate(a) : a;
    const db = (typeof b === "number") ? statsStampToDate(b) : b;
    return Math.round((db - da) / 86400000);
  }
  function statsTodayStamp() {
    const d = new Date(japanTodayTimestamp());
    return d.getUTCFullYear() * 10000 + (d.getUTCMonth() + 1) * 100 + d.getUTCDate();
  }
  function statsMonthKey(dateStr) {
    const m = (dateStr || "").match(/(\d{4})[\/\-](\d{1,2})/);
    return m ? m[1] + "-" + m[2].padStart(2, "0") : "";
  }
  function statsAttr(s) {
    return escapeHTML(s).replace(/"/g, "&quot;").replace(/\n/g, "&#10;");
  }
  function statsShortName(name) {
    if (!name) return "";
    const n = name.replace(/^Ave Mujica\s*/i, "").trim();
    return n || name;
  }

  // 全局 LIVE DEBUT（每首唯一）：以 setlist 的 highlight_label 标记 "Live debut" 为准，跨全部 Live
  const STATS_DEBUT = {};
  function refreshStatsDebuts() {
    Object.keys(STATS_DEBUT).forEach(songId => { delete STATS_DEBUT[songId]; });
    const today = japanTodayTimestamp();
    livesData.forEach(live => {
      const date = liveDay(live);
      if (date === null || date > today) return;
      const stamp = parseDateStamp(live.date);
      statsSongEntries(live).forEach(e => {
        if (e.isDebut) STATS_DEBUT[e.songId] = { stamp: stamp, date: live.date, liveName: live.name, live: live };
      });
    });
  }

  let statsScope = "all";
  let statsView = "overview";
  let statsCompareA = null;
  let statsCompareB = null;

  function statsScopedLives() {
    const today = japanTodayTimestamp();
    return livesData.filter(live => {
      const date = liveDay(live);
      return date !== null && date <= today && (statsScope === "all" || statsScopeOf(live) === statsScope);
    });
  }

  function statsSongEntries(live) {
    const entries = (live.setlist || []).filter(statsIsCountedSong);
    return entries.map((e, i) => {
      const meta = statsSongMeta(e.title);
      const title = meta ? meta.name_jp : (e.title || "").trim();
      return {
        title: title,
        songId: statsNormId(title),
        position: i + 1,
        isOpener: i === 0,
        isCloser: i === entries.length - 1,
        isDebut: /debut|unreleased/i.test(e.highlight_label || ""),
        meta: meta
      };
    });
  }

  function computeStats() {
    refreshStatsDebuts();
    const scoped = statsScopedLives().slice().sort((a, b) => parseDateStamp(a.date) - parseDateStamp(b.date));
    // description 仅描述演出或现存影像，不代表 Setlist 是否完整，禁止据此排除统计。
    const analyzedLives = scoped;
    const months = {};
    const songMap = {};
    const liveSongs = [];

    scoped.forEach(live => {
      const mk = statsMonthKey(live.date);
      if (mk) months[mk] = (months[mk] || 0) + 1;
    });

    analyzedLives.forEach(live => {
      const entries = statsSongEntries(live);
      const stamp = parseDateStamp(live.date);
      liveSongs.push({ live: live, entries: entries, stamp: stamp });
      entries.forEach(e => {
        let sm = songMap[e.songId];
        if (!sm) {
          sm = { songId: e.songId, title: e.title, meta: e.meta, count: 0, firstStamp: stamp, firstDate: live.date, firstLiveName: live.name,
                 lastStamp: stamp, lastDate: live.date, opener: 0, closer: 0, stamps: [] };
          songMap[e.songId] = sm;
        }
        sm.count++;
        if (e.isOpener) sm.opener++;
        if (e.isCloser) sm.closer++;
        if (stamp < sm.firstStamp) { sm.firstStamp = stamp; sm.firstDate = live.date; sm.firstLiveName = live.name; }
        if (stamp > sm.lastStamp) { sm.lastStamp = stamp; sm.lastDate = live.date; }
        sm.stamps.push(stamp);
      });
    });

    const songList = Object.keys(songMap).map(k => songMap[k]);
    songList.forEach(sm => {
      sm.stamps.sort((a, b) => a - b);
      const d = STATS_DEBUT[sm.songId];
      sm.debutStamp = d ? d.stamp : sm.firstStamp;
    });

    const combos = {};
    analyzedLives.forEach(live => {
      const entries = statsSongEntries(live);
      for (let i = 0; i < entries.length - 1; i++) {
        const key = entries[i].title + " → " + entries[i + 1].title;
        combos[key] = (combos[key] || 0) + 1;
      }
    });

    return { scoped: scoped, songMap: songMap, songList: songList, liveSongs: liveSongs, combos: combos, months: months };
  }

  function statsCountSort(a, b) {
    if (b.count !== a.count) return b.count - a.count;
    if (b.lastStamp !== a.lastStamp) return b.lastStamp - a.lastStamp;
    if (a.firstStamp !== b.firstStamp) return a.firstStamp - b.firstStamp;
    return a.songId < b.songId ? -1 : (a.songId > b.songId ? 1 : 0);
  }

  // ===== 打开 / 关闭 =====
  function showLiveVenue(live) {
    // 保留演出详情，避免关闭根弹层触发 history.back()，连同图鉴一起退出。
    document.querySelector('#statsTabs [data-view="venues"]').click();
    if (statsScope !== "all" && statsScope !== statsScopeOf(live)) {
      document.querySelector('#statsScopes [data-scope="all"]').click();
    }
    openStats(live);
  }

  function openStats(venueLive) {
    const overlay = document.getElementById("statsOverlay");
    const body = document.getElementById("statsBody");
    OverlayManager.open({
      type: "stats", id: "live", manageHash: false,
      activate: function() { overlay.classList.add("active"); },
      deactivate: function() { overlay.classList.remove("active"); overlay.setAttribute("aria-hidden", "true"); },
      getElement: function() { return overlay; }
    });
    body.scrollTop = 0;
    body.innerHTML = '<div class="stats-loading">正在载入歌曲资料…</div>';
    WijipediaData.load("songs").then(function(data) {
      indexStatsSongs(data.songs);
      renderStats();
      if (venueLive?.venue && OverlayManager.isTop("stats", "live")) VenueAtlas.focusLive(venueLive);
    }).catch(function(error) { reportDataLoadError(error, body); });
  }
  function closeStats() {
    OverlayManager.close("stats", "live");
  }
  window.closeStats = closeStats;
  window.openStats = openStats;

  document.getElementById("statsCloseBtn").addEventListener("click", closeStats);
  document.getElementById("statsOverlay").addEventListener("click", function(e) {
    if (e.target === this) closeStats();
  });
  document.addEventListener("keydown", function(e) {
    if (e.key === "Escape" && !e.defaultPrevented && OverlayManager.isTop("stats", "live")) {
      closeStats();
    }
  });

  (function wireStatsControls() {
    const scopes = document.querySelectorAll("#statsScopes .stats-chip");
    scopes.forEach(chip => chip.addEventListener("click", function() {
      scopes.forEach(c => c.classList.remove("active"));
      this.classList.add("active");
      statsScope = this.getAttribute("data-scope");
      statsCompareA = null;
      statsCompareB = null;
      renderStats();
    }));
    const tabs = document.querySelectorAll("#statsTabs .stats-tab");
    tabs.forEach(tab => tab.addEventListener("click", function() {
      tabs.forEach(t => t.classList.remove("active"));
      this.classList.add("active");
      statsView = this.getAttribute("data-view");
      document.querySelectorAll("#statsBody .stats-view").forEach(v => {
        v.classList.toggle("active", v.id === "view-" + statsView);
      });
      document.getElementById("statsBody").scrollTop = 0;
    }));
  })();

  // ===== 渲染入口 =====
  function renderStats() {
    const body = document.getElementById("statsBody");
    if (typeof livesData === "undefined" || typeof songsData === "undefined") {
      body.innerHTML = '<div class="stats-loading">No data available</div>';
      return;
    }
    const S = computeStats();
    body.innerHTML =
      '<div class="stats-view active" id="view-overview">' + renderOverview(S) + '</div>' +
      '<div class="stats-view" id="view-evolution">' + renderEvolution(S) + '</div>' +
      '<div class="stats-view" id="view-compare">' + renderCompare(S) + '</div>' +
      '<div class="stats-view" id="view-repertoire">' + renderRepertoire(S) + '</div>' +
      '<div class="stats-view" id="view-venues"></div>';
    VenueAtlas.mount(document.getElementById('view-venues'), {
      lives: livesData, scope: statsScope, scopeOf: statsScopeOf,
      dayOf: liveDay, today: japanTodayTimestamp(),
      openLive: function(index) { openDrawer(index); }
    });
    document.querySelectorAll("#statsBody .stats-view").forEach(v => {
      v.classList.toggle("active", v.id === "view-" + statsView);
    });
    wireCompare(S);
  }

  // ==================== OVERVIEW ====================
  function renderOverview(S) {
    const dateStart = S.scoped.length ? parseDateStamp(S.scoped[0].date) : 0;
    const dateEnd = S.scoped.length ? parseDateStamp(S.scoped[S.scoped.length - 1].date) : 0;
    const dateRange = dateStart ? (statsStampDisplay(dateStart, "/") + " — " + statsStampDisplay(dateEnd, "/")) : "—";

    const mostPlayed = S.songList.slice().sort(statsCountSort)[0];

    let longestLive = null, longestLen = 0;
    S.liveSongs.forEach(ls => { if (ls.entries.length > longestLen) { longestLen = ls.entries.length; longestLive = ls; } });

    const activeRepertoire = S.songList.length;

    let html = '<div class="metric-grid">' +
      '<article class="metric"><div class="metric-label">Recorded Lives</div><div class="metric-value red">' + S.scoped.length + '</div><div class="metric-note">' + dateRange + '</div></article>' +
      '<article class="metric"><div class="metric-label">Most Performed</div><div class="metric-value metric-value--title" lang="ja">' + (mostPlayed ? escapeHTML(mostPlayed.title) : "—") + '</div><div class="metric-note">全档案演出次数最多的歌曲</div></article>' +
      '<article class="metric"><div class="metric-label">Longest Setlist</div><div class="metric-value">' + longestLen + '</div><div class="metric-note">单场曲目最多的演出</div></article>' +
      '<article class="metric"><div class="metric-label">Active Repertoire</div><div class="metric-value">' + activeRepertoire + '</div><div class="metric-note">当前演出曲库中的原创曲目</div></article>' +
      '</div>';

    // Live Records
    const records = [];
    if (longestLive) records.push({ idx: "REC // 01", title: statsShortName(longestLive.live.name), note: "LONGEST SETLIST · " + longestLen + " TRACKS" });
    const debutCount = {};
    Object.keys(STATS_DEBUT).forEach(songId => {
      const d = STATS_DEBUT[songId];
      if (statsScope !== "all" && statsScopeOf(d.live) !== statsScope) return;
      const key = d.liveName || d.date;
      debutCount[key] = (debutCount[key] || 0) + 1;
    });
    let debutLiveName = "", debutMax = 0;
    Object.keys(debutCount).forEach(n => { if (debutCount[n] > debutMax) { debutMax = debutCount[n]; debutLiveName = n; } });
    if (debutMax > 0) records.push({ idx: "REC // 02", title: statsShortName(debutLiveName), note: "MOST LIVE DEBUTS · " + debutMax + " TRACKS" });
    let dormSong = null, dormDays = -1;
    S.songList.forEach(sm => {
      for (let i = 1; i < sm.stamps.length; i++) {
        const gap = statsDayDiff(sm.stamps[i - 1], sm.stamps[i]);
        if (gap > dormDays) { dormDays = gap; dormSong = sm; }
      }
    });
    if (dormSong && dormDays >= 0) records.push({ idx: "REC // 03", title: dormSong.title, note: "LONGEST DORMANCY · " + dormDays + " DAYS" });
    let shiftMax = -1, shiftLive = null;
    for (let i = 1; i < S.liveSongs.length; i++) {
      const a = new Set(S.liveSongs[i - 1].entries.map(e => e.songId));
      const b = new Set(S.liveSongs[i].entries.map(e => e.songId));
      let common = 0;
      a.forEach(x => { if (b.has(x)) common++; });
      const uni = new Set([...a, ...b]);
      const dist = uni.size ? (1 - common / uni.size) : 0;
      if (dist > shiftMax) { shiftMax = dist; shiftLive = S.liveSongs[i].live; }
    }
    if (shiftLive) records.push({ idx: "REC // 04", title: statsShortName(shiftLive.name), note: "LARGEST SETLIST SHIFT · " + Math.round(shiftMax * 100) + "%" });

    if (records.length) {
      html += '<section class="section">' +
        '<div class="section-head"><div><div class="kicker">ARCHIVE RECORDS</div><h2>Live Records</h2></div><div class="section-note">演出级纪录集中置顶；筛选演出类型后，纪录和下方数据同步更新。</div></div>' +
        '<div class="records">' + records.map(r =>
          '<article class="record"><div class="record-index">' + r.idx + '</div><strong>' + escapeHTML(r.title) + '</strong><span>' + escapeHTML(r.note) + '</span></article>'
        ).join("") + '</div></section>';
    }

    // Most Played Songs
    const topSongs = S.songList.slice().sort(statsCountSort).slice(0, 10);
    const maxCount = topSongs.length ? topSongs[0].count : 1;
    html += '<div class="two-col">';
    html += '<section class="section"><div class="section-head"><div><div class="kicker">TRACK FREQUENCY</div><h2>Most Played Songs</h2></div></div><div class="bars">' +
      topSongs.map(sm => '<div class="bar-row"><div class="bar-name" lang="ja" title="' + statsAttr(sm.title) + '">' + escapeHTML(sm.title) + '</div><div class="bar-track"><div class="bar-fill" style="width:' + Math.round(sm.count / maxCount * 100) + '%"></div></div><div class="bar-count">' + sm.count + '</div></div>').join("") +
      '</div></section>';

    // Openers & Closers
    const topOpeners = S.songList.slice().filter(x => x.opener > 0).sort((a, b) => b.opener - a.opener || statsCountSort(a, b)).slice(0, 5);
    const topClosers = S.songList.slice().filter(x => x.closer > 0).sort((a, b) => b.closer - a.closer || statsCountSort(a, b)).slice(0, 5);
    const openerItems = topOpeners.length ? topOpeners.map(x => '<li><span lang="ja">' + escapeHTML(x.title) + '</span><span class="count">' + x.opener + '</span></li>').join("") : '<li class="stats-empty-note">NO DATA</li>';
    const closerItems = topClosers.length ? topClosers.map(x => '<li><span lang="ja">' + escapeHTML(x.title) + '</span><span class="count">' + x.closer + '</span></li>').join("") : '<li class="stats-empty-note">NO DATA</li>';
    html += '<section class="section"><div class="section-head"><div><div class="kicker">POSITION FREQUENCY</div><h2>Openers &amp; Closers</h2></div></div><div class="split-list">' +
      '<div><h3>[ OPENER ]</h3><ul class="data-list">' + openerItems + '</ul></div>' +
      '<div><h3>[ CLOSER ]</h3><ul class="data-list">' + closerItems + '</ul></div>' +
      '</div></section>';
    html += '</div>';

    // Frequent Combos
    const topCombos = Object.entries(S.combos).sort((a, b) => b[1] - a[1]).slice(0, 8);
    html += '<section class="section"><div class="section-head"><div><div class="kicker">SEQUENCE PATTERNS</div><h2>Frequent Combos</h2></div><div class="section-note">相邻出现次数最多的歌曲组合，用于观察固定衔接和 Setlist 编排习惯。</div></div>' +
      (topCombos.length ? '<ul class="data-list">' + topCombos.map(c => '<li><span>' + escapeHTML(c[0].split(" → ")[0]) + ' <b class="combo-arrow">→</b> ' + escapeHTML(c[0].split(" → ")[1]) + '</span><span class="count">' + c[1] + '</span></li>').join("") + '</ul>' : '<p class="stats-empty-note">NO DATA</p>') +
      '</section>';

    // Activity Heatmap
    html += renderHeatmap(S);

    return html;
  }

  function renderHeatmap(S) {
    const STATS_MONTHS = ["01","02","03","04","05","06","07","08","09","10","11","12"];
    const years = {};
    Object.keys(S.months).forEach(mk => { years[mk.slice(0, 4)] = true; });
    const yearList = Object.keys(years).sort();
    let cells = '<span></span>' + STATS_MONTHS.map(m => '<span class="label">' + m + '</span>').join("");
    yearList.forEach(y => {
      cells += '<span class="year">' + y + '</span>';
      STATS_MONTHS.forEach(m => {
        const c = S.months[y + "-" + m] || 0;
        const lvl = c === 0 ? 0 : (c === 1 ? 1 : (c === 2 ? 2 : (c === 3 ? 3 : 4)));
        cells += '<span class="heat l' + lvl + '" title="' + y + "." + m + " · " + c + ' LIVE' + (c === 1 ? "" : "S") + '"></span>';
      });
    });
    return '<section class="section"><div class="section-head"><div><div class="kicker">ACTIVITY BY MONTH</div><h2>Activity Heatmap</h2></div><div class="section-note">颜色表达当月演出次数；悬停格子显示数值。</div></div>' +
      '<div class="heatmap-wrap"><div class="heatmap">' + cells + '</div></div></section>';
  }

  // ==================== EVOLUTION ====================
  function renderEvolution(S) {
    const cols = S.liveSongs;
    const rows = S.songList.slice().sort(function(a, b) {
      if (a.debutStamp !== b.debutStamp) return a.debutStamp - b.debutStamp;
      const ra = (a.meta && a.meta.release_date) ? parseDateStamp(a.meta.release_date) : 0;
      const rb = (b.meta && b.meta.release_date) ? parseDateStamp(b.meta.release_date) : 0;
      if (ra !== rb) return (ra || 99999999) - (rb || 99999999);
      return a.songId < b.songId ? -1 : (a.songId > b.songId ? 1 : 0);
    });

    if (!cols.length) {
      return '<section class="section"><div class="section-head"><div><div class="kicker">SETLIST CHRONOLOGY</div><h2>Setlist Evolution</h2></div></div><p class="stats-empty-note">当前范围无可用于矩阵的 Setlist 数据。</p></section>';
    }

    let head = '<thead><tr><th>SONG / LIVE</th>';
    cols.forEach(ls => {
      head += '<th title="' + statsAttr(ls.live.name + " · " + statsStampDisplay(ls.stamp, "/")) + '">' + statsAttr(ls.live.for_short || statsShortName(ls.live.name)) + '</th>';
    });
    head += '</tr></thead>';

    let tbody = '<tbody>';
    rows.forEach(song => {
      tbody += '<tr><td lang="ja" title="' + statsAttr(song.title) + '">' + escapeHTML(song.title) + '</td>';
      cols.forEach(ls => {
        const entries = ls.entries.filter(e => e.songId === song.songId);
        if (!entries.length) { tbody += '<td></td>'; return; }
        const debut = ls.stamp === song.debutStamp;
        const isOpener = entries.some(e => e.isOpener);
        const isCloser = entries.some(e => e.isCloser);
        const repeated = entries.length > 1;
        const positions = entries.map(e => e.position);
        const cls = (debut ? 'debut' : 'played') + (isOpener ? ' opener' : '') + (isCloser ? ' closer' : '') + (repeated ? ' repeated' : '');
        const label = debut ? (repeated ? 'D×' + entries.length : 'D') : positions.join('/');
        const positionLabel = repeated ? ('POSITIONS ' + positions.join(' / ') + ' · PLAYED ' + entries.length + '×') : ('POSITION ' + positions[0]);
        const tip = ls.live.name + " · " + statsStampDisplay(ls.stamp, "/") + "\n" + song.title + "\n" + (debut ? 'LIVE DEBUT · ' : '') + positionLabel + (isOpener ? ' · OPENER' : '') + (isCloser ? ' · CLOSER' : '');
        tbody += '<td class="' + cls + '" title="' + statsAttr(tip) + '">' + label + '</td>';
      });
      tbody += '</tr>';
    });
    tbody += '</tbody>';

    return '<section class="section">' +
      '<div class="section-head"><div><div class="kicker">SETLIST CHRONOLOGY</div><h2>Setlist Evolution</h2></div><div class="section-note">横轴为演出，纵轴为歌曲。D 为首次演奏，红色斜纹为开场曲，白色斜纹为收尾曲；同场重复演奏以 1/13 形式列出全部位置。</div></div>' +
      '<div class="matrix-tools"><div class="legend"><span><b>D</b> LIVE DEBUT</span><span><b class="swt swt-open"></b> OPENER</span><span><b class="swt swt-close"></b> CLOSER</span><span><b>01—</b> SETLIST POSITION</span><span><b>1/13</b> REPEATED</span></div><div class="stats-file-id">' + rows.length + ' TRACKS × ' + cols.length + ' LIVES</div></div>' +
      '<div class="matrix-scroll"><table class="matrix">' + head + tbody + '</table></div>' +
      '</section>';
  }

  // ==================== COMPARE ====================
  function renderCompare(S) {
    if (!S.liveSongs.length) {
      return '<section class="section"><div class="section-head"><div><div class="kicker">PAIR ANALYSIS</div><h2>Live Comparison</h2></div></div><p class="stats-empty-note">当前范围无可用于对比的 Setlist 数据。</p></section>';
    }
    const opts = S.liveSongs.map((ls, i) => '<option value="' + i + '">' + escapeHTML(statsStampDisplay(ls.stamp, "/") + " · " + statsShortName(ls.live.name)) + '</option>').join("");
    return '<section class="section">' +
      '<div class="section-head"><div><div class="kicker">PAIR ANALYSIS</div><h2>Live Comparison</h2></div><div class="section-note">适合比较双日公演、巡演不同地区，以及专场与音乐节版本的差异。</div></div>' +
      '<div class="select-row"><label>Archive A<select id="statsSelectA">' + opts + '</select></label><div class="versus">VS</div><label>Archive B<select id="statsSelectB">' + opts + '</select></label></div>' +
      '<div class="comparison-metrics">' +
      '<div class="mini-metric"><b id="statsSim">—</b><span>SETLIST SIMILARITY</span></div>' +
      '<div class="mini-metric"><b id="statsCommon">—</b><span>COMMON TRACKS</span></div>' +
      '<div class="mini-metric"><b id="statsOnlyACount">—</b><span>ARCHIVE A ONLY</span></div>' +
      '<div class="mini-metric"><b id="statsOnlyBCount">—</b><span>ARCHIVE B ONLY</span></div>' +
      '</div>' +
      '<div class="compare-columns"><div class="compare-col"><h3>[ A ONLY ]</h3><ul id="statsOnlyA"></ul></div><div class="compare-col common"><h3>[ SHARED REPERTOIRE ]</h3><ul id="statsShared"></ul></div><div class="compare-col"><h3>[ B ONLY ]</h3><ul id="statsOnlyB"></ul></div></div>' +
      '</section>';
  }

  function wireCompare(S) {
    const selA = document.getElementById("statsSelectA");
    const selB = document.getElementById("statsSelectB");
    if (!selA || !selB) return;
    if (statsCompareA === null || statsCompareA >= S.liveSongs.length) statsCompareA = 0;
    if (statsCompareB === null || statsCompareB >= S.liveSongs.length) statsCompareB = S.liveSongs.length >= 2 ? S.liveSongs.length - 1 : 0;
    if (statsCompareA === statsCompareB && S.liveSongs.length >= 2) statsCompareB = 1;
    selA.value = String(statsCompareA);
    selB.value = String(statsCompareB);
    syncCompareAnchor(selB);
    const update = function() {
      statsCompareA = parseInt(selA.value, 10);
      statsCompareB = parseInt(selB.value, 10);
      syncCompareAnchor(selB);
      updateCompare(S);
    };
    selA.addEventListener("change", update);
    selB.addEventListener("change", update);
    selB.addEventListener("focus", function() { syncCompareAnchor(selB); });
    selB.addEventListener("mousedown", function() { syncCompareAnchor(selB); });
    updateCompare(S);
  }

  function syncCompareAnchor(selB) {
    if (!selB) return;
    Array.from(selB.options).forEach(function(option, index) {
      const baseLabel = option.getAttribute("data-base-label") || option.textContent.replace(/^↳ A · /, "");
      option.setAttribute("data-base-label", baseLabel);
      const isAnchor = index === statsCompareA;
      option.textContent = isAnchor ? "↳ A · " + baseLabel : baseLabel;
      option.classList.toggle("stats-compare-anchor", isAnchor);
    });
    const anchor = selB.options[statsCompareA];
    if (anchor && typeof anchor.scrollIntoView === "function") {
      requestAnimationFrame(function() {
        anchor.scrollIntoView({ block: "center", inline: "nearest" });
      });
    }
  }

  function updateCompare(S) {
    const A = S.liveSongs[statsCompareA];
    const B = S.liveSongs[statsCompareB];
    if (!A || !B) return;
    const aEntries = A.entries, bEntries = B.entries;
    const bSet = new Set(bEntries.map(e => e.songId));
    const aSet = new Set(aEntries.map(e => e.songId));
    const common = [], onlyA = [], onlyB = [];
    const seenCommon = new Set();
    aEntries.forEach(e => {
      if (bSet.has(e.songId)) {
        if (!seenCommon.has(e.songId)) {
          seenCommon.add(e.songId);
          const bEntry = bEntries.find(x => x.songId === e.songId);
          common.push({ title: e.title, aPos: e.position, bPos: bEntry ? bEntry.position : 0 });
        }
      } else if (!onlyA.some(x => x.title === e.title)) {
        onlyA.push({ title: e.title });
      }
    });
    bEntries.forEach(e => {
      if (!aSet.has(e.songId) && !onlyB.some(x => x.title === e.title)) onlyB.push({ title: e.title });
    });
    const union = new Set([...aSet, ...bSet]);
    const similarity = union.size ? Math.round(common.length / union.size * 100) : 0;
    document.getElementById("statsSim").textContent = similarity + "%";
    document.getElementById("statsCommon").textContent = common.length;
    document.getElementById("statsOnlyACount").textContent = onlyA.length;
    document.getElementById("statsOnlyBCount").textContent = onlyB.length;
    const pad = n => String(n).padStart(2, "0");
    document.getElementById("statsOnlyA").innerHTML = onlyA.length ? onlyA.map(x => '<li lang="ja">' + escapeHTML(x.title) + '</li>').join("") : '<li>NO EXCLUSIVE TRACKS</li>';
    document.getElementById("statsShared").innerHTML = common.length ? common.map(x => '<li><span lang="ja">' + escapeHTML(x.title) + '</span><small>A:' + pad(x.aPos) + ' / B:' + pad(x.bPos) + '</small></li>').join("") : '<li>NO SHARED TRACKS</li>';
    document.getElementById("statsOnlyB").innerHTML = onlyB.length ? onlyB.map(x => '<li lang="ja">' + escapeHTML(x.title) + '</li>').join("") : '<li>NO EXCLUSIVE TRACKS</li>';
  }

  // ==================== REPERTOIRE ====================
  function computeStreaks(S) {
    const result = [];
    S.songList.forEach(sm => {
      const seq = S.liveSongs.map(ls => ls.entries.some(e => e.songId === sm.songId));
      let longest = 0, cur = 0;
      seq.forEach(v => { if (v) { cur++; if (cur > longest) longest = cur; } else { cur = 0; } });
      let current = 0;
      for (let i = seq.length - 1; i >= 0; i--) { if (seq[i]) current++; else break; }
      const total = seq.filter(Boolean).length;
      result.push({ song: sm, seq: seq, longest: longest, current: current, total: total });
    });
    return result;
  }

  function renderRepertoire(S) {
    const today = statsTodayStamp();
    const playedIds = new Set(S.songList.map(x => x.songId));
    const unplayed = songsData.filter(s => {
      const rs = s.release_date ? parseDateStamp(s.release_date) : 0;
      return statsIsOriginal(s) && rs > 0 && rs <= today && s.name_jp && !playedIds.has(statsNormId(s.name_jp));
    }).sort((a, b) => parseDateStamp(a.release_date) - parseDateStamp(b.release_date));

    // 始终展示距离最后一次演出最久的 5 首；不设置休眠天数门槛。
    const dormant = S.songList.slice()
      .sort((a, b) => a.lastStamp - b.lastStamp)
      .slice(0, 5);

    const streaks = computeStreaks(S).filter(x => x.total > 0)
      .sort((a, b) => b.current - a.current || b.longest - a.longest || b.total - a.total);

    let gapSum = 0, gapCnt = 0;
    S.songList.forEach(sm => {
      const rs = sm.meta && sm.meta.release_date ? parseDateStamp(sm.meta.release_date) : 0;
      if (rs > 0) { gapSum += statsDayDiff(rs, sm.debutStamp); gapCnt++; }
    });
    const avgGap = gapCnt ? Math.round(gapSum / gapCnt) : null;

    const longestCurrent = streaks.length ? streaks[0] : null;

    let html = '<div class="comparison-metrics" style="margin-top:20px">' +
      '<div class="mini-metric"><b>' + unplayed.length + '</b><span>UNPLAYED TRACKS</span></div>' +
      '<div class="mini-metric"><b>' + dormant.length + '</b><span>TOP DORMANT TRACKS</span></div>' +
      '<div class="mini-metric"><b>' + (longestCurrent ? longestCurrent.current + " LIVE" : "0") + '</b><span>LONGEST CURRENT STREAK</span></div>' +
      '<div class="mini-metric"><b>' + (avgGap === null ? "—" : avgGap + "d") + '</b><span>AVERAGE DEBUT GAP</span></div>' +
      '</div>';

    // Release → Live Debut
    html += '<section class="section"><div class="section-head"><div><div class="kicker">RELEASE / PERFORMANCE GAP</div><h2>Release → LIVE DEBUT</h2></div><div class="section-note">从初次公布到首次登台的间隔时间</div></div><div class="matrix-scroll"><table class="debut-table">' +
      '<thead><tr><th>SONG</th><th>RELEASE</th><th>LIVE DEBUT</th><th>GAP</th><th>RELATIVE POSITION</th></tr></thead><tbody>';

    const debutSorted = songsData.filter(statsIsOriginal).sort((a, b) => {
      const ra = a.release_date ? parseDateStamp(a.release_date) : 0;
      const rb = b.release_date ? parseDateStamp(b.release_date) : 0;
      if (ra !== rb) return (ra || 99999999) - (rb || 99999999);
      return (a.name_jp || "") < (b.name_jp || "") ? -1 : 1;
    });

    debutSorted.forEach(s => {
      const rs = s.release_date ? parseDateStamp(s.release_date) : 0;
      const d = STATS_DEBUT[statsNormId(s.name_jp)];
      const debutStamp = d ? d.stamp : null;
      let gap = null, delta = "", cls = "";
      if (!rs) { delta = "RELEASE DATE UNKNOWN"; cls = "never"; }
      else if (!debutStamp) { delta = "NOT PERFORMED"; cls = "never"; }
      else {
        gap = statsDayDiff(rs, debutStamp);
        if (gap < 0) { delta = gap + " DAYS · LIVE FIRST"; cls = "early"; }
        else if (gap === 0) { delta = "SAME DAY"; }
        else { delta = "+" + gap + " DAYS"; }
      }
      // 时间轴
      let left = 48, width = 0;
      if (gap !== null) {
        const scale = 8;
        width = Math.min(48, Math.max(2, Math.abs(gap) / scale));
        if (gap < 0) left = Math.max(0, 48 - width);
        else left = 48;
      }
      const fillStyle = gap === null ? "" : ('left:' + left + '%;width:' + width + '%');
      html += '<tr><td lang="ja">' + escapeHTML(s.name_jp) + '</td><td>' + (rs ? escapeHTML(statsStampDisplay(rs, "/")) : "—") + '</td>' +
        '<td>' + (debutStamp ? escapeHTML(statsStampDisplay(debutStamp, "/")) : "—") + '</td>' +
        '<td class="delta ' + cls + '">' + escapeHTML(delta) + '</td>' +
        '<td class="timeline-cell"><div class="time-track"><span class="time-fill" style="' + fillStyle + '"></span></div></td></tr>';
    });
    html += '</tbody></table></div></section>';

    // Rarities & Unplayed
    const dormantItems = dormant.length ? dormant.map(sm => {
      const days = statsDayDiff(sm.lastStamp, today);
      return '<li><span lang="ja">' + escapeHTML(sm.title) + '<small>LAST · ' + escapeHTML(statsStampDisplay(sm.lastStamp, "/")) + '</small></span><span class="count">' + days + 'd</span></li>';
    }).join("") : '<li class="stats-empty-note">NO DORMANT TRACKS</li>';
    const unplayedItems = unplayed.length ? unplayed.map(s => '<li><span lang="ja">' + escapeHTML(s.name_jp) + '<small>RELEASE · ' + escapeHTML(statsStampDisplay(parseDateStamp(s.release_date), "/")) + '</small></span></li>').join("") : '<li class="stats-empty-note">NO UNPLAYED TRACKS</li>';
    html += '<section class="section"><div class="section-head"><div><div class="kicker">RARE &amp; ABSENT</div><h2>Rarities &amp; Unplayed Tracks</h2></div><div class="section-note">左侧固定展示距离最后一次演出最久的 5 首；右侧展示尚未登台的歌曲。</div></div>' +
      '<div class="split-list"><div><h3>[ TOP 5 DORMANT ]</h3><ul class="data-list">' + dormantItems + '</ul></div><div><h3>[ UNPLAYED ]</h3><ul class="data-list">' + unplayedItems + '</ul></div></div></section>';

    // Song Streaks
    const streakList = streaks.slice(0, 16);
    let streakHTML = "";
    if (!streakList.length) {
      streakHTML = '<p class="stats-empty-note">当前范围无可用于 Streak 统计的 Setlist 数据。</p>';
    } else {
      streakHTML = '<div class="streak-list">' + streakList.map(st => {
        const trackStyle = 'style="grid-template-columns:repeat(' + st.seq.length + ',1fr)"';
        const cells = st.seq.map((v, i) => {
          let c = "";
          if (v) c = (st.current > 0 && i >= st.seq.length - st.current) ? 'hot' : 'on';
          const ls = S.liveSongs[i];
          const tip = (ls ? (ls.live.name + " · " + statsStampDisplay(ls.stamp, "/")) : "") + (v ? " · 演奏" : " · 未演奏");
          return '<i class="' + c + '" title="' + statsAttr(tip) + '"></i>';
        }).join("");
        return '<div class="streak-row"><div class="streak-name" lang="ja">' + escapeHTML(st.song.title) + '</div><div class="streak-number">CUR <b>' + st.current + '</b> · MAX <b>' + st.longest + '</b></div><div class="streak-track" ' + trackStyle + '>' + cells + '</div></div>';
      }).join("") + '</div>';
    }
    html += '<section class="section"><div class="section-head"><div><div class="kicker">CONSECUTIVE APPEARANCES</div><h2>Song Streaks</h2></div><div class="section-note">每格代表一场完整演出。暗红为演奏，亮红为当前连续纪录，空格为缺席。</div></div>' + streakHTML + '</section>';

    return html;
  }
  window.addEventListener('hashchange', () => {
    let hash;
    try { hash=decodeURIComponent(location.hash.slice(1)); } catch { return; }
    OverlayManager.dismissForNavigation();
    if(!hash.startsWith('live='))return;
    const index=livesData.findIndex(item=>item.hash_id===hash.slice(5));
    if(index>=0)openDrawer(index);
  });
})();

;