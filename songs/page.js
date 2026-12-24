(function() {
  let sortAsc = true;  // 默认：时间正序（旧→新）
  let searchQuery = "";
  let activeType = null;  // null | "Original" | "Cover"
  let galleryOrder = [];
  const NEW_RELEASE_WINDOW_DAYS = 14;
  let newReleaseRotationTimer;
  let newReleaseTransitionTimer;

  // ===== 类型筛选按钮 =====
  document.getElementById("filterOriginal").addEventListener("click", function() {
    if (activeType === "Original") {
      activeType = null;
      this.classList.remove("active");
    } else {
      activeType = "Original";
      this.classList.add("active");
      document.getElementById("filterCover").classList.remove("active");
    }
    renderGallery();
  });
  document.getElementById("filterCover").addEventListener("click", function() {
    if (activeType === "Cover") {
      activeType = null;
      this.classList.remove("active");
    } else {
      activeType = "Cover";
      this.classList.add("active");
      document.getElementById("filterOriginal").classList.remove("active");
    }
    renderGallery();
  });

  // ===== 按年份分组 =====
  function groupByYear() {
    const map = {};
    songsData.forEach(song => {
      const year = (song.release_date || "").substring(0, 4) || "未分类";
      if (!map[year]) map[year] = { year, songs: [] };
      map[year].songs.push(song);
    });
    let years = Object.values(map);
    years.sort((a, b) => {
      const ya = parseInt(a.year) || 0;
      const yb = parseInt(b.year) || 0;
      return sortAsc ? ya - yb : yb - ya;
    });
    return years;
  }

  function filterSongs(songs) {
    let filtered = songs;
    if (activeType) {
      filtered = filtered.filter(s => s.type === activeType);
    }
    if (!searchQuery) return filtered;
    const q = searchQuery.toLowerCase();
    return filtered.filter(s => {
      return s.name.toLowerCase().includes(q) ||
             (s.name_jp && s.name_jp.toLowerCase().includes(q)) ||
             (s.search_keywords && s.search_keywords.toLowerCase().includes(q));
    });
  }

  const gallery = document.getElementById("gallery");
  const noResults = document.getElementById("noResults");
  const resultCount = document.getElementById("resultCount");
  const newReleaseSpotlight = document.getElementById("newReleaseSpotlight");
  const JAPAN_OFFSET_MS = 9 * 60 * 60 * 1000;

  function releaseTimestamp(dateStr) {
    const match = String(dateStr || "").match(/^(\d{4})[\/-](\d{1,2})[\/-](\d{1,2})/);
    return match ? Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])) : 0;
  }

  function todayTimestamp() {
    const today = new Date(Date.now() + JAPAN_OFFSET_MS);
    return Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());
  }

  function isNewRelease(song) {
    const releasedAt = releaseTimestamp(song.release_date);
    const age = todayTimestamp() - releasedAt;
    return releasedAt && age >= 0 && age <= NEW_RELEASE_WINDOW_DAYS * 86400000;
  }

  function daysUntilRelease(song) {
    const releasedAt = releaseTimestamp(song.release_date);
    const days = Math.ceil((releasedAt - todayTimestamp()) / 86400000);
    return releasedAt && days > 0 ? days : null;
  }

  function renderReleaseSpotlightCard(releases, activeIndex) {
    const newRelease = releases[activeIndex];
    newReleaseSpotlight.dataset.type = newRelease.type;
    const index = songsData.indexOf(newRelease);
    const pager = releases.length > 1
      ? `<span class="new-release-pager" aria-hidden="true">${String(activeIndex + 1).padStart(2, "0")} / ${String(releases.length).padStart(2, "0")}</span>`
      : "";
    const title = newRelease.name_jp || newRelease.name;
    const translated = newRelease.name && newRelease.name !== title ? newRelease.name : "";
    const date = stripTime(newRelease.release_date).replace(/[-/]/g, ".");
    const { lyricist, composer, arranger } = newRelease;
    const creditLine = lyricist && lyricist === composer && composer === arranger
      ? `作词 / 作曲 / 编曲　<bdi lang="ja">${escapeHTML(lyricist)}</bdi>` : "";
    const subtitle = translated ? escapeHTML(translated) : creditLine;
    newReleaseSpotlight.innerHTML = `
      <button class="new-release-card is-rotating" type="button" data-song-index="${index}" aria-label="查看新曲 ${escapeHTML(title)} 的详情">
        <span class="new-release-visual" aria-hidden="true">
          <span class="release-jacket">${newRelease.cover ? `<img src="${escapeHTML(newRelease.cover)}" alt="">` : ""}</span>
        </span>
        <span class="new-release-content">
          <span class="new-release-kicker">NEW RELEASE<i aria-hidden="true"></i><time>${escapeHTML(date)}</time></span>
          <strong class="new-release-title" lang="${newRelease.name_jp ? "ja" : "zh-CN"}">${escapeHTML(title)}</strong>
          ${subtitle ? `<span class="new-release-subtitle">${subtitle}</span>` : ""}
        </span>
        <span class="new-release-open">曲目档案
          <svg aria-hidden="true" width="31" height="14" viewBox="0 0 31 14" fill="none" stroke="currentColor">
            <path d="M1 7h28M23 1c1.4 2.9 3.5 5 6.5 6-3 1-5.1 3.1-6.5 6"/><path fill="currentColor" stroke="none" d="m4 4 1.2 2L8 7 5.2 8 4 10 2.8 8 0 7l2.8-1Z"/>
          </svg>
        </span>
        ${pager}
      </button>`;
    const jacket = newReleaseSpotlight.querySelector(".release-jacket img");
    if (jacket) jacket.addEventListener("error", () => jacket.remove(), { once: true });
  }

  function renderNewReleaseSpotlight() {
    const releases = songsData
      .filter(isNewRelease)
      .sort((a, b) => releaseTimestamp(b.release_date) - releaseTimestamp(a.release_date));
    window.clearInterval(newReleaseRotationTimer);
    window.clearTimeout(newReleaseTransitionTimer);
    if (!releases.length) {
      newReleaseSpotlight.hidden = true;
      newReleaseSpotlight.innerHTML = "";
      newReleaseSpotlight.onmouseenter = null;
      newReleaseSpotlight.onmouseleave = null;
      return;
    }

    newReleaseSpotlight.hidden = false;
    let activeIndex = 0;
    renderReleaseSpotlightCard(releases, activeIndex);
    function rotateRelease() {
      const card = newReleaseSpotlight.querySelector(".new-release-card");
      const showNext = function() {
        activeIndex = (activeIndex + 1) % releases.length;
        renderReleaseSpotlightCard(releases, activeIndex);
        newReleaseTransitionTimer = undefined;
      };
      if (!card) {
        showNext();
        return;
      }
      card.classList.add("is-leaving");
      newReleaseTransitionTimer = window.setTimeout(showNext, 420);
    }
    function pauseReleaseRotation() {
      window.clearInterval(newReleaseRotationTimer);
      window.clearTimeout(newReleaseTransitionTimer);
      newReleaseSpotlight.querySelector(".new-release-card")?.classList.remove("is-leaving");
    }
    function resumeReleaseRotation() {
      if (releases.length < 2) return;
      window.clearInterval(newReleaseRotationTimer);
      newReleaseRotationTimer = window.setInterval(rotateRelease, 6000);
    }
    if (releases.length > 1) {
      newReleaseSpotlight.onmouseenter = pauseReleaseRotation;
      newReleaseSpotlight.onmouseleave = resumeReleaseRotation;
      resumeReleaseRotation();
    } else {
      newReleaseSpotlight.onmouseenter = null;
      newReleaseSpotlight.onmouseleave = null;
    }
  }

  function renderGallery() {
    gallery.innerHTML = "";
    galleryOrder = [];
    let totalVisible = 0;
    const years = groupByYear();

    years.forEach((year, yearIndex) => {
      const filtered = filterSongs(year.songs);
      filtered.sort((a, b) => {
        const da = parseDate(a.release_date);
        const db = parseDate(b.release_date);
        return sortAsc ? da - db : db - da;
      });
      if (filtered.length === 0) return;
      galleryOrder.push(...filtered);
      totalVisible += filtered.length;

      const section = document.createElement("div");
      section.className = "album-section";
      section.innerHTML = `
        <div class="album-divider">
          <h2 class="album-name" id="songs-year-${yearIndex}">${escapeHTML(year.year)}</h2>
          <span class="album-year"><span>SONG COLLECTION</span><strong>${filtered.length} 首</strong></span>
        </div>
        <div class="cover-grid">
          ${filtered.map((s, index) => renderCoverCard(s, totalVisible - filtered.length + index)).join("")}
        </div>`;
      gallery.appendChild(section);
      section.setAttribute("aria-labelledby", `songs-year-${yearIndex}`);
    });

    noResults.style.display = totalVisible === 0 ? "block" : "none";
    resultCount.textContent = totalVisible > 0 ? `共 ${totalVisible} 首` : "";
  }

  function escapeHTML(str) {
    const div = document.createElement("div");
    div.textContent = str;
    return div.innerHTML;
  }
  function stripTime(dateStr) {
    // 去除 00:00:00 等时间部分，保留 YYYY-MM-DD 或 YYYY/M/D
    return dateStr.replace(/\s[\d:]+$/, "").trim();
  }
  function parseDate(str) {
    if (!str) return 0;
    // 支持 2023/5/7、2023-05-07、2023/05/07 等格式
    const parts = str.split(/[\/\-]/);
    if (parts.length < 3) return 0;
    const y = parseInt(parts[0]) || 0;
    const m = parseInt(parts[1]) || 0;
    const d = parseInt(parts[2]) || 0;
    return y * 10000 + m * 100 + d;
  }

  function renderCoverCard(song, visibleIndex) {
    const coverSrc = song.cover || "";
    const title = song.name_jp || song.name;
    const cn = song.name && song.name_jp && song.name!==song.name_jp ? escapeHTML(song.name) : "";
    const type = song.type === "Original" ? "original" : (song.type === "Cover" ? "cover" : "other");
    const typeLabel = type === "original" ? "原创" : (type === "cover" ? "翻唱" : "歌曲");
    const date = stripTime(song.release_date || "");
    const countdownDays = daysUntilRelease(song);
    const releaseBadge = isNewRelease(song)
      ? '<span class="cover-new-badge">NEW</span>'
      : (countdownDays ? `<span class="cover-countdown-badge">待发布 · ${countdownDays} 天后</span>` : "");
    return `
      <button type="button" class="cover-card type-${type}${countdownDays ? ' is-upcoming' : ''}" data-song-index="${songsData.indexOf(song)}" onclick="openModal(${songsData.indexOf(song)})" aria-label="查看 ${escapeHTML(title)} 的歌曲详情${countdownDays ? `，待发布，${countdownDays} 天后` : ''}">
        <span class="record-sleeve">
          <span class="record-back" aria-hidden="true"></span>
          <span class="record-face">
            ${coverSrc ? `<img src="${escapeHTML(coverSrc)}" alt="" loading="${visibleIndex < 4 ? 'eager' : 'lazy'}" decoding="async">` : `<span class="cover-placeholder"><i></i><strong lang="${song.name_jp ? "ja" : "zh-CN"}">${escapeHTML(title)}</strong><small>封面待公开</small></span>`}
            ${releaseBadge}
            <span class="cover-overlay" aria-hidden="true">
              <span class="cover-hover-title" lang="${song.name_jp ? "ja" : "zh-CN"}">${escapeHTML(title)}</span>
              ${cn ? `<span class="cover-hover-subtitle">${cn}</span>` : ''}
              <svg class="cover-info-icon" viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg">
                <g class="hexagram-ring">
                  <polygon class="hexagram-up" points="43.1,13 4.9,13 24,46"/>
                  <polygon class="hexagram-down" points="24,2 4.9,35 43.1,35"/>
                </g>
                <path class="eye-almond" d="M16,24 Q24,17 32,24 Q24,31 16,24"/>
                <circle class="eye-pupil" cx="24" cy="24" r="3"/>
              </svg>
            </span>
          </span>
        </span>
        <span class="song-caption">
          <span class="song-card-meta"><span class="song-kind">${typeLabel}</span><span class="song-open-arrow" data-native-emoji aria-hidden="true">↗</span></span>
          <span class="cover-song-name" lang="${song.name_jp ? "ja" : "zh-CN"}">${escapeHTML(title)}</span>
          <span class="cover-song-name-cn">${cn}</span>
          <span class="song-release-date">${escapeHTML(date.replace(/[\/-]/g, '.') || '发行日期待确认')}</span>
        </span>
      </button>`;
  }

  // ===== 搜索 =====
  document.getElementById("searchInput").addEventListener("input", function() {
    searchQuery = this.value.trim();
    renderGallery();
  });

  // ===== 排序 =====
  const sortBtn = document.getElementById("sortBtn");
  const sortLabel = document.getElementById("sortLabel");
  sortBtn.addEventListener("click", function() {
    sortAsc = !sortAsc;
    sortLabel.textContent = sortAsc ? "时间倒序" : "时间正序";
    renderGallery();
  });

  window.openModal = function(index, updateHash = true) {
    const opened = SongModal.open(index, {
      songs: songsData,
      pageOrder: galleryOrder,
      discography: WijipediaData.get("discography") || [],
      lives: WijipediaData.get("live") || [],
      updateHash
    });
    if (opened) WijipediaData.loadRelated(["discography", "live", "interview"], function (data) {
      SongModal.refreshContext({ discography: data.discography, lives: data.live });
    });
    return opened;
  };

  newReleaseSpotlight.addEventListener("click", function(event) {
    const card = event.target.closest("[data-song-index]");
    if (card) openModal(Number(card.dataset.songIndex));
  });

  // 仅在浏览者回看内容时提示返回顶部，避免向下浏览时遮挡画面。
  const songsPageTopBtn = document.getElementById("songsPageTopBtn");
  let songsPageTopLastScrollY = window.scrollY;
  let songsPageTopUpwardDistance = 0;
  let songsPageTopHideTimer = 0;
  let songsPageTopIsReturning = false;

  function hideSongsPageTop(resetIntent = true) {
    songsPageTopBtn.classList.remove("show");
    window.clearTimeout(songsPageTopHideTimer);
    if (resetIntent) songsPageTopUpwardDistance = 0;
  }

  function showSongsPageTop() {
    songsPageTopBtn.classList.add("show");
    window.clearTimeout(songsPageTopHideTimer);
    songsPageTopHideTimer = window.setTimeout(hideSongsPageTop, 4000);
  }

  function songsPageTopMinScroll() {
    const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    return Math.min(800, Math.max(240, maxScroll * 0.25));
  }

  window.addEventListener("scroll", function() {
    const currentScrollY = window.scrollY;
    const delta = currentScrollY - songsPageTopLastScrollY;
    const overlayOpen = document.querySelector(
      ".shared-song-modal-overlay.open, .shared-live-drawer-overlay.shared-live-active, " +
      ".shared-discography-modal-overlay.open, .shared-interview-overlay.active"
    );
    if (songsPageTopIsReturning || currentScrollY < songsPageTopMinScroll() || overlayOpen) {
      hideSongsPageTop();
    } else if (delta > 2) {
      hideSongsPageTop();
    } else if (delta < -2) {
      songsPageTopUpwardDistance += -delta;
      if (songsPageTopUpwardDistance >= 160) showSongsPageTop();
    }
    songsPageTopLastScrollY = currentScrollY;
  }, { passive: true });

  document.addEventListener("pointerdown", function(event) {
    if (!songsPageTopBtn.contains(event.target)) hideSongsPageTop();
  }, true);

  songsPageTopBtn.addEventListener("click", function() {
    songsPageTopIsReturning = true;
    hideSongsPageTop();
    document.body.style.overflowAnchor = "none";
    window.scrollTo({ top: 0, behavior: "smooth" });
    window.setTimeout(function() {
      songsPageTopIsReturning = false;
      songsPageTopLastScrollY = window.scrollY;
      document.body.style.overflowAnchor = "auto";
    }, 1200);
  });

  renderNewReleaseSpotlight();
  renderGallery();
  function scheduleSongDateRefresh() {
    const nextDay = todayTimestamp() + 86400000 - JAPAN_OFFSET_MS;
    window.setTimeout(() => {
      renderNewReleaseSpotlight();
      renderGallery();
      scheduleSongDateRefresh();
    }, Math.max(1000, nextDay - Date.now() + 1000));
  }
  scheduleSongDateRefresh();
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) {
      renderNewReleaseSpotlight();
      renderGallery();
    }
  });

  // Something New 入口：使用可读的 song_name 定位，并直接打开歌曲组件。
  const directSongName = new URLSearchParams(window.location.search).get("song");
  if (directSongName) {
    const directIdx = songsData.findIndex(s => s.name === directSongName);
    const cleanUrl = new URL(window.location.href);
    cleanUrl.searchParams.delete("song");
    window.history.replaceState(null, "", cleanUrl.pathname + cleanUrl.search + cleanUrl.hash);
    if (directIdx >= 0) {
      openModal(directIdx);
    }
  }

  // 哈希自动打开：/songs/index.html#song=HASH_ID
  if (!directSongName && window.location.hash.startsWith("#song=")) {
    const hashId = window.location.hash.slice(6);
    const idx = songsData.findIndex(s => s.hash_id === hashId);
    if (idx >= 0) openModal(idx);
  }
  window.addEventListener('hashchange', () => {
    let hash;
    try { hash=decodeURIComponent(location.hash.slice(1)); } catch { return; }
    OverlayManager.dismissForNavigation();
    if(!hash.startsWith('song='))return;
    const index=songsData.findIndex(item=>item.hash_id===hash.slice(5));
    if(index>=0)openModal(index);
  });
})();
