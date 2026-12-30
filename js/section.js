(()=>{
 const get=s=>document.querySelector(s)
 const click=s=>get(s)?.click()
 function change(el,ev){el.dispatchEvent(new Event(ev,{bubbles:true}))}
 if(bookKey==='intro'){
   const openTheatre=()=>{const el=get('[data-live-theatre]');if(!el)return false;el.click();return true}
   if(!openTheatre()){const mo=new MutationObserver(()=>{if(openTheatre())mo.disconnect()});mo.observe(document.body,{subtree:true,childList:true});setTimeout(()=>mo.disconnect(),4400)}
 }
 if(bookKey==='nonrico')click('[data-focus="personal"]')
 if(bookKey==='duotv'){
   if(get('#aveOnly')?.checked)click('#aveOnly')
   for(let artist of ['佐佐木李子','高尾奏音'])click('input[data-performer="'+artist+'"]')
 }
 if(bookKey==='venues'||bookKey==='liveStats'){
   window.openStats();if(bookKey==='venues')click('[data-view="venues"]')
 }
 if(bookKey==='programStats'){
   window.detailNavigation('programStats',false,()=>window.returnToOrigin()).id='statsBack'
   return
 }
 if(bookKey==='inttime')click('#interviewTimelineTrigger')
 if(bookKey==='atlas')click('#lyricsAtlasTrigger')
 if(bookKey==='duopic')get('#gallerySearchInput').dispatchEvent(new Event('input',{bubbles:true}))
 if(bookPage==='programs'&&initialHash){
   let id=''
   if(initialHash.startsWith('program=')){
    try{id=decodeURIComponent(initialHash.slice(8))}catch{}
   }
   const item=programsData.find(it=>it.program_id===id)
   if(item){
    window.detailNavigation('program',false,()=>{
     if(!window.returnToOrigin())location.replace('./index.html')
    })
    if(get('#aveOnly').checked)click('#aveOnly')
    const q=get('#search');q.value=item.title||item.date||item.episode;change(q,'input')
    // Several broadcasts may have the same title. Resolve the exact episode.
    if(!document.getElementById(id)){q.value=id;change(q,'input')}
    setTimeout(()=>document.getElementById(id)?.scrollIntoView({block:'center'}),100)
   }
 }
 if(bookPage==='timeline'){
   const apply=()=>{let n=get('#calendarViewButton[aria-pressed=true]');get('#calendarViewButton').textContent='按月';get('#timelineViewButton').textContent='按事件';get('[data-filters=show]').textContent='筛选与搜索';get('[data-filters=hide]').textContent='收起筛选';get('.wi-title .wi-counter').textContent=(n?'日历  /  ':'')+(get('.focus-switch-button.active')?.textContent||'').replace(/◆/g,'').replace('ALL','全部').replace('关注','').trim();if(bookKey==='nonrico'&&get('.wi-counter').textContent==='弄李')get('.wi-counter').textContent=''}
   document.addEventListener('click',e=>{if(e.target.closest('#resetTimelineFilters,.focus-switch-button,.view-switch-button'))apply()});apply()
 }
 if(bookPage==='timeline')document.fonts.ready.then(()=>dispatchEvent(new Event('resize')))
 document.querySelectorAll('input[type=search]:not([id]),#yearFilterTags .filter-chip,.filter-chip[data-tag]').forEach((el,i)=>el.id||= 'wiReader'+i)
 const old=window.loadBookState()
 if(!old&&bookPage==='interview'&&/^voices[0-4]$/.test(bookKey)){
    const query=get('#searchInput'); query.value=window.interviewSubjects[+bookKey.slice(-1)]
    change(query,'input')
 }
 if(old&&old.hash===initialHash){
   for(const [sel,v] of old.fields){
     const el=get(sel)
     if(!el)continue
     if(el.type==='checkbox'){if(el.checked!==v)el.click()}
     else if(el.value!==v){el.value=v;change(el,el.matches('select')?'change':'input')}
   }
   for(const name of old.active){let el=get(name);if(el&&!el.matches('.active,[aria-pressed=true]'))el.click()}
   for(const [sel,v] of old.sort){let el=get(sel);if(el&&el.textContent.trim()!==v)el.click()}
   if(old.date&&bookPage==='timeline'){
    click('#timelineMonthPickerToggle')
    get('#timelineYearSelect').value=String(Number(old.date.slice(0,4)))
    get('#timelineMonthSelect').value=String(Number(old.date.slice(5,7)))
    click('#timelineMonthJump')
    const day=get('.timeline-day-number[aria-label^="'+old.date+'"]')
    if(day)day.click()
   }
   if(old.paging&&window._galleryGoPage)window._galleryGoPage(old.paging)
   if(old.limit)for(let i=0;i<old.limit&&!get('#loadMore')?.hidden;i++)click('#loadMore')
   if(old.y)document.fonts.ready.then(()=>{scrollTo(0,old.y);setTimeout(()=>scrollTo(0,old.y),80)})
 }
 window.readState=()=>{
   const fields=[],active=[],sort=[],many=s=>[...document.querySelectorAll(s)]
   for(let el of many('input[type=search][id],select[id],input[type=checkbox][id],input[data-performer]:checked')){
    if(el.closest('[role=dialog],dialog,.timeline-month-picker'))continue
    fields.push([el.id?'#'+CSS.escape(el.id):'input[data-performer="'+CSS.escape(el.dataset.performer)+'"]',el.type==='checkbox'?el.checked:el.value])
   }
   for(let a of many('.main-tag.active,.filter-chip.active,.filter-visibility-button.active,.view-switch-button.active,.sub-tag.active,.type-filters .active,#filterTranslated.active,.live-filter-tag.active,.filter-btn.active')){
     if(a.id){active.push('#'+CSS.escape(a.id));continue}
     for(let attr of ['filter','tag','focus','type','year','filters']){
      let name=a.getAttribute('data-'+attr);if(name!=null){active.push('button[data-'+attr+'="'+CSS.escape(name)+'"]');break}
     }
   }
   for(const el of many('.sort-btn'))sort.push([el.id?'#'+CSS.escape(el.id):'.sort-btn',el.textContent.trim()])
   const date=bookPage==='timeline'&&!get('#timelineCalendar').hidden?get('.is-selected .timeline-day-number')?.getAttribute('aria-label').split('，')[0]:''
   const hash=bookPage==='timeline'?location.hash.slice(1):initialHash
   return {fields,active,sort,date,hash,y:scrollY,paging:Number(get('.pagination-btn.active')?.textContent)||0,limit:Math.max(0,Math.ceil(many('.program-card').length/20)-1)}
 }
 for(const el of document.querySelectorAll('.search-icon')){el.innerHTML=window.getSymbol('search',18)}
 window.addEventListener('error',e=>{
   if(e.target.tagName!=='IMG')return
   const im=e.target
   if(im.classList.contains('loading')||im.closest('.lightbox,.tl-lightbox')||im.closest('.gallery-card,.interview-card')||im.dataset.fixed)return
   setTimeout(()=>{if(!im.isConnected||im.naturalWidth||!im.complete||im.src.startsWith('blob:'))return;im.dataset.fixed='true';im.classList.add('wi-missing');im.src=window.missingImage},100)
 },true)

})()
