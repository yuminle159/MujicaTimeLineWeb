(() => {
  'use strict';
  if (window.bookKey !== 'programStats') return;
  const {all, pool, scope, pairs, personalFacts, group, role, five, unique, cast, people, bands, bandsOf, has, band, dates, series, count} = ProgramAnalysis;
  const $ = id => document.getElementById(id);
  const root = $('programStats'), dialog = $('statsRecords');
  document.body.classList.add('is-program-stats');
  root.hidden = false;
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[c]));
  const tabs = {overview:'统计概览', appearances:'出演统计', trends:'出演趋势', together:'共同出演', series:'节目档案', profile:'个人档案'};
  const kinds = {livestream:'常规直播', special:'特别节目', radio:'广播', other:'其他'};
  const roles = {exclude:'排除固定主持', fixed:'固定主持', host:'单期主持', guest:'嘉宾', participant:'普通出演', unknown:'未标注'};
  const units = {episodes:'期数', days:'出演日', series:'系列数'};
  const modes = {all:'全部同台', noFull:'排除全员', only:'团内仅两人', duet:'全场仅两人'};
  const periods = {month:'按月', quarter:'按季', year:'按年'};
  // The MC speaker order matches interviewSubjects (Doloris through Oblivionis).
  const colors = five.map((_,i) => `var(--mc-c${i+1})`);
  const ave = 'Ave Mujica', others = bands.filter(n => n !== ave);
  const bandColors = new Map(bands.map(n => {
    const hex = people.map(p => cast.get(p)).find(p => p.bands.includes(n))?.color;
    return [n, /^#[0-9a-f]{6}$/i.test(hex) ? 'color-mix(in srgb,'+hex+' 72%,white)' : 'var(--muted)'];
  }));
  const color = name => five.includes(name) ? colors[five.indexOf(name)] : bandColors.get(name) || 'var(--gold)';
  const options = list => Object.fromEntries(list.map(n => [n,n]));
  const members = Object.fromEntries(five.map((n,i) => [i,n]));
  const years = unique(all.map(r => r.date.slice(0,4)).filter(Boolean)).reverse();
  const programs = series(all);
  const params = new URLSearchParams(location.search);
  const get = (key, list, fallback = '') => list.includes(params.get(key)) ? params.get(key) : fallback;
  const state = {
    tab:get('tab', Object.keys(tabs),'overview'), year:get('year',years), series:get('series',programs),
    kind:get('kind',Object.keys(kinds)), role:get('role',Object.keys(roles)),
    member:get('member',Object.keys(members),'0'), pair:get('pair',pairs([], 'all').map(p => p.key)),
    mode:get('mode',Object.keys(modes),'all'), unit:get('unit',Object.keys(units),'episodes'),
    sort:get('sort',Object.keys(kinds)), period:get('period',Object.keys(periods),'month'),
    cumulative:get('cumulative',['1']), lines:get('lines',['members','bands'],'members'),
    month:get('month',unique(all.map(r => r.date.slice(0,7)))), focus:get('focus',[...five,...bands]), cross:get('cross',others)
  };
  const globalKeys = ['tab','year','kind','series','role'];
  const extra = {appearances:['unit','sort'], trends:['period','lines','focus','month','cumulative'], together:['mode','pair','cross'], profile:['member']};
  const note = text => `<p class="ps-note">${esc(text)}</p>`;
  const empty = () => note('当前范围暂无记录。');
  const heading = (en,zh) => `<h2>${en} <small>${esc(zh)}</small></h2>`;
  const block = (label,content) => `<section class="ps-block"><h3>${esc(label)}</h3>${content}</section>`;
  const split = (a,b) => `<div class="ps-split">${a}${b}</div>`;
  function button(key,value,label,active = state[key] === value) {
    return `<button type="button" data-set="${key}" data-value="${esc(value)}" aria-pressed="${active}">${esc(label)}</button>`;
  }
  const choices = (key,items) => `<div class="ps-switch">${Object.entries(items).map(([v,n]) => button(key,v,n)).join('')}</div>`;
  function select(key,label,items,blank) {
    const entries = Object.entries(items);
    if(key === 'year') entries.reverse();
    if(blank) entries.unshift(['',blank]);
    return `<label>${label}<select data-field="${key}">${entries.map(([v,n]) =>
      `<option value="${esc(v)}"${state[key] === v ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select></label>`;
  }
  const episodeTitle = r => !r.title || /^(?:初回放送|第\s*\d+\s*回|#\d+)$/.test(r.title.trim())
    ? [r.program,r.title || r.episode].filter(Boolean).join(' ') : r.title;
  const records = [];
  function link(title,rows,html,cls = '',attrs = '') {
    const index = records.push({title,rows}) - 1;
    return `<button class="${cls}" data-record="${index}" title="${esc(title)} · ${rows.length} 期" ${attrs} ${rows.length ? '' : 'disabled'}>${html}</button>`;
  }
  function showRecords(index) {
    const {title,rows} = records[index];
    dialog.innerHTML = `<div class="ps-dialog-head"><h3 id="recordTitle">${esc(title)} · ${rows.length} 期</h3><button autofocus data-close>关闭 ×</button></div>` +
      [...rows].reverse().map(r => `<article><time>${esc(r.date)} ${r.time ? esc(r.time+' UTC'+r.timezone) : ''} · ${kinds[r.program_type]}</time>
        <h4><a href="./index.html#program=${encodeURIComponent(r.program_id)}">${esc(episodeTitle(r))} ↗</a></h4>
        <div>${r.performers.map(p => `<span class="${has(r,p.name) ? 'matched' : ''}">${esc(p.name)}${role(r,p.name) === 'unknown' ? '' : ' · '+roles[role(r,p.name)]}</span>`).join('　')}</div>
        ${/^https?:\/\//i.test(r.video_url) ? `<a target="_blank" rel="noopener" href="${esc(r.video_url)}">完整节目 ↗</a>` : ''}</article>`).join('');
    dialog.dataset.recordIndex = index;
    dialog.showModal();
    dialog.scrollTop = 0;
  }
  const metric = (label,value,rows) => {
    const html = `<strong>${esc(value)}</strong><span>${esc(label)}</span>`;
    return rows ? link(label,rows,html) : `<div>${html}</div>`;
  };
  const metrics = (...items) => `<div class="ps-metrics">${items.join('')}</div>`;
  const range = rows => rows.length ? [rows[0].date,rows.at(-1).date].join(' — ') : '暂无记录';
  const inBand = (rows,n) => rows.filter(r => band(r,n));
  const withPerson = (rows,n) => rows.filter(r => has(r,n));
  const participants = rows => unique(rows.flatMap(r => r.members.map(p => p.name)));
  const byKind = (rows,k) => rows.filter(r => r.program_type === k);
  const rank = (rows,names,test) => names.map(n => [n,rows.filter(r => test(r,n))]).filter(([,rs]) => rs.length);
  const sorted = list => list.sort((a,b) => b[1].length-a[1].length);
  const kindsList = rows => Object.entries(kinds).map(([k,n]) => [n,byKind(rows,k)]);
  function bars(list,unit='episodes',stack=false) {
    if(!list.length) return empty();
    const max = Math.max(1,...list.map(([,rs]) => count(rs,unit)));
    return `<div class="ps-bars">${list.map(([name,rs]) => {
      const n = count(rs,unit);
      const fill = stack && unit === 'episodes' ? kindsList(rs).map(([kind,items],i) =>
        `<i class="kind-${i}" title="${kind} · ${items.length}" style="width:${100*items.length/max}%"></i>`).join('') :
        `<i style="background:${color(name)};width:${100*n/max}%"></i>`;
      return link(name,rs,`<span>${esc(name)}</span><span class="ps-track">${fill}</span><b>${n}</b>`);
    }).join('')}</div>`;
  }
  function overview(rows) {
    const mj = rows.filter(r => five.some(n => has(r,n))), full = mj.filter(r => r.size === 5);
    const peak = sorted([...group(mj,r => r.date.slice(0,7))])[0];
    const other = sorted(rank(mj,others,band));
    const facts = [['首次出演',mj.slice(0,1)],['最近全员出演',full.slice(-1)],['最活跃月份',peak?.[1] || []],['最多同台乐队',other[0]?.[1] || []]];
    return heading('Overview','统计概览') +
      metrics(metric('已播节目',rows.length,rows),metric('Ave Mujica 出演',mj.length,mj),metric('全员出演',full.length,full),metric('出演者',participants(rows).length,rows)) +
      split(block('Ave Mujica · 每期出演人数',bars(five.map((_,i) => [i+1+' 人',mj.filter(r => r.size === i+1)]))),
        block('Ave Mujica · 出演记录',facts.map(([label,items],i) => link(label,items,
          `<span>${label}</span><b>${esc([items[0]?.date,items[0]?.date,peak?.[0],other[0]?.[0]][i] || '—')}${i>1 && items.length ? ' · '+items.length+' 期' : ''}</b>`,'ps-row')).join(''))) +
      split(block('全部节目 · 类型分布',bars(kindsList(rows))),block('Ave Mujica · 同台乐队',bars(other.slice(0,5)))) +
      block('节目系列',bars(sorted([...group(rows,r => r.program)]))) + note('点击数字或横条查看对应期目。出演人数和全员出演按每期实际阵容计算。');
  }
  function memberRoles(rows,unit) {
    const categories = {...roles, exclude:'排除固定主持后'};
    const head = Object.values(categories).map(label => `<th>${label}</th>`).join('');
    const body = five.map(name => {
      const items = withPerson(rows,name);
      const cells = Object.entries(categories).map(([key,label]) => {
        const matches = items.filter(r => key==='exclude' ? role(r,name)!=='fixed' : role(r,name)===key);
        return `<td>${link(name+' · '+label,matches,count(matches,unit))}</td>`;
      }).join('');
      return `<tr><th>${name}</th><td>${link(name,items,count(items,unit))}</td>${cells}</tr>`;
    }).join('');
    return `<div class="ps-table"><table><thead><tr><th>成员</th><th>合计</th>${head}</tr></thead><tbody>${body}</tbody></table></div>`;
  }
  function appearances(rows) {
    const {unit,sort} = state;
    function ranking(names,test) {
      const score = rs => count(sort ? byKind(rs,sort) : rs,unit);
      const list = rank(rows,names,test).sort((a,b) => score(b[1])-score(a[1]) || count(b[1],unit)-count(a[1],unit));
      if(!list.length) return empty();
      return `<div class="ps-table"><table><thead><tr><th>排名</th><th>合计</th>${Object.values(kinds).map((k,i) => `<th><i class="kind-${i}"></i>${k}</th>`).join('')}</tr></thead><tbody>`+
        list.map(([name,rs],i) => `<tr><th>${i+1}　${esc(name)}</th>${[[name,rs],...kindsList(rs)].map(([k,items]) => `<td>${link(k===name ? name : name+' · '+k,items,count(items,unit))}</td>`).join('')}</tr>`).join('')+'</tbody></table></div>';
    }
    const top = (names,test) => bars(rank(rows,names,test).sort((a,b) => count(b[1],unit)-count(a[1],unit)),unit,true);
    return heading('Appearances','出演统计') + `<div class="ps-tools">${choices('unit',units)}${select('sort','明细排序',kinds,'按合计')}</div>` +
      note('同一天、同一系列按所选单位去重。乐队每期只记一次。一人所属多个乐队时分别计入。') +
      (unit==='episodes' ? legendKinds() : '') + split(block('Ave Mujica · 合计',top(five,has)),block('乐队 · 合计',top(bands,band))) +
      (!state.role ? block('Ave Mujica · 出演身份',memberRoles(rows,unit)+note('排除固定主持后仍计入身份未标注的记录。可在上方选择出演身份，重新比较排名。')) : '') +
      block('出演者明细 · '+units[unit],ranking(people,has)) + block('乐队明细 · '+units[unit],ranking(bands,band));
  }
  const legendKinds = () => `<div class="ps-legend">${Object.values(kinds).map((k,i) => `<span><i class="kind-${i}"></i>${k}</span>`).join('')}</div>`;

  // Include silent months between the first and last broadcast.
  function trendChart(rows,lines,period,cumulative=false) {
    if(!rows.length || !lines.length) return empty();
    const divisor = {month:1,quarter:3,year:12}[period];
    const bucket = r => Math.floor((Number(r.date.slice(0,4))*12+Number(r.date.slice(5,7))-1)/divisor);
    const start = bucket(rows[0]), end = bucket(rows.at(-1));
    const ticks = Array.from({length:end-start+1},(_,i) => {
      const month = (i+start)*divisor, y = Math.floor(month/12);
      return period==='year' ? String(y) : y+(period==='month' ? '-'+String(month%12+1).padStart(2,'0') : ' Q'+(month%12/3+1));
    });
    const data = lines.map(([name,items]) => {
      const groups = group(items,bucket);
      let sum = 0;
      const points = ticks.map((t,i) => {
        const list = groups.get(i+start) || [];
        sum += list.length;
        return {n:cumulative ? sum : list.length, rows:cumulative ? items.slice(0,sum) : list};
      });
      return {name,points};
    });
    const step = Math.max(1,Math.ceil(Math.max(...data.flatMap(line => line.points.map(p => p.n)))/4));
    const w = Math.max(ticks.length>6 ? 570 : 330, ticks.length*29);
    const x = i => 40+(ticks.length===1 ? .5 : i/(ticks.length-1))*(w-80);
    const y = n => 214-46*n/step;
    const grid = [0,1,2,3,4].map(i => `<path d="M32 ${y(i*step)}H${w-27}"/><text x="25" y="${y(i*step)+4}" text-anchor="end">${i*step}</text>`).join('');
    const axis = ticks.map((t,i) => i%Math.ceil(ticks.length*74/w) && i!==ticks.length-1 || (i!==ticks.length-1 && x(ticks.length-1)-x(i)<65) ? '' :
      `<text x="${x(i)}" y="240" text-anchor="middle">${t}</text>`).join('');
    const paths = data.map(({name,points}) => {
      const path = points.map(({n},i) => {
        if(!i) return `M${x(0)} ${y(n)}`;
        const mid = (x(i-1)+x(i))/2;
        return `C${mid} ${y(points[i-1].n)} ${mid} ${y(n)} ${x(i)} ${y(n)}`;
      }).join(' ');
      const isolate = state.tab==='trends' ? `data-set="focus" data-value="${esc(name)}"` : '';
      const dots = points.map(({n,rows:items},i) => {
        const title = name+' · '+ticks[i]+(cumulative?' 累计':'');
        const target = n ? `<circle cx="${x(i)}" cy="${y(n)}" r="13" data-record="${records.push({title,rows:items})-1}"><title>${esc(title)} · ${n} 期</title></circle>` : '';
        return `<circle cx="${x(i)}" cy="${y(n)}" r="3"/>${target}`;
      }).join('');
      return `<g style="color:${color(name)}"><path d="${path}" ${isolate}/>${dots}</g>`;
    }).join('');
    const table = `<table><thead><tr><th>期数</th>${ticks.map(t => `<th>${t}</th>`).join('')}</tr></thead><tbody>`+
      data.map(({name,points}) => `<tr><th>${esc(name)}</th>${points.map(({rows,n},i) => `<td>${link(name+' · '+ticks[i]+(cumulative?' 累计':''),rows,n)}</td>`).join('')}</tr>`).join('')+'</tbody></table>';
    return `<div class="ps-table"><svg class="ps-chart" style="min-width:${w}px;max-width:${Math.max(670,w*1.4)}px" viewBox="0 0 ${w} 255" role="img" aria-label="出演期数折线图，详细数字见下方数据表">${grid}${axis}${paths}</svg></div>
      <details><summary>查看分期数据与记录</summary><div class="ps-table">${table}</div></details>`;
  }
  function monthCalendar(rows,yearsInScope) {
    const months = group(rows,r => r.date.slice(0,7));
    if(!months.has(state.month)) state.month = '';
    if(!rows.length) return empty();
    const annual = group(rows,r => r.date.slice(0,4));
    const peak = Math.max(...[...months.values()].map(rs => rs.length));
    const years = yearsInScope.map(year => {
      const cells = Array.from({length:12},(_,i) => {
        const month = i+1, key = year+'-'+String(month).padStart(2,'0');
        const episodes = months.get(key) || [], n = episodes.length;
        const full = episodes.some(r => r.size===five.length);
        const label = `${year} 年 ${month} 月 · ${n} 期${full ? ' · 全员出演' : ''}`;
        const face = window.programMoon(n/peak,full)+`<span>${month} 月</span>`;
        if(!n) return `<span class="ps-month" aria-label="${label}">${face}</span>`;
        const current = state.month===key;
        return `<button class="ps-month${current ? ' current' : ''}${full ? ' concert-day' : ''}" data-set="month" data-value="${key}"
          aria-controls="psMonthList" aria-pressed="${current}" aria-label="${label}" title="${label}">${face}<small>${n} 期</small></button>`;
      }).join('');
      return `<div class="ps-year"><h4 class="calbox">${year} <small>共 ${annual.get(year)?.length || 0} 期</small></h4>
        <div class="calendar ps-months">${cells}</div></div>`;
    }).join('');
    const selected = months.get(state.month);
    const list = selected || rows.slice(-7).reverse();
    const title = selected ? state.month.replace('-','.')+' · '+selected.length+' 期' : '最近出演';
    const action = selected ? '<button class="minor" data-set="month" data-value="">显示近期</button>' :
      link('全部出演',rows,'全部 '+rows.length+' 期','minor');
    const events = list.map(r => `<a class="row" href="./index.html#program=${encodeURIComponent(r.program_id)}">
      <time datetime="${r.date}">${r.date.replaceAll('-','.')}</time><div><strong>${esc(episodeTitle(r))}</strong>
      <small>${esc(r.members.map(p => p.name).join('、'))}</small></div>${window.getSymbol('arrow',16)}</a>`).join('');
    return `<div class="wi-shell ps-lunar"><div class="calwrap lunation">
      <section>${years}<div class="moonkey"><span>${window.programMoon(1,true)}全员出演</span><span>月亮越圆，出演期数越多</span></div></section>
      <section id="psMonthList" aria-live="polite"><div class="head"><h4>${title}</h4>${action}</div><div class="list">${events}</div></section>
    </div></div>`;
  }
  function trends(rows) {
    const individual = state.lines === 'members', list = individual ? five : bands;
    if(!list.includes(state.focus)) state.focus = '';
    const test = individual ? has : band;
    const names = state.focus ? [state.focus] : list;
    const lines = names.map(n => [n,rows.filter(r => test(r,n))]);
    const subset = rows.filter(r => names.some(n => test(r,n)));
    return heading('Trends','出演趋势') +
      `<div class="ps-tools">${choices('lines',{members:'五位成员',bands:'全部乐队'})}${choices('period',periods)}${button('cumulative',state.cumulative ? '' : '1','累计',!!state.cumulative)}</div>
       <div class="ps-legend">${button('focus','','全部显示')+list.map(n => `<span style="--ink:${color(n)}"><i></i>${button('focus',n,n)}</span>`).join('')}</div>` +
      trendChart(rows,lines,state.period,!!state.cumulative) +
      block((state.focus || (individual ? ave : '全部乐队'))+' · 出演月历',monthCalendar(subset,unique(rows.map(r => r.date.slice(0,4)))));
  }
  function constellation(list) {
    const point = i => [220+137*Math.sin(i*Math.PI*.4),185-137*Math.cos(i*Math.PI*.4)];
    const largest = Math.max(1,...list.map(p => p.rows.length));
    const lines = [...list].reverse().map(p => {
      const [x,y] = point(five.indexOf(p.a)), [u,v] = point(five.indexOf(p.b));
      const d = `M${x} ${y}L${u} ${v}`;
      return `<g data-set="pair" data-value="${p.key}" class="${p.key===state.pair ? 'active' : ''}"><title>${p.a} × ${p.b} · ${p.rows.length} 期</title><path d="${d}" stroke-width="${1+6*p.rows.length/largest}" opacity="${p.rows.length ? .75 : .12}"/><path d="${d}" stroke="transparent" stroke-width="17"/></g>`;
    }).join('');
    const nodes = five.map((n,i) => {
      const [x,y] = point(i);
      return `<circle cx="${x}" cy="${y}" r="8" fill="${colors[i]}"/><text x="${x}" y="${y+(i===2 || i===3 ? 33 : -19)}" text-anchor="middle" fill="var(--paper)">${n}</text>`;
    }).join('');
    return `<svg class="ps-pentagon" viewBox="0 0 440 350" aria-hidden="true">${lines}${nodes}</svg>`;
  }
  function matrix(columns,cell) {
    if(!columns.length) return empty();
    const cells = five.map(a => columns.map(b => a===b ? [] : cell(a,b)));
    const max = Math.max(1,...cells.flat().map(rs => rs.length));
    return `<div class="ps-table ps-matrix"><table><thead><tr><th>${ave}</th>${columns.map(n => `<th>${esc(n)}</th>`).join('')}</tr></thead><tbody>`+
      five.map((a,i) => `<tr><th>${a}</th>${columns.map((b,j) => {
        const rs = cells[i][j];
        return `<td>${a===b ? '—' : link(a+' × '+b,rs,rs.length,'ps-cell',`style="--shade:${.42*rs.length/max}"`)}</td>`;
      }).join('')}</tr>`).join('')+'</tbody></table></div>';
  }
  function together(rows) {
    const list = pairs(rows,state.mode);
    const chosen = list.find(p => p.key===state.pair) || list[0];
    state.pair = chosen.key;
    const items = chosen.rows, recent = items.at(-1)?.date;
    const today = new Date(Date.now()+9*3600000).toISOString().slice(0,10);
    const ago = recent ? Math.max(0,(Date.parse(today)-Date.parse(recent))/86400000)+' 天' : '—';
    const buttons = list.map((p,i) => button('pair',p.key,`${String(i+1).padStart(2,'0')}　${p.a} × ${p.b}　${p.rows.length} 期`)).join('');
    const mj = rows.filter(r => five.some(n => has(r,n)));
    const guests = participants(mj).filter(n => !five.includes(n) && (!state.cross || bandsOf(cast.get(n)).includes(state.cross)));
    return heading('Together','共同出演') + choices('mode',modes) +
      note('连线越粗，共同出演越多。团内仅两人允许其他乐队同台，全场仅两人要求整期只有两位出演者。') +
      `<div class="ps-pairs"><div>${constellation(list)}<h3>${chosen.a} × ${chosen.b}</h3>${link('共同出演',items,`${items.length} 期 · 查看记录 ↗`,'ps-action')}${note('首次 / 最近　'+range(items)+'　距今 '+ago)}</div><div class="ps-pair-list">${buttons}</div></div>` +
      block('团内同台矩阵',matrix(five,(a,b) => list.find(p => [p.a,p.b].includes(a) && [p.a,p.b].includes(b)).rows)) +
      block('跨乐队同台',note('以下按全部同台计算，保留顶部统计筛选。')+bars(sorted(rank(mj,others,band))) +
        `<div class="ps-tools">${select('cross','其他乐队',options(others),'所有出演者')}</div>`+
        matrix(guests,(a,b) => withPerson(withPerson(mj,a),b)));
  }


  function historyList(rows) {
    return rows.length ? `<div class="ps-history">${[...rows].reverse().map(r => link(r.program,[r],
      `<time>${esc(r.date)}</time><span>${esc(episodeTitle(r))}</span><small>${esc(r.members.map(p => p.name).join('、'))}</small>`)).join('')}</div>` : empty();
  }
  const yearly = rows => bars([...group(rows,r => r.date.slice(0,4))]);
  state.archive = get('archive',programs);
  extra.series = ['archive'];
  function archive(rows) {
    const list = series(all.filter(r => (!state.kind || state.kind===r.program_type) && (!state.series || r.program===state.series)));
    if(!list.includes(state.archive)) state.archive = list.find(n => rows.some(r => r.program===n)) || list[0] || '';
    const info = all.find(r => r.program===state.archive);
    const head = heading('Series','节目档案');
    if(!info) return head + empty();
    const items = rows.filter(r => r.program===info.program);
    const guests = items.map(r => ({...r,members:r.members.filter(p => role(r,p.name)==='guest')})).filter(r => r.members.length);
    const guestNames = participants(guests);
    const regular = info.regular_hosts;
    const showGuests = info.program_type==='radio' || guests.length || regular.length;
    const groups = group(items,r => five.filter(n => has(r,n)).join(' × ') || '无团内成员');
    const scheduled = all.filter(r => r.program===info.program && (!state.year || r.date.startsWith(state.year)) && ProgramArchive.isUpcoming(r));
    return head + (list.length>1 ? choices('archive',options(list)) : '') +
      block(info.program, note([kinds[info.program_type],regular.length ? '固定主持　'+regular.join('、') : '',range(items)].filter(Boolean).join('　 / 　')) +
        metrics(metric('播出期数',items.length,items),metric('播出日',dates(items).length,items),metric('出演者',participants(items).length,items),metric('已标注嘉宾',guestNames.length,guests)) +
        (scheduled.length ? note('下一期预定 '+scheduled[0].date+'，暂不计入统计。') : '')) +
      (showGuests ? split(block('嘉宾出演',bars(sorted(rank(guests,guestNames,has)))),block('嘉宾所属乐队',bars(sorted(rank(guests,bands,band))))) +
        block('嘉宾记录',historyList(guests)) : '') +
      split(block('历年期数',yearly(items)),block('Ave Mujica · 出演阵容',bars(sorted([...groups])))) +
      split(block('出演者',bars(sorted(rank(items,people,has)))),block('乐队',bars(sorted(rank(items,bands,band))))) +
      block('播出记录',historyList(items));
  }
  function profile(rows) {
    const name = five[state.member], stage = window.programStages[state.member];
    const {appearances:items,days,gap,best,bestSeries} = personalFacts(rows,name);
    const partners = participants(items).filter(n => n!==name);
    const tv = items.filter(r => r.program==='バンドリ！TV LIVE');
    return heading('Profile','个人档案') + choices('member',members) +
      `<div class="ps-profile" style="--ink:${color(name)}"><h3>${name} <em>${esc(stage)}</em></h3>${note('首次 / 最近　'+range(items))}</div>` +
      metrics(metric('出演期数',items.length,items),metric('出演日',days.length,items),metric('TV LIVE',tv.length,tv),metric('节目系列',series(items).length,items)) +
      split(block('出演记录',[
        ['同系列连续出演',best ? best+' 期' : '—'],['最长出演间隔',gap===null ? '—' : gap+' 天'],['合作出演者',partners.length+' 人']
      ].map(([label,value]) => `<div class="ps-row"><span>${label}</span><b>${value}</b></div>`).join('')+(bestSeries ? note('连续出演按筛选范围内的收录期目计算 · '+bestSeries) : '')),
        block('节目类型',bars(kindsList(items)))) +
      split(block('最常同台 · 前五位',bars(sorted(rank(items,partners,has)).slice(0,5))),block('同台乐队',bars(sorted(rank(items,others,band))))) +
      block('历年出演趋势',trendChart(items,[[name,items]],'year')) +
      block('出演记录 · '+items.length+' 期',historyList(items));
  }
  const renderers = {overview,appearances,trends,together,series:archive,profile};
  function render() {
    const active = document.activeElement?.dataset;
    records.length = 0;
    const aired = pool(), rows = scope(aired,state);
    airedCount = aired.length;
    $('statsTabs').innerHTML = choices('tab',tabs);
    $('statsFilters').innerHTML = select('year','年份',options(years),'全部年份') + select('kind','节目类型',kinds,'全部类型') +
      select('series','节目系列',options(programs),'全部系列') + select('role','出演身份',roles,'全部身份') + '<button data-reset>重置筛选</button>';
    $('statsScopeNote').innerHTML = link('统计范围',rows,`${rows.length} / ${aired.length} 期`) +
      `<span>仅计已播节目 · ${state.role ? '仅统计符合身份的出演者' : '按播出地时间计算'}</span><details><summary>统计说明</summary>
       <p>每期按节目编号去重。身份以已核实的记录为准，未标注的出演者不推定为嘉宾或主持。排除固定主持时，同期其他出演者仍计入。共同出演要求双方均符合筛选条件。点击数字或横条可查原始记录。</p></details>`;
    $('programStatsBody').innerHTML = renderers[state.tab](rows);
    const url = new URL(location.href);
    url.searchParams.delete('calendar'); // Old links selected just one calendar year.
    for(const key of [...globalKeys,...Object.values(extra).flat()]) {
      if((globalKeys.includes(key) || extra[state.tab]?.includes(key)) && state[key]) url.searchParams.set(key,state[key]);
      else url.searchParams.delete(key);
    }
    history.replaceState(history.state,'',url);
    if(active?.field || active?.set) {
      const control = [...root.querySelectorAll('[data-field],[data-set]')].find(el => active.field ? el.dataset.field===active.field :
        el.dataset.set===active.set && (active.set==='cumulative' || el.dataset.value===active.value) && el.matches('button'));
      control?.focus({preventScroll:true});
    }
  }
  root.addEventListener('change',e => {
    const key = e.target.dataset.field;
    if(!key) return;
    state[key] = e.target.value;
    if(key==='kind' && state.kind && !all.some(r => r.program===state.series && r.program_type===state.kind)) state.series='';
    if(key==='series' && state.series && !all.some(r => r.program===state.series && r.program_type===state.kind)) state.kind='';
    render();
  });
  root.addEventListener('click',e => {
    const el = e.target.closest('[data-set],[data-record],[data-close],[data-reset]');
    if(!el) {
      if(state.tab==='trends' && state.focus && e.target.closest('.ps-chart')) { state.focus=''; render(); }
      return;
    }
    const {set,value,record} = el.dataset;
    if(el.hasAttribute('data-close')) return dialog.close();
    if(record!==undefined) return showRecords(record);
    const previousMonth = state.month;
    if(set) state[set] = set==='month' && value===previousMonth ? '' : value;
    if(set==='lines') state.focus='';
    if(el.hasAttribute('data-reset')) Object.assign(state,{year:'',kind:'',series:'',role:'',mode:'all',pair:'',focus:'',month:'',cross:'',sort:'',archive:''});
    render();
    if(set==='month') {
      const cell = root.querySelector(`.ps-month[data-value="${previousMonth}"]`);
      if(!value) cell?.focus({preventScroll:true});
      if(matchMedia('(max-width:820px)').matches) {
        if(state.month) $('psMonthList').scrollIntoView({block:'nearest'});
        else cell?.scrollIntoView({block:'center'});
      }
    }
  });
  $('statsShare').addEventListener('click',async e => {
    const el = e.currentTarget;
    try {
      await navigator.clipboard.writeText(location.href);
      el.textContent='已复制';
      setTimeout(() => el.textContent='复制统计链接',1800);
    } catch { window.prompt('复制统计链接',location.href); }
  });
  let airedCount;
  function refreshBroadcasts() {
    if(!document.hidden && !dialog.open && airedCount!==pool().length) render();
  }
  document.addEventListener('visibilitychange',refreshBroadcasts);
  // The episode may be opened from a long, scrolled list in the statistics dialog.
  dialog.addEventListener('click', e => {
    const link = e.target.closest('a[href*="#program="]');
    if (!link || e.button || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
    const statsList = {index:dialog.dataset.recordIndex, title:$('recordTitle').textContent,
      top:dialog.scrollTop, href:link.getAttribute('href')};
    history.replaceState({...history.state,statsList},'');
  });
  dialog.addEventListener('close', () => {
    if (history.state?.statsList) history.replaceState({...history.state,statsList:null},'');
    refreshBroadcasts();
  });
  window.setInterval(refreshBroadcasts,30000);
  render();
  const saved = history.state?.statsList;
  const record = records[saved?.index];
  if (record && saved.title === record.title+' · '+record.rows.length+' 期' &&
      record.rows.some(r => saved.href === './index.html#program='+encodeURIComponent(r.program_id))) {
    showRecords(saved.index);
    const link = [...dialog.querySelectorAll('a')].find(a => a.getAttribute('href') === saved.href);
    link?.focus({preventScroll:true});
    dialog.scrollTop = saved.top;
  }
})();
