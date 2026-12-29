// All chart totals and drill-downs use the same episode IDs and credited cast.
(() => {
  'use strict';
  if (window.bookKey !== 'programStats') return;
  const five = window.interviewSubjects;
  const all = [...new Map(programsData.map(row => [row.program_id, row])).values()]
    .sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time));
  const unique = values => [...new Set(values)];
  const cast = new Map(all.flatMap(row => row.performers.map(person => [person.name, person])));
  const bandsOf = p => p.bands.length ? p.bands : ['其他'];
  const people = [...cast.values()].sort((a,b) => Number(!a.bands.length) - Number(!b.bands.length) ||
    (a.order ?? Infinity) - (b.order ?? Infinity)).map(p => p.name);
  const bands = unique(people.flatMap(n => bandsOf(cast.get(n))));
  const role = (r, name) => r.roles?.[name] || 'unknown';
  const has = (r, name) => r.members.some(p => p.name === name);
  const band = (r, name) => r.members.some(p => bandsOf(p).includes(name));
  const dates = rows => unique(rows.map(r => r.date).filter(Boolean));
  const series = rows => unique(rows.map(r => r.program));
  const count = (rows, unit) => unit === 'days' ? dates(rows).length : unit === 'series' ? series(rows).length : rows.length;
  const pool = (now = Date.now()) => all.filter(r => r.date && !ProgramArchive.isUpcoming(r, now));
  const group = (rows, key) => {
    const groups = new Map();
    for (const row of rows) {
      const value = key(row);
      if (!groups.has(value)) groups.set(value, []);
      groups.get(value).push(row);
    }
    return groups;
  };
  function scope(rows, filter) {
    return rows.filter(r => (!filter.year || r.date.startsWith(filter.year)) &&
      (!filter.kind || r.program_type === filter.kind) && (!filter.series || filter.series === r.program))
      .map(r => {
        const members = r.performers.filter(p => {
          const value = role(r, p.name);
          return !filter.role || (filter.role === 'exclude' ? value !== 'fixed' : value === filter.role);
        });
        const size = r.performers.filter(p => five.includes(p.name)).length;
        return {...r, members, size};
      }).filter(r => !filter.role || r.members.length);
  }
  function pairs(rows, mode) {
    return five.flatMap((a, i) => five.slice(i + 1).map(b => ({
      a, b, key: i + '-' + five.indexOf(b),
      rows: rows.filter(r => has(r, a) && has(r, b) &&
        (mode === 'noFull' ? r.size < 5 : mode === 'only' ? r.size === 2 :
          mode === 'duet' ? r.performers.length === 2 : true))
    }))).sort((a, b) => b.rows.length - a.rows.length);
  }
  function personalFacts(rows, name) {
    const appearances = rows.filter(r => has(r, name));
    const days = dates(appearances);
    const gaps = days.slice(1).map((day, i) => (Date.parse(day) - Date.parse(days[i])) / 86400000);
    // Consecutive within a series. A gap in published episode numbers breaks the run.
    let best = 0, bestSeries = '';
    for (const [program, episodes] of group(rows, r => r.program)) {
      let run = 0, previous;
      for (const row of episodes) {
        const number = Number(row.episode.match(/\d+/)?.[0]);
        if (Number.isFinite(number) && Number.isFinite(previous) && number !== previous + 1) run = 0;
        run = has(row, name) ? run + 1 : 0;
        if (run > best) { best = run; bestSeries = program; }
        previous = number;
      }
    }
    return {appearances, days, gap: gaps.length ? Math.max(...gaps) : null, best, bestSeries};
  }
  window.ProgramAnalysis = {all, pool, scope, pairs, personalFacts, group, role, five, unique, cast, people, bands, bandsOf, has, band, dates, series, count};
})();
