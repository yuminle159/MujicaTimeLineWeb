(function (global) {
  "use strict";

  let overlay;
  let left;
  let right;
  let currentSong;
  let commentGroups = [];
  let currentOptions = {};

  function bindingHTML() {
    const corner = '<svg viewBox="0 0 68 68" fill="none" stroke="currentColor">' +
      '<path fill="currentColor" stroke="none" d="M0 0H68L57 4H32L26 7H7V26L4 32V57L0 68Z"/>' +
      '<path d="M2 54V2H54" stroke="#171513" stroke-width=".8"/>' +
      '</svg>';
    return '<div class="shared-song-binding" aria-hidden="true">' + corner.repeat(4) +
      '<span class="shared-song-spine"></span></div>';
  }

  function escapeHTML(value) {
    const node = document.createElement("div");
    node.textContent = value == null ? "" : String(value);
    return node.innerHTML;
  }

  function stripTime(value) {
    return value ? String(value).replace(/\s[\d:]+$/, "").trim() : "";
  }

  function historyDateValue(value) {
    const match = String(value || "").match(/^(\d{4})\/(\d{1,2})\/(\d{1,2})/);
    return match ? Number(match[1]) * 10000 + Number(match[2]) * 100 + Number(match[3]) : Number.MAX_SAFE_INTEGER;
  }

  function ensureMarkup() {
    if (overlay) return;
    overlay = document.createElement("div");
    overlay.className = "shared-song-modal-overlay";
    overlay.setAttribute("aria-hidden", "true");
    overlay.innerHTML = '<article class="shared-song-modal" role="dialog" aria-modal="true" aria-labelledby="sharedSongModalTitle">' +
      bindingHTML() +
      '<button class="shared-song-modal-close" type="button" aria-label="关闭">&times;</button>' +
      '<div class="shared-song-modal-left"></div>' +
      '<div class="shared-song-modal-right"></div>' +
      '<button type="button" class="shared-song-turn" data-turn="-1"><span></span></button>' +
      '<button type="button" class="shared-song-turn" data-turn="1"><span></span></button>' +
      '</article>';
    document.body.appendChild(overlay);
    left = overlay.querySelector(".shared-song-modal-left");
    right = overlay.querySelector(".shared-song-modal-right");
    if (global.ExcerptCard) global.ExcerptCard.registerSource(right, {
      allowNode: function (node) { return !!node.closest(".shared-song-lyrics-columns"); },
      getSelectionData: function (range) {
        const rows = Array.from(right.querySelectorAll(".shared-song-lyrics-row")).filter(function (row) { return range.intersectsNode(row); });
        return { lyricRows: rows.map(function (row) {
          return { jp: row.children[0].textContent, cn: row.children[1].textContent };
        }) };
      },
      getMetadata: function () {
        if (!currentSong || !overlay.classList.contains("open")) return null;
        return {
          kind: "lyrics", title: currentSong.name_jp || currentSong.name,
          people: [["作词", currentSong.lyricist], ["作曲", currentSong.composer]].filter(function (entry) { return entry[1]; }).map(function (entry) { return entry[0] + "：" + entry[1]; }).join(" · "),
          date: stripTime(currentSong.release_date),
          url: global.ExcerptCard.pageUrl("songs/index.html", "song=" + encodeURIComponent(currentSong.hash_id))
        };
      }
    });
    overlay.querySelector(".shared-song-modal-close").addEventListener("click", close);
    overlay.addEventListener("click", function (event) {
      if (event.target === overlay) close();
    });
    overlay.addEventListener("click", handleModalClick);
  }

  function sourceHTML(comment) {
    if (!comment.source) return "";
    if (/^(https?:\/\/|[.\/])/i.test(comment.source)) {
      return '<div class="shared-song-source"><a href="' + escapeHTML(comment.source) + '" target="_blank" rel="noopener">↗ 出处</a></div>';
    }
    if (global.InterviewOverlay && global.InterviewOverlay.hasTitle(comment.source)) {
      return '<div class="shared-song-source"><button type="button" data-song-interview="' + escapeHTML(comment.source).replace(/"/g, "&quot;") + '">↗ ' + escapeHTML(comment.source) + '</button></div>';
    }
    return '<div class="shared-song-source is-text">' + escapeHTML(comment.source) + '</div>';
  }

  function commentHTML(comment) {
    return (comment.date ? '<div class="shared-song-comment-date">' + escapeHTML(comment.date) + '</div>' : "") +
      escapeHTML(comment.text || "").replace(/\\n/g, "<br>") + sourceHTML(comment);
  }

  const memberOrder = ["佐佐木李子", "渡濑结月", "冈田梦以", "米泽茜", "高尾奏音"];

  function commentTabOrder(names) {
    if (names.length > 1) return memberOrder.length + 3;
    const name = names[0];
    if (/^(remark|tie-up|original(?:ly)? by)$/i.test(name)) return 0;
    if (name === "全员") return 1;
    const member = memberOrder.indexOf(name);
    return member === -1 ? memberOrder.length + 2 : member + 2;
  }

  function groupComments(comments) {
    const groups = new Map();
    comments.forEach(function (comment, index) {
      const from = comment.from || ("Comment " + (index + 1));
      const names = from.split(/[&＆]/).map(name => name.trim()).filter(Boolean);
      const key = JSON.stringify(names.slice().sort());
      if (!groups.has(key)) groups.set(key, { name: names.join(" × "), order: commentTabOrder(names), entries: [] });
      groups.get(key).entries.push({ ...comment, index });
    });
    return Array.from(groups.values(), function (group) {
      group.entries.sort((a, b) => historyDateValue(String(a.date).replace(/-/g, "/")) - historyDateValue(String(b.date).replace(/-/g, "/")));
      return group;
    }).sort((a, b) => a.order - b.order);
  }

  function groupHTML(group) {
    return group.entries.map(entry => '<div class="shared-song-comment-entry" data-comment-row="' + entry.index + '">' + commentHTML(entry) + '</div>').join("");
  }

  function commentPassages(text) {
    // Several members may answer the same question. Locate the answer, not the shared prompt.
    const answers = text.split(/\\n|\r?\n/).map(line => line.trim())
      .filter(line => line && !/^(?:[—─―-]{2}|（中略）|Setlist\.)/i.test(line));
    const answer = answers.find(line => line.replace(/[\s\p{P}]/gu, "").length >= 12) || answers[0];
    if (!answer) return [];
    // Some excerpts omit parenthetical lyrics present in the interview.
    return answer.length > 24 ? [answer, answer.slice(0, 24)] : [answer];
  }

  function handleModalClick(event) {
    const turn = event.target.closest("[data-turn]");
    if (turn) return turnPage(Number(turn.dataset.turn));
    const metaToggle = event.target.closest("[data-song-meta-toggle]");
    if (metaToggle) {
      const meta = overlay.querySelector("#sharedSongMeta");
      if (!meta) return;
      const expanded = meta.classList.toggle("is-expanded");
      metaToggle.setAttribute("aria-expanded", String(expanded));
      metaToggle.textContent = expanded ? "收起详细信息" : "展开详细信息";
      return;
    }
    const tab = event.target.closest("[data-song-comment]");
    if (tab) {
      const index = Number(tab.dataset.songComment);
      const comment = commentGroups[index];
      const target = overlay.querySelector(".shared-song-comment-text");
      if (comment && target) target.innerHTML = groupHTML(comment);
      overlay.querySelectorAll("[data-song-comment]").forEach(function (item, itemIndex) {
        item.classList.toggle("active", itemIndex === index);
      });
      return;
    }
    const interview = event.target.closest("[data-song-interview]");
    if (interview && global.InterviewOverlay) {
      const index = Number(interview.closest("[data-comment-row]").dataset.commentRow);
      global.InterviewOverlay.openByTitle(interview.dataset.songInterview, {
        manageHash: false,
        passages: commentPassages(currentSong.comments[index].text || "")
      });
      return;
    }
    const discography = event.target.closest("[data-song-discography]");
    if (discography && global.DiscographyModal) {
      global.DiscographyModal.open(Number(discography.dataset.songDiscography), {
        discography: currentOptions.discography || [],
        songs: currentOptions.songs || [],
        lives: currentOptions.lives || [],
        updateHash: false
      });
    }
  }

  function renderLeft(song) {
    const cnTitle = song.name && song.name_jp && song.name!==song.name_jp ? '<div class="shared-song-title-cn">' + escapeHTML(song.name) + '</div>' : "";
    const credits = song.lyricist && song.composer && song.lyricist === song.composer
      ? '<div><span class="shared-song-meta-label">作词 / 作曲</span><span lang="ja">' + escapeHTML(song.lyricist) + '</span></div>'
      : (song.lyricist ? '<div><span class="shared-song-meta-label">作词</span><span lang="ja">' + escapeHTML(song.lyricist) + '</span></div>' : "") +
        (song.composer ? '<div><span class="shared-song-meta-label">作曲</span><span lang="ja">' + escapeHTML(song.composer) + '</span></div>' : "");
    const discographyData = currentOptions.discography || [];
    const appearances = song.appearances && song.appearances.length
      ? '<div class="shared-song-appearances"><span class="shared-song-meta-label">收录CD</span>' + song.appearances.map(function (item) {
        const discographyIndex = global.DiscographyModal ? global.DiscographyModal.findByTitle(item, discographyData) : -1;
        const content = '<i aria-hidden="true"></i>' + escapeHTML(item);
        return discographyIndex >= 0
          ? '<button class="shared-song-cd is-link" lang="ja" type="button" data-song-discography="' + discographyIndex + '">' + content + '</button>'
          : '<span class="shared-song-cd" lang="ja">' + content + '</span>';
      }).join("") + '</div>'
      : "";
    overlay.dataset.record = song.type === "Original" ? "original" : song.type === "Cover" ? "cover" : "other";
    const artwork = song.cover
      ? '<img class="shared-song-cover" src="' + escapeHTML(song.cover) + '" alt="' + escapeHTML(song.name_jp || song.name).replace(/"/g, "&quot;") + '">'
      : '<div class="shared-song-cover shared-song-cover-unknown"><i></i><strong lang="' + (song.name_jp ? 'ja' : 'zh-CN') + '">' + escapeHTML(song.name_jp || song.name) + '</strong><small>封面待公开</small></div>';
    left.innerHTML = '<div class="shared-song-sleeve"><div class="shared-song-face">' + artwork + '</div></div>' +
      '<div class="shared-song-title" id="sharedSongModalTitle" lang="' + (song.name_jp ? 'ja' : 'zh-CN') + '">' + escapeHTML(song.name_jp || song.name) + '</div>' + cnTitle +
      (song.type ? '<span class="shared-song-type">' + escapeHTML(song.type) + '</span>' : "") +
      '<div class="shared-song-meta song-facts">' +
      credits +
      (song.arranger ? '<div><span class="shared-song-meta-label">编曲</span><span lang="ja">' + escapeHTML(song.arranger) + '</span></div>' : "") +
      (song.release_date ? '<div><span class="shared-song-meta-label">首发日期</span><span>' + escapeHTML(song.release_date) + '</span></div>' : "") +
      (song.hash_id === global.WI_FEATURE.song ? '<div><span class="shared-song-meta-label">唱片发行</span><a href="../discography/index.html#discography=' + global.WI_FEATURE.release + '">' + global.WI_FEATURE.issue + ' · ' + global.WI_FEATURE.label + ' ↗</a></div>' : "") +
      '</div>' +
      '<button class="shared-song-meta-toggle" type="button" data-song-meta-toggle aria-expanded="false" aria-controls="sharedSongMeta">展开详细信息</button>' +
      '<div class="shared-song-meta" id="sharedSongMeta">' +
      (song.album ? '<div><span class="shared-song-meta-label">首发形式</span><span>' + escapeHTML(song.album) + '</span></div>' : "") +
      (song.first_stage ? '<div><span class="shared-song-meta-label">首次登台</span><span>' + escapeHTML(song.first_stage) + '</span></div>' : "") +
      (song.mv_url ? '<div><span class="shared-song-meta-label">MV链接</span><a href="' + escapeHTML(song.mv_url) + '" target="_blank" rel="noopener">观看 MV <span data-native-emoji aria-hidden="true">&#8599;</span></a></div>' : "") +
      appearances + '</div>';
  }

  function renderComments(song) {
    commentGroups = groupComments(song.comments || []);
    if (!commentGroups.length) return "";
    const tabs = commentGroups.map(function (comment, index) {
      return '<button type="button" class="shared-song-comment-tab' + (index === 0 ? ' active' : '') + '" data-song-comment="' + index + '">' + escapeHTML(comment.name) + '</button>';
    }).join("");
    return '<section class="shared-song-section"><div class="shared-song-section-head shared-song-comment-head"><h3>Comments</h3><div class="shared-song-comment-tabs">' + tabs + '</div></div>' +
      '<div class="shared-song-comment-body"><div class="shared-song-comment-text">' + groupHTML(commentGroups[0]) + '</div></div></section>';
  }

  // The same two folios stay in place while the small seal changes.
  function copyMark() {
    return '<svg class="copy-folio" aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.35">' +
      '<path d="M4.7 17.4H2.8V2h12v1.7M6.6 5.5h10.8l3.5 3.6v12.6H6.6zM17.2 5.8v3.6h3.4"/>' +
      '<path class="folio-star" fill="currentColor" stroke="none" d="M13.7 8.2c.4 4.5 1 5.2 5.1 5.6-4.1.5-4.7 1.1-5.1 5.7-.5-4.6-1.1-5.2-5.2-5.7 4.1-.4 4.7-1.1 5.2-5.6Z"/>' +
      '<path class="folio-tick" d="m9.9 14.1 2.6 2.8 5.2-6"/></svg>';
  }

  function renderLyrics(song, expandForMissingHistory) {
    if (!song.lyrics_jp && !song.lyrics_cn) return "";
    // 只按 Excel 中字面的 \n 标记分行；split 保留连续标记之间的空行。
    // 单元格自身的真实换行不是中日歌词的对照行边界。
    const jp = (song.lyrics_jp || "").split("\\n");
    const cn = (song.lyrics_cn || "").split("\\n");
    const rows = [];
    for (let index = 0; index < Math.max(jp.length, cn.length); index += 1) {
      const empty = !(jp[index] || "").trim() && !(cn[index] || "").trim();
      rows.push('<div class="shared-song-lyrics-row' + (empty ? ' is-empty' : '') + '"><span lang="ja">' + escapeHTML(jp[index] || "") + '</span><span lang="zh-CN">' + escapeHTML(cn[index] || "") + '</span></div>');
    }
    return '<section class="shared-song-section shared-song-lyrics' + (expandForMissingHistory ? ' is-expanded' : '') + '"><div class="shared-song-section-head"><h3>Lyrics</h3><div class="shared-song-lyrics-actions"><button class="shared-song-mode-button" type="button" data-song-action="lyrics-mode" aria-pressed="false">Lyrics Mode</button><button type="button" data-song-action="copy" title="复制中日双语歌词">' + copyMark() + '<span aria-live="polite">复制</span></button></div></div><div class="shared-song-lyrics-columns">' + rows.join("") + '</div></section>';
  }

  function renderHistory(song) {
    if (!song.live_history || !song.live_history.length) return "";
    const history = song.live_history.slice().sort(function (a, b) { return historyDateValue(a.date) - historyDateValue(b.date); });
    return '<section class="shared-song-section shared-song-history"><div class="shared-song-section-head"><h3>Performance History</h3><div class="shared-song-lyrics-actions shared-song-history-actions"><button class="shared-song-mode-button" type="button" data-song-action="live-mode" aria-pressed="false">Live Mode</button></div></div><div class="shared-song-live-list">' + history.map(function (item) {
      const name = item.has_video && item.video_url
        ? '<a class="shared-song-live-name" href="' + escapeHTML(item.video_url) + '" target="_blank" rel="noopener">' + escapeHTML(item.name) + '</a>'
        : '<span class="shared-song-live-name">' + escapeHTML(item.name) + '</span>';
      return '<div class="shared-song-live-node' + (item.has_video ? ' has-video' : '') + '"><time>' + escapeHTML(stripTime(item.date)) + '</time>' + name + (item.venue ? '<small>' + escapeHTML(item.venue) + '</small>' : '') + '</div>';
    }).join("") + '</div></section>';
  }

  function wireActions() {
    const lyricsMode = overlay.querySelector('[data-song-action="lyrics-mode"]');
    const liveMode = overlay.querySelector('[data-song-action="live-mode"]');
    const copy = overlay.querySelector('[data-song-action="copy"]');
    function toggleFocusMode(mode) {
      const modeClass = mode === "lyrics" ? "lyrics-focus-mode" : "live-focus-mode";
      const enabled = !right.classList.contains(modeClass);
      right.classList.remove("lyrics-focus-mode", "live-focus-mode");
      if (enabled) {
        lockFocusModeHeight();
        right.classList.add(modeClass);
      } else resetFocusModeHeight();
      if (lyricsMode) {
        const active = enabled && mode === "lyrics";
        lyricsMode.setAttribute("aria-pressed", String(active));
        lyricsMode.textContent = active ? "退出 Lyrics Mode" : "Lyrics Mode";
      }
      if (liveMode) {
        const active = enabled && mode === "live";
        liveMode.setAttribute("aria-pressed", String(active));
        liveMode.textContent = active ? "退出 Live Mode" : "Live Mode";
      }
    }
    if (lyricsMode) {
      lyricsMode.addEventListener("click", function () { toggleFocusMode("lyrics"); });
    }
    if (liveMode) {
      liveMode.addEventListener("click", function () { toggleFocusMode("live"); });
    }
    if (copy) {
      let reset;
      const label = copy.querySelector("span");
      copy.addEventListener("click", async function () {
        const text = '《' + (currentSong.name_jp || currentSong.name) + '》\n\n[JP]\n' + (currentSong.lyrics_jp || "").replace(/\\n/g, "\n") + '\n\n[CN]\n' + (currentSong.lyrics_cn || "").replace(/\\n/g, "\n");
        let ok;
        try {
          await navigator.clipboard.writeText(text);
          ok = true;
        } catch (_) {
          ok = fallbackCopy(text);
        }
        clearTimeout(reset);
        copy.classList.toggle("is-copied", ok);
        label.textContent = ok ? "已复制" : "复制失败";
        reset = setTimeout(function () {
          copy.classList.remove("is-copied");
          label.textContent = "复制";
        }, 1800);
      });
    }
  }

  function detailScroller() {
    if (global.matchMedia && global.matchMedia("(max-width: 768px)").matches) {
      return overlay.querySelector(".shared-song-modal");
    }
    return right;
  }

  function lockFocusModeHeight() {
    if (global.matchMedia && global.matchMedia("(max-width: 768px)").matches) return;
    const modal = overlay && overlay.querySelector(".shared-song-modal");
    if (!modal || modal.dataset.songFocusHeight) return;
    modal.style.height = Math.round(modal.getBoundingClientRect().height) + "px";
    modal.dataset.songFocusHeight = "locked";
  }

  function resetFocusModeHeight() {
    const modal = overlay && overlay.querySelector(".shared-song-modal");
    if (!modal) return;
    modal.style.removeProperty("height");
    delete modal.dataset.songFocusHeight;
  }

  function fallbackCopy(text) {
    const input = document.createElement("textarea");
    const focused = document.activeElement;
    input.value = text;
    input.readOnly = true;
    input.style.cssText = "position:fixed;top:0;left:0;opacity:0;font-size:16px";
    document.body.appendChild(input);
    try {
      input.select();
      input.setSelectionRange(0, text.length);
      return document.execCommand("copy");
    } catch (_) {
      return false;
    } finally {
      input.remove();
      if (focused) focused.focus({ preventScroll: true });
    }
  }

  function pageOrder(settings) {
    return settings.pageOrder || settings.songs || global.songsData || [];
  }

  function updatePageCorners(song, settings) {
    const order = pageOrder(settings);
    const index = order.indexOf(song);
    overlay.querySelectorAll("[data-turn]").forEach(button => {
      const step = Number(button.dataset.turn);
      const next = index >= 0 && order[index + step];
      button.hidden = !next;
      if (!next) return;
      const label = (step < 0 ? "上一首 · " : "下一首 · ") + (next.name_jp || next.name);
      button.querySelector("span").textContent = label;
      button.setAttribute("aria-label", label);
    });
  }

  function turnPage(step) {
    const order = pageOrder(currentOptions);
    const index = order.indexOf(currentSong);
    if (index < 0 || !order[index + step]) return;
    const focused = document.activeElement;
    open(order[index + step], currentOptions, true);
    if (focused?.hidden || !focused?.isConnected) overlay.querySelector(".shared-song-modal-close").focus({ preventScroll: true });
    if (global.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const dialog = left.parentElement;
    const leaf = document.createElement("div");
    leaf.className = "shared-song-leaf";
    leaf.dataset.direction = step;
    leaf.setAttribute("aria-hidden", "true");
    dialog.append(leaf);
    leaf.addEventListener("animationend", () => leaf.remove(), { once: true });
  }

  function open(indexOrSong, options, turning = false) {
    ensureMarkup();
    const settings = options || {};
    const data = settings.songs || window.songsData || [];
    const song = typeof indexOrSong === "number" ? data[indexOrSong] : indexOrSong;
    if (!song) return false;
    if (typeof settings.beforeOpen === "function") settings.beforeOpen(song);
    let savedScrollTop = 0;

    function activate() {
      currentOptions = settings;
      currentSong = song;
      overlay.querySelector(".shared-song-leaf")?.remove();
      renderLeft(song);
      updatePageCorners(song, settings);
      left.scrollTop = 0;
      const hasLiveHistory = !!(song.live_history && song.live_history.length);
      right.classList.remove("lyrics-focus-mode", "live-focus-mode");
      resetFocusModeHeight();
      right.innerHTML = renderComments(song) + renderLyrics(song, !hasLiveHistory) + renderHistory(song) || window.projectMedia(song.hash_id);
      wireActions();
      detailScroller().scrollTop = savedScrollTop;
      overlay.classList.add("open");
      overlay.setAttribute("aria-hidden", "false");
      currentSearchHit = global.SearchPassage?.take("#song=" + song.hash_id);
      revealSongHit(currentSearchHit);
    }

    if (global.OverlayManager) {
      return global.OverlayManager.open({
        type: "song",
        id: song.hash_id || song.name_jp || song.name,
        hash: "#song=" + encodeURIComponent(song.hash_id),
        manageHash: !!settings.updateHash,
        activate: activate,
        capture: function () {
          if (currentSong === song) savedScrollTop = detailScroller().scrollTop;
        },
        deactivate: function () {
          right.classList.remove("lyrics-focus-mode", "live-focus-mode");
          resetFocusModeHeight();
          overlay.classList.remove("open");
          overlay.setAttribute("aria-hidden", "true");
        },
        getElement: function () { return overlay; },
        onRemove: function () {
          if (currentSong === song && currentOptions === settings) {
            currentSong = null;
            commentGroups = [];
            currentOptions = {};
          }
          if (typeof settings.afterClose === "function") settings.afterClose();
        }
      }, { replaceTop: turning });
    }

    activate();
    document.body.style.overflow = "hidden";
    if (settings.updateHash) window.history.replaceState(null, "", "#song=" + encodeURIComponent(song.hash_id));
    return true;
  }

  function close() {
    if (!overlay || !overlay.classList.contains("open")) return;
    if (global.OverlayManager && currentSong) {
      global.OverlayManager.close("song", currentSong.hash_id || currentSong.name_jp || currentSong.name);
      return;
    }
    const options = currentOptions;
    right.classList.remove("lyrics-focus-mode", "live-focus-mode");
    resetFocusModeHeight();
    overlay.classList.remove("open");
    overlay.setAttribute("aria-hidden", "true");
    if (options.updateHash && window.location.hash.startsWith("#song=")) window.history.replaceState(null, "", window.location.pathname + window.location.search);
    currentSong = null;
    commentGroups = [];
    currentOptions = {};
    if (typeof options.afterClose === "function") options.afterClose();
    else document.body.style.overflow = document.querySelector(".shared-live-drawer-overlay.shared-live-active, .shared-discography-modal-overlay.open") ? "hidden" : "";
  }

  let currentSearchHit;

  function revealSongHit(hit) {
    if (!hit) return;
    let roots;
    if (/^comment-\d+$/.test(hit.part)) {
      const index = Number(hit.part.slice(8));
      const group = commentGroups.findIndex(g => g.entries.some(e => e.index === index));
      overlay.querySelector('[data-song-comment="' + group + '"]')?.click();
      roots = overlay.querySelectorAll('[data-comment-row="' + index + '"]');
    } else {
      const [language, row] = hit.part.split("-");
      if (!/^\d+$/.test(row)) return;
      const column = language === "cn" ? 2 : 1;
      roots = overlay.querySelectorAll(".shared-song-lyrics-row:nth-child(" + (Number(row) + 1) + ") > span:nth-child(" + column + ")");
    }
    global.SearchPassage.reveal(roots, hit.needle);
  }

  function refreshContext(options) {
    if (!currentSong || !overlay || !overlay.classList.contains("open")) return;
    Object.assign(currentOptions, options);
    const scroller = detailScroller();
    const scrollTop = scroller.scrollTop;
    const expanded = !!overlay.querySelector(".shared-song-meta.is-expanded");
    renderLeft(currentSong);
    if (expanded) {
      const meta = overlay.querySelector("#sharedSongMeta");
      const toggle = overlay.querySelector("[data-song-meta-toggle]");
      meta.classList.add("is-expanded");
      toggle.setAttribute("aria-expanded", "true");
      toggle.textContent = "收起详细信息";
    }
    right.innerHTML = renderComments(currentSong) + renderLyrics(currentSong, !(currentSong.live_history || []).length) + renderHistory(currentSong) || window.projectMedia(currentSong.hash_id);
    wireActions();
    scroller.scrollTop = scrollTop;
    revealSongHit(currentSearchHit);
    currentSearchHit = null;
  }

  document.addEventListener("keydown", function (event) {
    if ((event.key === "ArrowLeft" || event.key === "ArrowRight") && currentSong &&
        overlay.classList.contains("open") && !overlay.inert && !event.defaultPrevented &&
        !event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey &&
        !event.target.closest?.("input,textarea,select,[contenteditable=true],[role=slider]")) {
      event.preventDefault();
      if (!event.repeat) turnPage(event.key === "ArrowLeft" ? -1 : 1);
      return;
    }
    if (event.key === "Escape" && overlay && overlay.classList.contains("open")) {
      if (global.OverlayManager && !global.OverlayManager.isTop("song", currentSong && (currentSong.hash_id || currentSong.name_jp || currentSong.name))) return;
      if (!global.OverlayManager && ((global.InterviewOverlay && global.InterviewOverlay.isOpen()) || (global.LiveDrawer && global.LiveDrawer.isAuxiliaryOpen()))) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      close();
    }
  }, true);

  global.SongModal = { open: open, close: close, refreshContext: refreshContext, isOpen: function () { return !!(overlay && overlay.classList.contains("open")); } };
})(window);
