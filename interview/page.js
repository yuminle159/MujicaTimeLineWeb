(function () {
  "use strict";

  const gallery = document.getElementById("gallery");
  const noResults = document.getElementById("noResults");
  const resultCount = document.getElementById("resultCount");
  const sortButton = document.getElementById("interviewSortBtn");
  const translatedFilterButton = document.getElementById("filterTranslated");
  let searchQuery = "";
  let interviewSortReverse = false;
  let showTranslatedOnly = false;

  function formatDate(dateStr) {
    if (!dateStr) return "";
    dateStr = dateStr.replace(/\s[\d:]+$/, "").trim();
    const match = dateStr.match(/(\d{4})[\/\-.年](\d{1,2})[\/\-.月](\d{1,2})[日]?/);
    return match ? match[1] + "/" + match[2].padStart(2, "0") + "/" + match[3].padStart(2, "0") : dateStr;
  }

  function escapeHTML(value) {
    const element = document.createElement("div");
    element.textContent = value || "";
    return element.innerHTML;
  }

  function readingIndicator(state) {
    if (!state || state.scrollTop <= 20) return "";
    const known = Number.isFinite(state.progress);
    const percent = known ? Math.max(1, Math.round(state.progress * 100)) : 0;
    const label = known && state.progress >= .98 ? "上次读至末尾" : (known ? `继续阅读 · ${percent}%` : "继续阅读");
    return '<span class="card-reading-track" aria-hidden="true"><i style="width:' + (known ? percent : 0) + '%"></i></span><span class="card-reading-label">' + label + '</span>';
  }

  function updateReadingIndicator(card, state) {
    const indicator = card.querySelector(".card-reading-state");
    indicator.innerHTML = readingIndicator(state);
    indicator.hidden = !indicator.innerHTML;
  }

  const { covers, series, frame } = InterviewCovers;

  function articleLink(item, group) {
    const link = document.createElement("a");
    const index = interviewData.indexOf(item);
    const spec = covers[item.hash_id];
    link.href = "#" + encodeURIComponent(item.hash_id);
    link.dataset.interviewKey = item.hash_id;
    link.className = group ? "iv-part" : "interview-card";
    link.addEventListener("click", event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      InterviewOverlay.open(index);
    });
    const photo = frame(item.hash_id, item.poster, formatDate(item.date));
    if (InterviewSpoilers.has(item)) photo.insertAdjacentHTML("beforeend", InterviewSpoilers.markup);
    if (group) {
      const show = () => {
        group.querySelector(".iv-picture").replaceChildren(photo);
        group.querySelectorAll(".iv-part").forEach(a => a.classList.toggle("is-shown", a === link));
      };
      if (!group.querySelector(".iv-part")) {
        show();
        link.classList.add("is-shown");
      }
      link.addEventListener("focus", show);
      link.addEventListener("mouseenter", show);
    } else link.append(photo);

    const status = item.if_translated === "yes" ? "有中译" : "暂无中译";
    link.insertAdjacentHTML("beforeend",
      (group ? '<span class="iv-number">' + spec.part + '<time>' + formatDate(item.date) + '</time></span>' : '') +
      '<span class="card-info"><span class="card-title">' + escapeHTML(item.title) + '</span>' +
      '<span class="card-interviewee">' + escapeHTML(item.interviewee) + '<span class="iv-status">' + status + '</span></span>' +
      '<span class="card-reading-state" hidden></span></span>');
    updateReadingIndicator(link, InterviewOverlay.getReadingState(item, index));
    return link;
  }

  function renderCards(data) {
    const sorted = data.slice().sort(function (a, b) {
      const comparison = (a.date || "").localeCompare(b.date || "");
      return interviewSortReverse ? -comparison : comparison;
    });
    const terms = searchQuery.split(/\s+/).map(window.wiSearchKey).filter(Boolean);
    const matches = sorted.filter(item => {
      if (window.duoOnly && !(item.interviewee.includes("佐佐木李子") && item.interviewee.includes("高尾奏音"))) return false;
      const spec = covers[item.hash_id];
      const text = window.wiSearchKey([item.title, item.interviewee, spec?.label, spec?.part, series[spec?.series_id]?.name].join(" "));
      return terms.every(word => window.wiIncludes(text, word));
    });
    const filtered = matches.filter(item => !showTranslatedOnly || item.if_translated === "yes");
    resultCount.textContent = filtered.length + " 篇";
    noResults.textContent = matches.length ? "匹配的访谈暂无中译，取消「仅显示已翻译」可查看 " + matches.length + " 篇" : "没有找到匹配的访谈";
    noResults.style.display = filtered.length ? "none" : "block";
    gallery.replaceChildren();
    gallery.classList.toggle("iv-single", filtered.length === 1);
    const groups = new Map();
    for (const item of filtered) {
      const key = covers[item.hash_id]?.series_id || item.hash_id;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(item);
    }
    for (const [key, parts] of groups) {
      const info = series[key];
      if (!info) {
        gallery.append(articleLink(parts[0]));
        continue;
      }
      const group = document.createElement("section");
      group.className = "iv-series";
      group.innerHTML = '<div class="iv-picture"></div><div class="iv-source">' + escapeHTML(info.source) +
        (info.partial ? " · 本站收录两篇" : "") + '</div><h2>' + escapeHTML(info.name) + '</h2>';
      parts.sort((a, b) => covers[a.hash_id].part_order - covers[b.hash_id].part_order);
      for (const part of parts) group.append(articleLink(part, group));
      gallery.append(group);
    }
  }

  document.getElementById("searchInput").addEventListener("input", function () {
    searchQuery = this.value.trim();
    renderCards(interviewData);
  });

  translatedFilterButton.addEventListener("click", function () {
    showTranslatedOnly = !showTranslatedOnly;
    translatedFilterButton.classList.toggle("active", showTranslatedOnly);
    translatedFilterButton.setAttribute("aria-pressed", String(showTranslatedOnly));
    renderCards(interviewData);
  });

  sortButton.addEventListener("click", function () {
    interviewSortReverse = !interviewSortReverse;
    sortButton.innerHTML = interviewSortReverse ? "<span>最新在前</span>" : "<span>最早在前</span>";
    renderCards(interviewData);
  });

  InterviewOverlay.configure({ data: interviewData, manageHash: true });
  document.addEventListener("interviewreadingchange", function (event) {
    gallery.querySelectorAll("[data-interview-key]").forEach(function (card) {
      if (card.dataset.interviewKey === event.detail.key) updateReadingIndicator(card, event.detail.state);
    });
  });
  window.addEventListener("storage", function (event) {
    if (event.key && !event.key.startsWith("wijipedia:interview-reading:v1:")) return;
    gallery.querySelectorAll("[data-interview-key]").forEach(function (card) {
      const index = interviewData.findIndex(function (item) { return (item.hash_id || item.title) === card.dataset.interviewKey; });
      if (index >= 0) updateReadingIndicator(card, InterviewOverlay.getReadingState(interviewData[index], index));
    });
  });
  renderCards(interviewData);

  // Something New 入口：使用可读的 title 定位，并直接打开采访组件。
  const directInterviewTitle = new URLSearchParams(window.location.search).get("interview");
  if (directInterviewTitle) {
    const directIndex = interviewData.findIndex(function (item) { return item.title === directInterviewTitle; });
    const cleanUrl = new URL(window.location.href);
    cleanUrl.searchParams.delete("interview");
    window.history.replaceState(null, "", cleanUrl.pathname + cleanUrl.search + cleanUrl.hash);
    if (directIndex >= 0) InterviewOverlay.open(directIndex);
  }

  if (!directInterviewTitle && window.location.hash) {
    let hashId = window.location.hash.slice(1);
    try { hashId = decodeURIComponent(hashId); } catch (error) { hashId = ""; }
    if (hashId && !/^(song|live|discography)=/.test(hashId)) {
      setTimeout(function () { InterviewOverlay.openByHash(hashId); }, 200);
    }
  }
  window.addEventListener('hashchange', () => {
    let hash;
    try { hash=decodeURIComponent(location.hash.slice(1)); } catch { return; }
    OverlayManager.dismissForNavigation();
    if(hash)InterviewOverlay.openByHash(hash);
  });
})();
