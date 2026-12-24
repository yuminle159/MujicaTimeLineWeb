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
      '<div class="live-archive-bar"><span><b>Ave Mujica</b> Live Archive</span>' +
      '<div class="live-pager"><button type="button" data-live-step="-1" aria-label="上一场">‹</button>' +
      '<output></output><button type="button" data-live-step="1" aria-label="下一场">›</button></div>' +
      '<button class="shared-live-close-btn" type="button" aria-label="关闭">&times;</button></div>' +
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
    drawerBody.addEventListener("error", event => {
      const image = event.target;
      if (!image.matches(".folio-print img") || !edition) return;
      const { banner, kv, poster } = edition.live;
      const sources = [...new Set([banner, kv, poster].filter(Boolean))];
      const index = sources.indexOf(image.getAttribute("src"));
      if (index < 0) return;
      image.closest(".folio-banner").classList.replace("scenic", "with-kv");
      if (sources[index + 1]) image.src = sources[index + 1];
      else image.parentElement.remove();
    }, true);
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
          '<span class="shared-live-track-title"' + (track.num ? ' lang="ja"' : '') + ' title="' + escapeHTML(track.title).replace(/"/g, "&quot;") + '"' + action + '>' + escapeHTML(track.title) + (clickable ? ' <span class="shared-live-track-link-icon">&#8599;</span>' : '') + '</span>' +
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
    return '<div class="shared-live-col-gallery" id="sharedLiveBackstagePanel" data-live-panel="backstage" role="tabpanel" aria-labelledby="sharedLiveBackstageTab"><h3 class="shared-live-section-title">Backstage <small>' + live.backstage.length + ' PHOTOS</small></h3><div class="shared-live-photo-grid">' +
      photoGroups.map(function (group, groupIndex) {
        const firstPhoto = group.photos[0];
        const credit = escapeHTML(group.credit || "").replace(/"/g, "&quot;");
        const count = group.photos.length;
        const total = count > 1 ? '<span class="shared-live-photo-count"><svg viewBox="0 0 20 20" aria-hidden="true"><rect x="6" y="2" width="12" height="12" rx="2"/><path d="M2 6v10a2 2 0 0 0 2 2h10"/></svg>' + count + '</span>' : '';
        const caption = credit || total ? '<span class="shared-live-photo-caption" aria-hidden="true"><span>' + credit + '</span>' + total + '</span>' : '';
        return '<div class="shared-live-photo-card"><button type="button" data-live-photo-group="' + groupIndex + '"><img src="' + escapeHTML(firstPhoto.photo) + '" alt="' + (credit || "Backstage") + '，共' + count + '张" loading="lazy">' + caption + '</button></div>';
      }).join("") + '</div></div>';
  }

  function archiveOrder() {
    const list = currentOptions.pageOrder;
    if (list?.includes(currentLive)) return list;
    return currentOptions.lives || global.livesData || [];
  }

  function updatePager() {
    const order = archiveOrder();
    const index = order.indexOf(currentLive);
    const pager = overlay.querySelector(".live-pager");
    pager.hidden = index < 0 || order.length < 2;
    pager.querySelector("output").textContent = String(index + 1).padStart(2, "0") + " / " + order.length;
    pager.querySelectorAll("button").forEach(btn => {
      const target = order[index + Number(btn.dataset.liveStep)];
      btn.disabled = !target;
      btn.title = target ? [stripTime(target.date), target.name].filter(Boolean).join(" · ") : "";
    });
  }

  function changeLive(step) {
    const order = archiveOrder();
    const index = order.indexOf(currentLive);
    if (index < 0 || !order[index + step]) return;
    dismissHighlightBubble();
    open(order[index + step], currentOptions, true);
    if (!global.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      drawerBody.animate([{ opacity: .32 }, { opacity: 1 }], { duration: 230 });
    }
  }

  function archiveDate(value) {
    const date = stripTime(value);
    const match = /^(\d{4})[/-](\d{1,2})[/-](\d{1,2})$/.exec(date);
    if (!match) return escapeHTML(date);
    const [, y, m, d] = match;
    const day = new Date(Date.UTC(+y, m - 1, +d)).getUTCDay();
    return [y, m.padStart(2, "0"), d.padStart(2, "0")].join(".") +
      '<span>' + ["SUN","MON","TUE","WED","THU","FRI","SAT"][day] + '</span>';
  }

  function archiveDetails(live) {
    const title = /^(.+?)\s*(「[^」]+」)(.*)$/.exec(live.name);
    const name = title ? '<small>' + escapeHTML(title[1]) + '</small>' + escapeHTML(title[2]) +
      (title[3] ? '<span>' + escapeHTML(title[3]) + '</span>' : '') : escapeHTML(live.name);
    const icon = path => '<svg viewBox="0 0 24 24" aria-hidden="true">' + path + '</svg>';
    const music = icon('<path d="M9 17V5l11-2v12M9 9l11-2"/><ellipse cx="6" cy="17" rx="3" ry="2.5"/><ellipse cx="17" cy="15" rx="3" ry="2.5"/>');
    const pin = icon('<path d="M12 22S4 14 4 9a8 8 0 1 1 16 0c0 5-8 13-8 13Z"/><circle cx="12" cy="9" r="2.5"/>');
    const venue = pin + escapeHTML(live.venue);
    const hasScenes = (live.setlist || []).some(isScene);
    const curtains = icon('<path d="M2 4h20M3 5v15h5l-2-7q5-3 5-9M21 5v15h-5l2-7q-5-3-5-9M3 13h3m12 0h3M6 5l-1 6M18 5l1 6"/>');
    return '<div class="shared-live-hero-info"><div class="shared-live-hero-date">' + archiveDate(live.date) + '</div>' +
      '<h1 class="shared-live-hero-title" id="sharedLiveDrawerTitle">' + name + '</h1>' +
      (live.description ? '<div class="shared-live-hero-desc">' + escapeHTML(live.description) + '</div>' : '') +
      '<div class="shared-live-hero-meta-row">' +
      (live.tag ? '<span>' + music + escapeHTML(live.tag) + '</span>' : '') +
      (live.venue ? (currentOptions.openVenue ? '<button type="button" data-live-venue title="在场馆图鉴中查看">' + venue + '</button>' : '<span>' + venue + '</span>') : '') +
      '</div><div class="shared-live-hero-action-row">' +
      (live.video_url ? '<a class="shared-live-btn-play" href="' + escapeHTML(live.video_url).replace(/"/g, "&quot;") + '" target="_blank" rel="noopener">' +
        icon('<path d="M6 4v16l13-8z"/>') + 'WATCH ARCHIVE</a>' : '<span class="shared-live-btn-unrecorded">UNRECORDED</span>') +
      (hasScenes ? '<button type="button" class="live-ticket" data-live-theatre>' + curtains + 'INTERLUDE</button>' : '') +
      '</div></div>';
  }

  const lyricStar = '<svg class="star-pin" width="31" height="31" viewBox="-21 -21 42 42" aria-hidden="true"><path d="M-21 0H21M0-21V21M-7-7 7 7M7-7 -7 7" fill="none" stroke="currentColor" stroke-width=".75"/><path fill="currentColor" d="M0-15C1-3 2-1 12 0C2 1 1 3 0 15C-1 3-2 1-12 0C-2-1-1-3 0-15Z"/></svg>';
  const escAttr=v=>escapeHTML(v).replaceAll('"','&quot;');
  const folioIcon=(key,size)=>window.getSymbol(key,size);
  const two=n=>String(n).padStart(2,'0');
  let edition;
  function divideProgramme(tracks){
    // Preserve original order and labels, including M00 or a duplicated number.
    const sequence=tracks.map((track,idx)=>({...track,idx})), count=sequence.filter(t=>t.num).length;
    if(count<=11)return [sequence];
    if(count>22){
      const parts=[],size=Math.ceil(count/Math.ceil(count/11));
      let start=0,seen=0;
      for(const [i,track] of sequence.entries()){
        if(seen===size){
          parts.push(sequence.slice(start,i));
          start=i;seen=0;
        }
        if(track.num)seen++;
        if(seen===size && parts.length===Math.ceil(count/size)-1)break;
      }
      parts.push(sequence.slice(start));
      return parts;
    }
    let pos=0,breaks=[];
    for(const [i,t] of sequence.entries()){
      if(t.num){pos++;continue}
      if(pos>=count-11 && pos<=11)
        breaks.push({point:i,score:Math.abs(pos-count/2)+(t.title==='Interlude'?-2:0)});
    }
    const mid=breaks.sort((a,b)=>a.score-b.score)[0]?.point??sequence.filter(t=>t.num)[Math.ceil(count/2)].idx;
    return [sequence.slice(0,mid),sequence.slice(mid)];
  }
  function movementName(value){
    return escapeHTML(value).replace(/([🜁🜂🜃🜄])/gu,x=>{
      const down='🜃🜄'.includes(x), bar='🜁🜃'.includes(x);
      return '<svg class="sigil" role="img" aria-label="'+x+'" viewBox="0 0 20 20" fill="none" stroke-width="1.35" stroke="currentColor"><path d="'+(down?'M2 3H18L10 17Z':'M2 17H18L10 3Z')+(bar?(down?'M0 9H20':'M0 11H20'):'')+'"/></svg>'
    }).replace(/([~〜]Deep Into The Forest[~〜])/g,'<small>$1</small>').replace(/（そら）/g,'<span>（そら）</span>');
  }
  function programme(state){
    const slice=state.parts[state.act],tracks=slice.filter(t=>t.num),n=tracks.length;
    const rows=Math.floor(n/2),place=n>1?rows:1;
    const spread=[0,0,.28,.217,.177,.145][place]||.128;
    const list=tracks.map((t,j)=>{
      const {bottom:tail,east,row:line}=window.scorePosition(j,n);
      const chord=Math.sqrt(Math.max(0,.365**2-((line-(place-1)/2)*spread)**2));
      const index=state.byName[t.title], name=movementName(t.title);
      const previous=slice[slice.indexOf(t)-1];
      const preface=previous&&/ Solo$/.test(previous.title)?'<i class="stage-instruction">'+escapeHTML(previous.title)+'</i>':'';
      const number='<b>'+escapeHTML(t.num.replace(/^M/,'')||two(j+1))+'</b>';
      const label=lyricStar+number+'<span class="tune-name">'+preface+name+'</span>';
      const piece=index!==undefined?'<button type="button" data-live-song-index="'+index+'">'+label+'</button>':label;
      return '<li lang="ja" class="'+(tail?'end-note':east?'score-right':'score-left')+(/[ぁ-鿿]/.test(t.title)?' has-cjk':'')+'" style="--row:'+(line+1)+';--offset:'+chord.toFixed(4)+'">'+piece+'</li>';
    }).join('');
    const dial=state.dial;
    let moon=dial?'<button class="folio-moon" data-calendar-day title="'+escAttr(state.date)+' · '+dial.phase+' · 月历" aria-label="月历，'+escAttr(state.date)+'，'+dial.phase+'"><img src="'+dial.src+'" alt=""></button>':'';
    const acts=state.parts.length===1?'':'<div class="folio-parts" role="group" aria-label="演出分段">'+state.parts.map((part,a)=>{
      const songs=part.filter(t=>t.num),range=[songs[0].num,songs.at(-1).num].map(v=>v.replace(/^M/,'')).join(' – ');
      return '<button data-division="'+a+'" aria-pressed="'+(state.act===a)+'">'+(state.parts.length>2?'第 '+(a+1)+' 段':a?'后半场':'前半场')+' <span>'+escapeHTML(range)+'</span></button>'
    }).join('')+'</div>';
    let info=slice.some(t=>t.highlight_label||t.highlight_text||t.link||!t.num);
    const scenes=slice.filter(t=>t.mc_content);
    const drill=scenes.length?'<div class="folio-cues">'+scenes.map((t,j)=>'<button data-live-mc-index="'+t.idx+'">'+(t.title==='Interlude'?'幕间 '+two(state.live.setlist.slice(0,t.idx+1).filter(i=>i.title===t.title).length):escapeHTML(t.title==='Intro'?'序幕':t.title))+'</button>').join('')+'</div>':'';
    const notes=info?'<details class="concert-notes"'+(pureMode?'':' open')+'><summary><span>演出注记</span><em>Notes</em></summary><div class="concert-note-table">'+slice.map(t=>{
      const src=/^https?:\/\//i.test(t.link||'')?'<a class="performance-source" rel="noopener" target="_blank" href="'+escAttr(t.link)+'" aria-label="查看来源" title="查看来源">'+folioIcon('ext',16)+'</a>':'';
      const songIndex=state.byName[t.title];
      const attr=t.mc_content?'data-live-mc-index="'+t.idx+'"':songIndex!==undefined?'data-live-song-index="'+songIndex+'"':'';
      const text=movementName(t.title);
      return '<div class="concert-note '+(t.num?'':'is-cue')+'"><b>'+escapeHTML(t.num||'')+'</b><div'+(t.num?' lang="ja"':'')+'>'+(attr?'<button '+attr+'>'+text+(t.mc_content?'　'+folioIcon('book',16):'')+'</button>':text)+'</div><span><i>'+escapeHTML(t.highlight_label)+'</i>'+escapeHTML(t.highlight_text)+'</span>'+src+'</div>';
    }).join('')+'</div></details>':'';
    return '<div class="concert-part"><div class="folio-heading"><h2>演出曲目</h2>'+acts+'</div><div class="star-score" style="--count:'+place+';--spread:'+spread+';--size:'+(place<3?.79:1)+'">'+moon+
      '<ol class="tunes" aria-label="演出曲目">'+list+'</ol></div>'+drill+notes+'</div>';
  }
  function mast(state){
    const l=state.live,title=l.name,match=/^(.+?)\s*「([^」]+)」(.*)$/.exec(title),ev=/^EVANESCENCE (\d{4}) JAPAN D(\d)$/.exec(title);
    let prefix=match?match[1]:'',headline=match?match[2]:title,suffix=match?match[3].trim():'';
    if(ev){prefix='Ave Mujica　/　Support Act';headline='Evanescence';suffix=ev[1]+' Japan';}
    const photo=l.banner;
    const poster=photo||l.kv||l.poster;
    const hasPlay=l.setlist?.some(isScene);
    const titleLang=window.hasKana(title)?' lang="ja"':'';
    const meta=[archiveDate(l.date),l.venue?(currentOptions.openVenue?'<button data-live-venue title="在场馆图鉴中查看">'+escapeHTML(l.venue)+'</button>':escapeHTML(l.venue)):'',escapeHTML(l.tag),escapeHTML(l.description),ev?'Day '+ev[2]:''].filter(Boolean);
    const options=(l.video_url?'<a target="_blank" rel="noopener" href="'+escAttr(l.video_url)+'">演出影像 '+folioIcon('ext',15)+'</a>':'')+(l.kv?'<button data-live-hero-image>主视觉 '+folioIcon('expand',16)+'</button>':'')+(hasPlay?'<button data-live-theatre>幕间剧 '+folioIcon('book',16)+'</button>':'');
    return '<div class="folio-banner '+(photo?'scenic':'with-kv')+'">'+(poster?'<div class="folio-print"><img alt="" src="'+escAttr(poster)+'"></div>':'')+
      '<div class="folio-titling">'+(prefix?'<div class="folio-over"'+titleLang+'>'+escapeHTML(prefix)+'</div>':'')+
      '<h1 id="sharedLiveDrawerTitle"'+titleLang+' class="'+(headline.length>24?'long-name':headline.length>18?'mid-name':'')+'">'+escapeHTML(headline)+(suffix?' <em class="'+(ev?'':'event-edition')+'">'+escapeHTML(suffix)+'</em>':'')+'</h1>'+
      '<div class="folio-meta">'+meta.map(x=>'<span>'+x+'</span>').join('')+'</div>'+(options?'<div class="folio-links">'+options+'</div>':'')+'</div></div>';
  }
  function galleryBody(state){
    const data=state.images;
    const credits=Array.from(new Set(data.map(im=>im.credit).filter(Boolean)));
    const filters=credits.length>1?'<select data-choose-credit aria-label="按发布者筛选"><option value="">全部发布者</option>'+credits.map(c=>'<option value="'+escAttr(c)+'">'+escapeHTML(c)+'</option>').join('')+'</select>':'';
    return '<div class="gallery-legend"><div><small'+(window.hasKana(state.live.name)?' lang="ja"':'')+'>'+escapeHTML(state.live.name)+'　 /　'+escapeHTML(state.date.split('/').map(two).join('.'))+'</small><h2>Backstage</h2></div><div class="gallery-choices">'+filters+'<output>'+data.length+' 张</output></div></div>'+
      '<div class="back-plates">'+data.map((im,i)=>'<figure data-owner="'+escAttr(im.credit)+'"><button type="button" data-enlarge="'+i+'"><img loading="lazy" src="'+escAttr(im.photo)+'" alt="'+escAttr(im.credit||'后台返图')+' · '+two(i+1)+'"><span>'+escapeHTML(im.credit)+'</span></button></figure>').join('')+'</div>';
  }
  function render(live,liveIndex){
    const panel=overlay.querySelector('.shared-live-drawer'),bar=panel.querySelector('.live-archive-bar');
    const enabled=!!live.setlist?.length;
    panel.setAttribute('aria-labelledby','sharedLiveDrawerTitle');
    panel.classList.add('full-concert');panel.classList.toggle('concert-notice',!enabled);bar.querySelector('.folio-sides')?.remove();
    edition=null;

    const date=stripTime(live.date);
    const images=(live.backstage||[]).map(image=>({...image,fullPhoto:image.fullPhoto||image.photo}));
    const s=edition={live,date,images,back:false,act:0,scroll:[0,0],byName:buildSongLookup(currentOptions.songs||global.songsData||[]),dial:window.folioMoon(date),parts:divideProgramme(live.setlist||[])};
    if(!enabled){
      const mark=live.poster?'<button type="button" class="notice-mark" data-notice-print title="查看演出海报"><img src="'+escAttr(live.poster)+'" alt="'+escAttr(live.name)+'"></button>':'';
      const dial=s.dial?'<button class="notice-sky" data-calendar-day title="月历"><img src="'+s.dial.src+'" alt="'+s.dial.phase+'"><span>'+s.dial.phase+' · 月历 '+folioIcon('arrow',19)+'</span></button>':'';
      drawerBody.innerHTML='<article id="performance" class="folio-page announcement">'+mark+mast(s)+dial+'</article>';
      renderedLive=live;
      return
    }
    pureMode=false;
    if(images.length){
      bar.querySelector('span').insertAdjacentHTML('afterend','<div class="folio-sides" role="group" aria-label="演出档案"><button data-side="0" aria-pressed="true" aria-controls="performance">Setlist</button><i></i><button data-side="1" aria-pressed="false" aria-controls="return-photos">Backstage <sup>'+images.length+'</sup></button></div>');
    }
    drawerBody.innerHTML='<article class="folio-page" id="performance">'+mast(s)+'<section class="folio-score" aria-live="polite">'+programme(s)+'</section>'+
      (images.length?'<button class="end-turn" data-side="1">Backstage <span>'+images.length+' 张</span>'+folioIcon('arrow',24)+'</button>':'')+
      '</article><article class="folio-page back-page" id="return-photos" hidden></article>';
    const back=drawerBody.querySelector('.back-page');
    back.addEventListener('error',event=>{
      const target=event.target;
      if(target.tagName!=='IMG'||target.dataset.fixed)return;
      target.dataset.fixed='1';target.classList.add('wi-missing');
      target.src=window.missingImage;
      const figure=target.closest('figure');
      if(figure){figure.classList.add('is-unavailable');target.alt='暂未载入 · '+target.alt}
    },true);
    back.addEventListener('change',e=>{
      if(!e.target.matches('[data-choose-credit]'))return;
      let count=0;
      for(const plate of back.querySelectorAll('figure')){plate.hidden=!!e.target.value&&e.target.value!==plate.dataset.owner;if(!plate.hidden)count++}
      back.querySelector('output').textContent=count+' 张';
    })
    renderedLive=live;
  }
  function pageTurn(back){
    const s=edition;
    if(!s||back===s.back||s.turning)return;
    const pages=drawerBody.querySelectorAll('.folio-page'),from=pages[+s.back],to=pages[+back];
    s.scroll[+s.back]=drawerBody.scrollTop;s.turning=true;
    const mark=overlay.querySelector('.folio-sides');
    const art=overlay.querySelector('.shared-live-drawer');
    const redirect=document.activeElement.closest('.end-turn');
    const reveal=()=>{
      if(edition!==s)return;
      if(back&&!to.childNodes.length)to.innerHTML=galleryBody(s);
      from.hidden=true;to.hidden=false;s.back=back;
      drawerBody.scrollTop=s.scroll[+back];
      mark.querySelectorAll('button').forEach((btn,j)=>btn.setAttribute('aria-pressed',String(j===+back)));
      if(redirect)mark.querySelector('button[aria-pressed="true"]').focus({preventScroll:true});
      art.setAttribute('aria-labelledby',back?'backTitle':'sharedLiveDrawerTitle');
      if(back)to.querySelector('h2').id='backTitle';
    };
    if(matchMedia('(prefers-reduced-motion:reduce)').matches||!from.animate){reveal();s.turning=false;return}
    const spin=back?-1:1;from.style.transformOrigin='50% '+(drawerBody.scrollTop+drawerBody.clientHeight*.4)+'px';
    const out=from.animate([{transform:'perspective(1800px) rotateY(0deg)',opacity:1},{transform:'perspective(1800px) rotateY('+spin*68+'deg)',opacity:0}],{duration:270,easing:'cubic-bezier(.4,0,.82,.44)',fill:'both'});
    out.finished.then(()=>{
      if(edition!==s||!from.isConnected)return;
      reveal();out.cancel();to.style.transformOrigin='50% '+(drawerBody.scrollTop+drawerBody.clientHeight*.4)+'px';
      to.animate([{transform:'perspective(1800px) rotateY('+(-spin*68)+'deg)',opacity:0},{transform:'perspective(1800px) rotateY(0deg)',opacity:1}],{duration:410,easing:'cubic-bezier(.12,.6,.22,1)'});
      s.turning=false
    }).catch(()=>{s.turning=false})
  }
  function handleFolioAction(event){
    if(!edition)return false;
    const s=edition,cmd=event.target.closest('button');
    if(!cmd)return false;
    if(cmd.hasAttribute('data-side')){pageTurn(cmd.dataset.side==='1');return true}
    if(cmd.hasAttribute('data-notice-print')){openLightbox(s.live.poster);return true}
    if(cmd.hasAttribute('data-calendar-day')){window.openLunarEntry(s.live.hash_id);return true}
    if(cmd.hasAttribute('data-division')){
      if(s.act===+cmd.dataset.division)return true;
      s.act=+cmd.dataset.division;
      const body=drawerBody.querySelector('.folio-score');
      const notes=body.querySelector('.concert-notes');
      if(notes) pureMode=!notes.open;
      body.innerHTML=programme(s);
      body.querySelector('[aria-pressed=true]').focus({preventScroll:true});
      return true
    }
    if(cmd.hasAttribute('data-enlarge')){
      const plate=s.images[+cmd.dataset.enlarge],credit=drawerBody.querySelector('[data-choose-credit]')?.value;
      const set=s.images.filter(im=>!credit||im.credit===credit);
      const get=k=>set.map(im=>im[k]||'');
      openLightbox(plate.photo,get('photo'),set.indexOf(plate),get('credit'),get('credit_text'),get('source_url'),get('source_label'),get('fullPhoto'));
      return true
    }
    return false
  }

  function renderLegacy(live, liveIndex) {
    const setlist = setlistHTML(live, liveIndex);
    const backstage = backstageHTML(live);
    const mobileTabs = setlist && backstage
      ? '<div class="shared-live-mobile-tabs" role="tablist" aria-label="Live 内容"><button class="shared-live-mobile-tab is-active" id="sharedLiveSetlistTab" type="button" role="tab" aria-controls="sharedLiveSetlistPanel" aria-selected="true" data-live-panel-tab="setlist">Setlist</button><button class="shared-live-mobile-tab" id="sharedLiveBackstageTab" type="button" role="tab" aria-controls="sharedLiveBackstagePanel" aria-selected="false" data-live-panel-tab="backstage">Backstage</button></div>'
      : '';
    drawerBody.innerHTML = '<div class="shared-live-drawer-hero">' +
      (live.kv ? '<button class="shared-live-hero-poster-button" type="button" data-live-hero-image><img class="shared-live-hero-poster" src="' + escapeHTML(live.kv) + '" alt="' + escapeHTML(live.name) + '"></button>' : (live.poster ? '<img class="shared-live-hero-poster" src="' + escapeHTML(live.poster) + '" alt="' + escapeHTML(live.name) + '">' : '<div class="shared-live-hero-poster shared-live-hero-unknown"><i></i><strong>' + escapeHTML(live.name) + '</strong><small>UNKNOWN</small></div>')) +
      archiveDetails(live) + '</div>' +
      '<div class="shared-live-drawer-content' + (mobileTabs ? ' shared-live-has-tabs' : '') + '">' + mobileTabs + setlist + backstage + '</div>';
    renderedLive = live;
  }

  function handleDrawerClick(event) {
    if(handleFolioAction(event))return;

    const pager = event.target.closest("[data-live-step]");
    if (pager) return changeLive(Number(pager.dataset.liveStep));
    if (event.target.closest("[data-live-theatre]")) return openMc(currentLive.setlist.find(isScene));
    if (event.target.closest("[data-live-venue]")) return currentOptions.openVenue(currentLive);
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
        drawerBody.scrollTop += tabs.getBoundingClientRect().top - drawerBody.getBoundingClientRect().top;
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
      '<h2 id="mc-act-title" lang="ja" aria-live="polite"></h2>' +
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
        if (cell.querySelector("h1")) { cell.remove(); return; }
        if (/^[♪（(]/.test(cell.textContent.trim())) cell.classList.add("mc-direction");
      });
    } else {
      mcBody.querySelector("h1")?.remove();
    }
    // Only theatre dialogue uses the speaker colours as light behind white text.
    mcBody.querySelectorAll('span[class^="mc-c"]').forEach(line => {
      if (line.dataset.colors) {
        line.dataset.glowText = line.textContent;
      } else {
        line.style.setProperty("--speaker-glow", "var(--" + line.classList[0] + ", var(--mc-fallback))");
      }
    });
    const legend = header.querySelector(".mc-cast");
    legend.replaceChildren();
    for (const id of [28, 29, 1, 2, 3, 4, 5]) {
      const lines = mcBody.querySelectorAll('.mc-c' + id + ', [data-colors~="c' + id + '"]');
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

  function enlargePhoto(img) {
    if(!img || !img.dataset.src)return;
    const preview=img.dataset.src, original=img.dataset.full;
    img.src=preview;
    delete img.dataset.src;
    if(!original||preview===original||!preview.startsWith('blob:'))return;
    const loader=new Image();
    loader.onload=()=>{if(img.isConnected&&loader.naturalWidth>img.naturalWidth)img.src=original};
    loader.src=original;
  }
  function openLightbox(src, group, index, credits, creditTexts, sourceUrls, sourceLabels, fullSize) {
    lightboxGroup = group && group.length ? group : null;
    lightboxIndex = index === undefined ? 0 : index;
    lightboxCredits = credits || [];
    lightboxCreditTexts = creditTexts || [];
    lightboxSourceUrls = sourceUrls || [];
    lightboxSourceLabels = sourceLabels || [];
    lightbox.querySelectorAll('.shared-live-kv-lightbox-img').forEach(image => image.remove());
    (lightboxGroup || [src]).forEach(function (source, i) {
      const image = document.createElement('img');
      image.dataset.src = source;
      if (fullSize?.[i]) image.dataset.full=fullSize[i];
      if(i===lightboxIndex)enlargePhoto(image);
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
    enlargePhoto(lightboxImage);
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

  function open(indexOrLive, options, switching = false) {
    ensureMarkup();
    const settings = options || {};
    const lives = settings.lives || global.livesData || [];
    const liveIndex = typeof indexOrLive === "number" ? indexOrLive : lives.indexOf(indexOrLive);
    const live = typeof indexOrLive === "number" ? lives[indexOrLive] : indexOrLive;
    if (!live) return false;
    if (typeof settings.beforeOpen === "function") settings.beforeOpen(live);
    let savedScrollTop = 0;

    function activate() {
      const contextChanged = currentOptions !== settings;
      currentOptions = settings;
      currentLive = live;
      overlay.querySelector(".shared-live-drawer").dataset.liveTag = live.tag || "";
      updatePager();
      if (contextChanged || renderedLive !== live) render(live, liveIndex);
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
          if (currentLive === live && currentOptions === settings) {
            currentLive = null;
            currentOptions = {};
          }
          if (typeof settings.afterClose === "function") settings.afterClose();
        }
      }, { replaceTop: switching });
    }

    activate();
    document.body.style.overflow = "hidden";
    if (settings.updateHash) window.history.replaceState(null, "", "#live=" + encodeURIComponent(live.hash_id));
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
    if (options.updateHash && window.location.hash.startsWith("#live=")) window.history.replaceState(null, "", window.location.pathname + window.location.search);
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
      } else if (currentLive && overlay?.classList.contains("shared-live-active") && !overlay.inert &&
          !mcModal.classList.contains("shared-live-active") && !event.defaultPrevented &&
          !event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey &&
          !event.target.closest?.("input,textarea,select,[contenteditable=true]") &&
          (event.key === "ArrowLeft" || event.key === "ArrowRight")) {
        event.preventDefault();
        if (!event.repeat) changeLive(event.key === "ArrowLeft" ? -1 : 1);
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
