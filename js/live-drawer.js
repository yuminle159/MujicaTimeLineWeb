(function (global) {
  "use strict";

  let overlay;
  let drawerBody;
  let mcModal;
  let mcBody;
  let lightbox;
  let lightboxImage;
  let lightboxHud;
  let currentLive = null;
  let currentOptions = {};
  let renderedLive = null;
  let theatre = null;
  let photoGroups = [];
  const preparedPhotoTexts = new Map();
  const photoTextState = new WeakMap();
  let photoTextRenderer;
  let lightboxGroup = null;
  let lightboxIndex = 0;
  let lightboxCredits = [];
  let lightboxCreditTexts = [];
  let lightboxSourceUrls = [];
  let lightboxSourceLabels = [];
  let bubbleEl;
  let bubbleTimer;
  let pureMode = false;
  let currentLayer = 10000;

  function escapeHTML(value) {
    const node = document.createElement("div");
    node.textContent = value == null ? "" : String(value);
    return node.innerHTML;
  }

  function stripTime(value) {
    return value ? String(value).replace(/\s[\d:]+$/, "").trim() : "";
  }

  function restoreBodyScroll() {
    const anotherLayer = document.querySelector(
      ".shared-song-modal-overlay.open, .shared-interview-overlay.active, .shared-discography-modal-overlay.open, .shared-live-drawer-overlay.shared-live-active"
    );
    document.body.style.overflow = anotherLayer ? "hidden" : "";
  }

  function ensureMarkup() {
    if (overlay) return;

    overlay = document.createElement("div");
    overlay.className = "shared-live-drawer-overlay";
    overlay.setAttribute("aria-hidden", "true");
    overlay.innerHTML = '<aside class="shared-live-drawer" role="dialog" aria-modal="true" aria-labelledby="sharedLiveDrawerTitle">' +
      '<button class="shared-live-close-btn" type="button" aria-label="关闭">&times;</button>' +
      '<div class="shared-live-drawer-body"></div>' +
      '</aside>';

    mcModal = document.createElement("div");
    mcModal.className = "shared-live-mc-modal";
    mcModal.setAttribute("aria-hidden", "true");
    mcModal.innerHTML = '<div class="shared-live-mc-modal-container" role="dialog" aria-modal="true">' +
      '<button class="shared-live-mc-modal-close" type="button" aria-label="关闭">&times;</button>' +
      '<div class="shared-live-mc-modal-body"></div>' +
      '</div>';

    lightbox = document.createElement("div");
    lightbox.className = "shared-live-kv-lightbox";
    lightbox.setAttribute("aria-hidden", "true");
    lightbox.innerHTML = '<button class="shared-live-kv-lightbox-close" type="button" aria-label="关闭">&times;</button>' +
      '<button class="shared-live-kv-lightbox-arrow shared-live-kv-lightbox-prev" type="button" data-live-lightbox-move="-1">&#10094;</button>' +
      '<img class="shared-live-kv-lightbox-img" src="" alt="">' +
      '<div class="shared-live-kv-lightbox-hud">' +
        '<div class="shared-live-hud-info-block"><div class="shared-live-hud-title"></div><div class="shared-live-hud-desc"></div></div>' +
        '<div class="shared-live-hud-right"><a class="shared-live-hud-source-btn" href="#" target="_blank" rel="noopener">&#8599; SOURCE</a>' +
          '<div class="shared-live-hud-counter"><span class="shared-live-counter-label">FILE_</span><span class="shared-live-counter-num"></span></div>' +
        '</div>' +
      '</div>' +
      '<button class="shared-live-kv-lightbox-arrow shared-live-kv-lightbox-next" type="button" data-live-lightbox-move="1">&#10095;</button>';

    document.body.appendChild(overlay);
    document.body.appendChild(mcModal);
    document.body.appendChild(lightbox);
    drawerBody = overlay.querySelector(".shared-live-drawer-body");
    mcBody = mcModal.querySelector(".shared-live-mc-modal-body");
    lightboxImage = lightbox.querySelector(".shared-live-kv-lightbox-img");
    lightboxHud = lightbox.querySelector(".shared-live-kv-lightbox-hud");

    overlay.querySelector(".shared-live-close-btn").addEventListener("click", close);
    overlay.addEventListener("click", function (event) {
      if (event.target === overlay) close();
      handleDrawerClick(event);
    });
    mcModal.addEventListener("click", function (event) {
      if (event.target === mcModal || event.target.closest(".shared-live-mc-modal-close")) dismissMc();
    });
    lightbox.addEventListener("click", function (event) {
      const move = event.target.closest("[data-live-lightbox-move]");
      if (move) {
        event.stopPropagation();
        moveLightbox(Number(move.dataset.liveLightboxMove));
        return;
      }
      if (event.target.closest(".shared-live-kv-lightbox-close")) {
        closeLightbox();
        return;
      }
      if (event.target === lightboxImage) {
        if (lightboxGroup) lightboxHud.classList.toggle("shared-live-hidden");
        return;
      }
      if (!event.target.closest(".shared-live-kv-lightbox-hud")) closeLightbox();
    });

    document.addEventListener("mouseover", showHighlightBubble);
    document.addEventListener("mouseout", hideHighlightBubble);
    document.addEventListener("pointerdown", dismissHighlightBubble);
    document.addEventListener("scroll", dismissHighlightBubble, true);
  }

  function buildSongLookup(songs) {
    const lookup = {};
    (songs || []).forEach(function (song, index) {
      if (song.name_jp) lookup[song.name_jp] = index;
      if (song.name) lookup[song.name] = index;
    });
    return lookup;
  }

  function groupBackstage(backstage) {
    const groups = [];
    const groupsById = new Map();
    (backstage || []).forEach(function (photo) {
      const groupId = photo.group_id || "";
      if (!groupId) {
        groups.push({ photos: [photo], credit: photo.credit, credit_text: photo.credit_text, source_url: photo.source_url, source_label: photo.source_label });
      } else if (groupsById.has(groupId)) {
        groupsById.get(groupId).photos.push(photo);
      } else {
        const group = { id: groupId, photos: [photo], credit: photo.credit, credit_text: photo.credit_text, source_url: photo.source_url, source_label: photo.source_label };
        groupsById.set(groupId, group);
        groups.push(group);
      }
    });
    return groups;
  }

  function setlistHTML(live, liveIndex) {
    if (!live.setlist || !live.setlist.length) return "";
    const songLookup = buildSongLookup(currentOptions.songs || global.songsData || []);
    return '<div class="shared-live-col-setlist shared-live-mobile-active' + (pureMode ? ' shared-live-pure-mode' : '') + '" id="sharedLiveSetlistPanel" data-live-panel="setlist" role="tabpanel" aria-labelledby="sharedLiveSetlistTab"><div class="shared-live-setlist-head"><h3 class="shared-live-section-title">Setlist</h3><button class="shared-song-mode-button shared-live-pure-mode-button" type="button" data-live-pure-mode aria-pressed="' + String(pureMode) + '">' + (pureMode ? '退出 Pure Mode' : 'Pure Mode') + '</button></div><ul class="shared-live-setlist-list">' +
      live.setlist.map(function (track, trackIndex) {
        const songIndex = track.title !== "Interlude" ? songLookup[track.title] : undefined;
        const hasMc = !!track.mc_content;
        const clickable = songIndex !== undefined || hasMc;
        const labelClass = track.highlight_label ? " shared-live-highlight-" + track.highlight_label.toLowerCase().replace(/\s+/g, "-") : "";
        const highlightTooltip = [track.highlight_label, track.highlight_text].filter(Boolean).join(" · ");
        const linkUrl = track.link && track.link !== "0" && /^https?:\/\//i.test(track.link) ? track.link : "";
        const action = songIndex !== undefined
          ? ' data-live-song-index="' + songIndex + '"'
          : (hasMc ? ' data-live-mc-index="' + trackIndex + '"' : "");
        const eyeIcon = linkUrl ? '<a class="shared-live-track-source" href="' + escapeHTML(linkUrl) + '" target="_blank" rel="noopener" title="查看来源" aria-label="查看来源"><svg class="shared-live-track-link-eye" viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg"><path class="shared-live-eye-almond" d="M16,24 Q24,17 32,24 Q24,31 16,24"/><circle class="shared-live-eye-pupil" cx="24" cy="24" r="3"/></svg></a>' : "";
        return '<li class="shared-live-setlist-item' + (clickable ? ' shared-live-setlist-clickable' : '') + '"><div class="shared-live-track-info">' +
          '<span class="shared-live-track-num">' + (track.num || "&nbsp;&nbsp;") + '</span>' +
          '<span class="shared-live-track-title" title="' + escapeHTML(track.title).replace(/"/g, "&quot;") + '"' + action + '>' + escapeHTML(track.title) + (clickable ? ' <span class="shared-live-track-link-icon">&#8599;</span>' : '') + '</span>' +
          eyeIcon +
          '<span class="shared-live-track-highlight' + labelClass + '"' + (highlightTooltip ? ' data-tooltip="' + escapeHTML(highlightTooltip).replace(/"/g, "&quot;").replace(/\\n/g, "&#10;") + '"' : '') + '>' +
            (track.highlight_label ? '<span class="shared-live-highlight-badge">' + escapeHTML(track.highlight_label) + '</span>' : '') +
            (track.highlight_text ? '<span class="shared-live-highlight-desc">' + escapeHTML(track.highlight_text).replace(/\\n/g, "<br>") + '</span>' : '') +
          '</span></div></li>';
      }).join("") + '</ul></div>';
  }

  function backstageHTML(live) {
    photoGroups = groupBackstage(live.backstage);
    preparedPhotoTexts.clear();
    prepareBackstageText();
    if (!photoGroups.length) return "";
    return '<div class="shared-live-col-gallery" id="sharedLiveBackstagePanel" data-live-panel="backstage" role="tabpanel" aria-labelledby="sharedLiveBackstageTab"><h3 class="shared-live-section-title">Backstage</h3><div class="shared-live-photo-grid">' +
      photoGroups.map(function (group, groupIndex) {
        const firstPhoto = group.photos[0];
        const multiBadge = group.photos.length > 1 ? '<span class="shared-live-multi-badge">+' + (group.photos.length - 1) + '</span>' : "";
        return '<div class="shared-live-photo-card"><button type="button" data-live-photo-group="' + groupIndex + '"><img src="' + escapeHTML(firstPhoto.photo) + '" alt="' + escapeHTML(group.credit || "") + '" loading="lazy"></button>' +
          (group.credit ? '<span class="shared-live-credit-tag">' + escapeHTML(group.credit) + '</span>' : '') + multiBadge + '</div>';
      }).join("") + '</div></div>';
  }

  function render(live, liveIndex) {
    const setlist = setlistHTML(live, liveIndex);
    const backstage = backstageHTML(live);
    const mobileTabs = setlist && backstage
      ? '<div class="shared-live-mobile-tabs" role="tablist" aria-label="Live 内容"><button class="shared-live-mobile-tab is-active" id="sharedLiveSetlistTab" type="button" role="tab" aria-controls="sharedLiveSetlistPanel" aria-selected="true" data-live-panel-tab="setlist">Setlist</button><button class="shared-live-mobile-tab" id="sharedLiveBackstageTab" type="button" role="tab" aria-controls="sharedLiveBackstagePanel" aria-selected="false" data-live-panel-tab="backstage">Backstage</button></div>'
      : '';
    drawerBody.innerHTML = '<div class="shared-live-drawer-hero">' +
      (live.kv ? '<button class="shared-live-hero-poster-button" type="button" data-live-hero-image><img class="shared-live-hero-poster" src="' + escapeHTML(live.kv) + '" alt="' + escapeHTML(live.name) + '"></button>' : (live.poster ? '<img class="shared-live-hero-poster" src="' + escapeHTML(live.poster) + '" alt="' + escapeHTML(live.name) + '">' : '<div class="shared-live-hero-poster shared-live-hero-unknown"><i></i><strong>' + escapeHTML(live.name) + '</strong><small>UNKNOWN</small></div>')) +
      '<div class="shared-live-hero-info"><div class="shared-live-hero-date">' + stripTime(escapeHTML(live.date)) + '</div>' +
        '<h1 class="shared-live-hero-title" id="sharedLiveDrawerTitle">' + escapeHTML(live.name) + '</h1>' +
        '<div class="shared-live-hero-meta-row">' + (live.tag ? '&#127925; <span class="shared-live-hero-tag">' + escapeHTML(live.tag) + '</span>' : '') + (live.venue ? ' &#128205; ' + escapeHTML(live.venue) : '') + '</div>' +
        '<div class="shared-live-hero-action-row">' +
          (live.video_url ? '<a href="' + escapeHTML(live.video_url) + '" class="shared-live-btn-play" target="_blank" rel="noopener"><svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>WATCH ARCHIVE</a>' : '<span class="shared-live-btn-unrecorded"><svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>UNRECORDED</span>') +
          (live.description ? '<span class="shared-live-hero-desc">' + escapeHTML(live.description) + '</span>' : '') +
        '</div></div></div>' +
      '<div class="shared-live-drawer-content' + (mobileTabs ? ' shared-live-has-tabs' : '') + '">' + mobileTabs + setlist + backstage + '</div>';
    renderedLive = live;
  }

  function handleDrawerClick(event) {
    const pureModeButton = event.target.closest("[data-live-pure-mode]");
    if (pureModeButton) {
      pureMode = !pureMode;
      pureModeButton.setAttribute("aria-pressed", String(pureMode));
      pureModeButton.textContent = pureMode ? "退出 Pure Mode" : "Pure Mode";
      pureModeButton.closest(".shared-live-col-setlist").classList.toggle("shared-live-pure-mode", pureMode);
      dismissHighlightBubble();
      return;
    }
    const panelTab = event.target.closest("[data-live-panel-tab]");
    if (panelTab) {
      const panelName = panelTab.dataset.livePanelTab;
      overlay.querySelectorAll("[data-live-panel-tab]").forEach(function (tab) {
        const active = tab === panelTab;
        tab.classList.toggle("is-active", active);
        tab.setAttribute("aria-selected", String(active));
      });
      overlay.querySelectorAll("[data-live-panel]").forEach(function (panel) {
        panel.classList.toggle("shared-live-mobile-active", panel.dataset.livePanel === panelName);
      });
      const tabs = overlay.querySelector(".shared-live-mobile-tabs");
      if (tabs && global.matchMedia && global.matchMedia("(max-width: 768px)").matches) {
        drawerBody.scrollTop = tabs.offsetTop;
      }
      return;
    }
    const song = event.target.closest("[data-live-song-index]");
    if (song) {
      openSong(Number(song.dataset.liveSongIndex));
      return;
    }
    const mc = event.target.closest("[data-live-mc-index]");
    if (mc) {
      const track = currentLive && currentLive.setlist && currentLive.setlist[Number(mc.dataset.liveMcIndex)];
      if (track) openMc(track);
      return;
    }
    const photo = event.target.closest("[data-live-photo-group]");
    if (photo) {
      openPhotoGroup(Number(photo.dataset.livePhotoGroup));
      return;
    }
    if (event.target.closest("[data-live-hero-image]") && currentLive) openLightbox(currentLive.kv);
  }

  function openSong(index) {
    if (!global.SongModal) return;
    global.SongModal.open(index, {
      songs: currentOptions.songs || global.songsData || [],
      discography: currentOptions.discography || global.discographyData || [],
      lives: currentOptions.lives || global.livesData || []
    });
  }

  const cast = {28: "瑠奈", 29: "莉伽", 1: "Doloris", 2: "Mortis", 3: "Timoris", 4: "Amoris", 5: "Oblivionis"};
  const actNumber = i => "ⅠⅡⅢⅣⅤⅥⅦⅧⅨⅩⅪⅫ"[i] || String(i + 1);
  const isScene = track => track.mc_content && track.mc_file?.replaceAll("\\", "/").startsWith("mc/小剧场/");

  function renderMc(track) {
    mcBody.innerHTML = global.renderMarkdown
      ? global.renderMarkdown(track.mc_content, { mode: "mc" })
      : escapeHTML(track.mc_content).replace(/\n/g, "<br>");
  }

  function setupTheatre(track) {
    const scenes = currentLive.setlist.filter(isScene);
    const dialog = mcBody.parentElement;
    const header = document.createElement("header");
    const nav = document.createElement("nav");
    theatre = { scenes, header, nav, index: -1, previous: document.activeElement };
    mcModal.classList.add("mc-theatre");
    dialog.setAttribute("aria-labelledby", "mc-act-title");
    header.className = "mc-playbill";
    header.innerHTML = '<div class="mc-production"></div>' +
      '<h2 id="mc-act-title" aria-live="polite"></h2>' +
      '<div class="mc-cast" aria-label="出场角色"></div>' +
      '<div class="mc-languages" role="group" aria-label="阅读语言">' +
      '<button data-lang="jp">日文</button><button data-lang="both">双语</button><button data-lang="cn">中文</button></div>';
    header.querySelector(".mc-production").textContent = currentLive.name;
    header.onclick = e => {
      const lang = e.target.dataset.lang;
      if (lang) setReadingMode(lang);
    };
    nav.className = "mc-acts";
    nav.setAttribute("aria-label", "切换幕间");
    nav.innerHTML = '<button data-step="-1" aria-label="上一幕">‹ <span>上一幕</span></button><div>' +
      scenes.map((_, i) => '<button data-act="' + i + '" aria-label="第' + (i + 1) + '幕">' + actNumber(i) + '</button>').join("") +
      '</div><button data-step="1" aria-label="下一幕"><span>下一幕</span> ›</button>';
    nav.onclick = e => {
      const btn = e.target.closest("button");
      if (btn) showAct(btn.dataset.step ? theatre.index + Number(btn.dataset.step) : Number(btn.dataset.act));
    };
    mcBody.before(header);
    mcBody.after(nav);
    mcBody.tabIndex = 0;
    nav.hidden = scenes.length < 2;
    showAct(scenes.indexOf(track));
    setReadingMode("both");
  }

  function setReadingMode(lang) {
    // 切换语言后，保持当前台词在阅读区中的位置。
    const top = mcBody.getBoundingClientRect().top;
    const cells = [...mcBody.querySelectorAll(".mc-col")];
    const index = mcBody.scrollTop ? cells.findIndex(cell => cell.getBoundingClientRect().bottom > top) : -1;
    const offset = index < 0 ? 0 : cells[index].getBoundingClientRect().top - top;
    mcModal.dataset.reading = lang;
    theatre.header.querySelectorAll("[data-lang]").forEach(btn =>
      btn.setAttribute("aria-pressed", String(btn.dataset.lang === lang)));
    if (index >= 0) {
      const anchor = cells[index - index % 2 + (lang === "cn" ? 1 : 0)];
      if (anchor) mcBody.scrollTop += anchor.getBoundingClientRect().top - top - offset;
    }
  }

  function showAct(index) {
    const { scenes, header, nav } = theatre;
    if (!scenes[index] || theatre.index === index) return;
    const first = theatre.index === -1;
    theatre.index = index;
    renderMc(scenes[index]);
    const grid = mcBody.querySelector(".mc-columns");
    const title = mcBody.querySelector("h1")?.textContent.trim();
    header.querySelector("h2").textContent = title && !/^幕[间間]\s*\d+$/.test(title)
      ? title : "幕間 " + actNumber(index);
    header.querySelector(".mc-languages").hidden = !grid;
    if (grid) {
      grid.querySelectorAll(".mc-col").forEach(cell => {
        cell.lang = cell.classList.contains("mc-col-jp") ? "ja" : "zh-CN";
        if (cell.querySelector("h1")) { cell.remove(); return; }
        if (/^[♪（(]/.test(cell.textContent.trim())) cell.classList.add("mc-direction");
      });
    } else {
      mcBody.querySelector("h1")?.remove();
    }
    const legend = header.querySelector(".mc-cast");
    legend.replaceChildren();
    for (const id of [28, 29, 1, 2, 3, 4, 5]) {
      const lines = mcBody.querySelectorAll(".mc-c" + id);
      if (!lines.length) continue;
      const label = document.createElement("span");
      label.className = "mc-c" + id;
      label.textContent = cast[id];
      label.tabIndex = 0;
      const highlight = active => {
        mcBody.querySelectorAll(".mc-speaking").forEach(line => line.classList.remove("mc-speaking"));
        mcBody.classList.toggle("mc-highlighting", active);
        if (active) lines.forEach(line => line.classList.add("mc-speaking"));
      };
      label.onmouseenter = label.onfocus = () => highlight(true);
      label.onmouseleave = label.onblur = () => highlight(false);
      legend.append(label);
    }
    mcBody.classList.remove("mc-highlighting");
    nav.querySelectorAll("[data-act]").forEach((btn, i) => btn.setAttribute("aria-current", String(i === index)));
    nav.firstElementChild.disabled = index === 0;
    nav.lastElementChild.disabled = index === scenes.length - 1;
    mcBody.scrollTop = 0;
    if (!first && !global.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      mcBody.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260 });
    }
  }

  function openMc(track) {
    if (!track.mc_content) return;
    if (isScene(track)) setupTheatre(track);
    else renderMc(track);
    mcModal.classList.add("shared-live-active");
    mcModal.setAttribute("aria-hidden", "false");
    if (theatre) mcBody.focus({ preventScroll: true });
    document.body.style.overflow = "hidden";
  }

  function dismissMc() {
    if (!theatre || global.matchMedia("(prefers-reduced-motion: reduce)").matches) return closeMc();
    if (theatre.exit) return;
    mcModal.classList.add("mc-closing");
    theatre.exit = mcModal.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 240 });
    theatre.exit.onfinish = closeMc;
  }

  function closeMc() {
    if (!mcModal || !mcModal.classList.contains("shared-live-active")) return;
    mcModal.classList.remove("shared-live-active");
    if (theatre) {
      theatre.exit?.cancel();
      theatre.header.remove();
      theatre.nav.remove();
      mcBody.removeAttribute("tabindex");
      mcBody.parentElement.removeAttribute("aria-labelledby");
      mcBody.classList.remove("mc-highlighting");
      mcModal.classList.remove("mc-theatre", "mc-closing");
      delete mcModal.dataset.reading;
      theatre.previous?.focus({ preventScroll: true });
      theatre = null;
    }
    mcModal.setAttribute("aria-hidden", "true");
    restoreBodyScroll();
  }

  function openPhotoGroup(groupIndex) {
    const group = photoGroups[groupIndex];
    if (!group) return;
    openLightbox(
      group.photos[0].photo,
      group.photos.map(function (photo) { return photo.photo; }),
      0,
      group.photos.map(function (photo) { return photo.credit || group.credit || ""; }),
      group.photos.map(function (photo) { return photo.credit_text || ""; }),
      group.photos.map(function (photo) { return photo.source_url || group.source_url || ""; }),
      group.photos.map(function (photo) { return photo.source_label || group.source_label || ""; })
    );
  }

  function openLightbox(src, group, index, credits, creditTexts, sourceUrls, sourceLabels) {
    lightboxGroup = group && group.length ? group : null;
    lightboxIndex = index === undefined ? 0 : index;
    lightboxCredits = credits || [];
    lightboxCreditTexts = creditTexts || [];
    lightboxSourceUrls = sourceUrls || [];
    lightboxSourceLabels = sourceLabels || [];
    lightbox.querySelectorAll('.shared-live-kv-lightbox-img').forEach(image => image.remove());
    (lightboxGroup || [src]).forEach(function (source, i) {
      const image = document.createElement('img');
      image.src = source;
      image.className = 'shared-live-kv-lightbox-img' + (i === lightboxIndex ? ' shared-live-active' : '');
      image.alt = '图片 ' + (i + 1);
      lightbox.insertBefore(image, lightboxHud);
      if (i === lightboxIndex) lightboxImage = image;
    });
    lightbox.querySelectorAll(".shared-live-kv-lightbox-arrow").forEach(function (arrow) { arrow.style.display = lightboxGroup ? "flex" : "none"; });
    lightbox.querySelector(".shared-live-hud-counter").style.display = lightboxGroup ? "flex" : "none";
    lightboxHud.classList.toggle("shared-live-hidden", !lightboxGroup);
    if (lightboxGroup) updateLightboxHud();
    else lightbox.querySelector(".shared-live-hud-source-btn").style.display = "none";
    lightbox.classList.add("shared-live-active");
    lightbox.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
  }

  function prepareBackstageText() {
    const renderer = global.WijipediaEmoji;
    if (!renderer) return;
    if (photoTextRenderer !== renderer) preparedPhotoTexts.clear();
    photoTextRenderer = renderer;
    photoGroups.forEach(function (group) {
      group.photos.forEach(function (photo) {
        [photo.credit || group.credit || "", photo.credit_text || ""].forEach(function (text) {
          if (!preparedPhotoTexts.has(text)) preparedPhotoTexts.set(text, renderer.prepareText(text));
        });
      });
    });
  }

  function setPhotoText(element, text) {
    const renderer = global.WijipediaEmoji;
    const previous = photoTextState.get(element);
    if (previous && previous.text === text && previous.renderer === renderer) return;
    if (renderer) {
      if (!preparedPhotoTexts.has(text)) preparedPhotoTexts.set(text, renderer.prepareText(text));
      renderer.applyText(element, preparedPhotoTexts.get(text));
    } else element.textContent = text;
    photoTextState.set(element, { text: text, renderer: renderer });
  }

  document.addEventListener("wijipedia:emoji-ready", function () {
    prepareBackstageText();
    if (lightboxGroup) updateLightboxHud();
  });

  const photoSourceNames = new Map([
    ["x.com", "X"],
    ["twitter.com", "X"],
    ["instagram.com", "INSTAGRAM"],
    ["summersonic.com", "SUMMER SONIC"],
    ["times.abema.tv", "ABEMA TIMES"],
    ["ototoy.jp", "OTOTOY"],
    ["spice.eplus.jp", "SPICE"],
    ["lisani.jp", "リスアニ！"],
    ["animatetimes.com", "アニメイトタイムズ"],
    ["rollingstonejapan.com", "Rolling Stone Japan"],
    ["prtimes.jp", "PR TIMES"],
    ["natalie.mu", "ナタリー"]
  ]);

  function updateLightboxHud() {
    setPhotoText(lightbox.querySelector(".shared-live-hud-title"), lightboxCredits[lightboxIndex] || "");
    setPhotoText(lightbox.querySelector(".shared-live-hud-desc"), lightboxCreditTexts[lightboxIndex] || "");
    lightbox.querySelector(".shared-live-counter-num").textContent = "[ " + (lightboxIndex + 1) + " / " + lightboxGroup.length + " ]";
    const source = lightbox.querySelector(".shared-live-hud-source-btn");
    const label = (lightboxSourceLabels[lightboxIndex] || "").trim().toLowerCase();
    if (label === "yes" && lightboxSourceUrls[lightboxIndex]) {
      source.href = lightboxSourceUrls[lightboxIndex];
      const host = source.hostname.replace(/^(www|mobile)\./, "");
      source.textContent = "↗ " + (photoSourceNames.get(host) || host || "SOURCE");
      source.style.display = "flex";
    } else source.style.display = "none";
  }

  function moveLightbox(direction) {
    if (!lightboxGroup) return;
    lightboxIndex = ((lightboxIndex + direction) % lightboxGroup.length + lightboxGroup.length) % lightboxGroup.length;
    lightboxImage.classList.remove('shared-live-active');
    lightboxImage = lightbox.querySelectorAll('.shared-live-kv-lightbox-img')[lightboxIndex];
    lightboxImage.classList.add('shared-live-active');
    updateLightboxHud();
  }

  function closeLightbox() {
    if (!lightbox || !lightbox.classList.contains("shared-live-active")) return;
    lightbox.classList.remove("shared-live-active");
    lightbox.querySelectorAll('.shared-live-kv-lightbox-img').forEach(function (image) {
      image.classList.remove('shared-live-active');
    });
    lightbox.setAttribute("aria-hidden", "true");
    lightboxGroup = null;
    lightboxIndex = 0;
    restoreBodyScroll();
  }

  function dismissHighlightBubble() {
    clearTimeout(bubbleTimer);
    if (bubbleEl) bubbleEl.classList.remove("shared-live-show");
  }

  function showHighlightBubble(event) {
    if (!overlay || !overlay.classList.contains("shared-live-active")) return;
    const highlight = event.target.closest(".shared-live-track-highlight[data-tooltip]");
    if (!highlight || !overlay.contains(highlight)) return;
    clearTimeout(bubbleTimer);
    bubbleTimer = setTimeout(function () {
      if (!overlay.classList.contains("shared-live-active") || !highlight.isConnected || !highlight.matches(":hover")) return;
      if (!bubbleEl) {
        bubbleEl = document.createElement("div");
        bubbleEl.className = "shared-live-highlight-bubble";
        bubbleEl.style.zIndex = String(currentLayer + 50);
        document.body.appendChild(bubbleEl);
      }
      bubbleEl.textContent = highlight.getAttribute("data-tooltip") || "";
      const rect = highlight.getBoundingClientRect();
      const panel = highlight.closest(".shared-live-col-setlist").getBoundingClientRect();
      const leftEdge = Math.max(8, panel.left);
      const rightEdge = Math.min(window.innerWidth - 8, panel.right);
      bubbleEl.style.maxWidth = Math.min(360, rightEdge - leftEdge) + "px";
      const bubbleRect = bubbleEl.getBoundingClientRect();
      bubbleEl.style.left = Math.max(leftEdge, Math.min(rect.left, rightEdge - bubbleRect.width)) + "px";
      const below = rect.bottom + 8;
      const top = below + bubbleRect.height <= window.innerHeight - 8
        ? below
        : rect.top - bubbleRect.height - 8;
      bubbleEl.style.top = Math.max(8, top) + "px";
      bubbleEl.classList.add("shared-live-show");
    }, 350);
  }

  function hideHighlightBubble(event) {
    const highlight = event.target.closest(".shared-live-track-highlight[data-tooltip]");
    if (!highlight || (event.relatedTarget && highlight.contains(event.relatedTarget))) return;
    dismissHighlightBubble();
  }

  function open(indexOrLive, options) {
    ensureMarkup();
    const settings = options || {};
    const lives = settings.lives || global.livesData || [];
    const liveIndex = typeof indexOrLive === "number" ? indexOrLive : lives.indexOf(indexOrLive);
    const live = typeof indexOrLive === "number" ? lives[indexOrLive] : indexOrLive;
    if (!live) return false;
    if (typeof settings.beforeOpen === "function") settings.beforeOpen(live);
    let savedScrollTop = 0;

    function activate() {
      currentOptions = settings;
      currentLive = live;
      if (renderedLive !== live) render(live, liveIndex);
      drawerBody.scrollTop = savedScrollTop;
      overlay.classList.add("shared-live-active");
      overlay.setAttribute("aria-hidden", "false");
      const hit = global.SearchPassage?.take("#live=" + live.hash_id);
      if (hit && /^mc-\d+$/.test(hit.part)) {
        const track = live.setlist[Number(hit.part.slice(3))];
        if (track?.mc_content) {
          openMc(track);
          global.SearchPassage.reveal([mcBody], hit.needle);
        }
      }
    }

    if (global.OverlayManager) {
      return global.OverlayManager.open({
        type: "live",
        id: live.hash_id || live.name,
        hash: "#live=" + encodeURIComponent(live.hash_id),
        manageHash: !!settings.updateHash,
        activate: activate,
        capture: function () {
          if (currentLive === live) savedScrollTop = drawerBody.scrollTop;
        },
        deactivate: function () {
          closeMc();
          closeLightbox();
          overlay.classList.remove("shared-live-active");
          overlay.setAttribute("aria-hidden", "true");
          dismissHighlightBubble();
        },
        getElement: function () { return overlay; },
        setLayer: function (layer) {
          currentLayer = layer;
          overlay.style.zIndex = String(layer);
          mcModal.style.zIndex = String(layer + 100);
          lightbox.style.zIndex = String(layer + 200);
          if (bubbleEl) bubbleEl.style.zIndex = String(layer + 50);
        },
        setInteractive: function (interactive) {
          if (interactive) return;
          closeMc();
          closeLightbox();
          dismissHighlightBubble();
        },
        onRemove: function () {
          if (currentLive === live) {
            currentLive = null;
            currentOptions = {};
          }
          if (typeof settings.afterClose === "function") settings.afterClose();
        }
      });
    }

    activate();
    document.body.style.overflow = "hidden";
    if (settings.updateHash) history.replaceState(null, "", "#live=" + encodeURIComponent(live.hash_id));
    return true;
  }

  function close() {
    if (!overlay || !overlay.classList.contains("shared-live-active")) return;
    if (global.OverlayManager && currentLive) {
      global.OverlayManager.close("live", currentLive.hash_id || currentLive.name);
      return;
    }
    closeMc();
    closeLightbox();
    overlay.classList.remove("shared-live-active");
    overlay.setAttribute("aria-hidden", "true");
    dismissHighlightBubble();
    const options = currentOptions;
    if (options.updateHash && location.hash.startsWith("#live=")) history.replaceState(null, "", location.pathname + location.search);
    currentLive = null;
    currentOptions = {};
    if (typeof options.afterClose === "function") options.afterClose();
    else restoreBodyScroll();
  }

  function refreshContext(options) {
    if (!currentLive || !overlay || !overlay.classList.contains("shared-live-active")) return;
    Object.assign(currentOptions, options);
    const position = drawerBody.scrollTop;
    render(currentLive, (currentOptions.lives || global.livesData || []).indexOf(currentLive));
    drawerBody.scrollTop = position;
  }

  function normalizedTitle(value) {
    return String(value || "").replace(/[\s\u00a0]+/g, "").replace(/[「」『』]/g, function (mark) { return mark; }).toLowerCase();
  }

  function findByTitle(title, lives) {
    const target = normalizedTitle(title);
    const data = lives || global.livesData || [];
    if (!target) return -1;
    let index = data.findIndex(function (live) { return normalizedTitle(live.name) === target; });
    if (index >= 0) return index;
    index = data.findIndex(function (live) { return normalizedTitle(live.name).startsWith(target); });
    return index;
  }

  document.addEventListener("keydown", function (event) {
    if (theatre && !event.altKey && !event.ctrlKey && !event.metaKey) {
      if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
        event.preventDefault();
        event.stopImmediatePropagation();
        showAct(theatre.index + (event.key === "ArrowLeft" ? -1 : 1));
        return;
      }
      if (event.key === "Tab") {
        const items = [...mcModal.querySelectorAll("button:enabled,[tabindex='0']")].filter(el => el.offsetWidth);
        const end = items[items.length - 1];
        if (document.activeElement === (event.shiftKey ? items[0] : end)) {
          event.preventDefault();
          (event.shiftKey ? end : items[0]).focus();
        }
      }
    }
    if (event.key !== "Escape" || !overlay) {
      if (lightbox && lightbox.classList.contains("shared-live-active")) {
        if (event.key === "ArrowLeft") moveLightbox(-1);
        if (event.key === "ArrowRight") moveLightbox(1);
      }
      return;
    }
    if (global.OverlayManager && !global.OverlayManager.isTop("live", currentLive && (currentLive.hash_id || currentLive.name))) return;
    if (!global.OverlayManager && global.InterviewOverlay && global.InterviewOverlay.isOpen()) return;
    if (mcModal.classList.contains("shared-live-active")) { event.preventDefault(); event.stopImmediatePropagation(); dismissMc(); return; }
    if (!global.OverlayManager && global.SongModal && global.SongModal.isOpen()) return;
    if (lightbox.classList.contains("shared-live-active")) { event.preventDefault(); event.stopImmediatePropagation(); closeLightbox(); return; }
    if (overlay.classList.contains("shared-live-active")) { event.preventDefault(); event.stopImmediatePropagation(); close(); }
  }, true);

  global.LiveDrawer = {
    open: open,
    close: close,
    refreshContext: refreshContext,
    isOpen: function () { return !!(overlay && overlay.classList.contains("shared-live-active")); },
    isAuxiliaryOpen: function () { return !!((mcModal && mcModal.classList.contains("shared-live-active")) || (lightbox && lightbox.classList.contains("shared-live-active"))); },
    findByTitle: findByTitle,
    openByTitle: function (title, options) {
      const settings = options || {};
      const lives = settings.lives || global.livesData || [];
      const index = findByTitle(title, lives);
      return index >= 0 ? open(index, settings) : false;
    }
  };
})(window);
