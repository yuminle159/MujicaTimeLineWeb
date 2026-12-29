// Run with node --test tests/program_analysis.test.js
const test = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {resolve} = require('node:path');
const {runInNewContext} = require('node:vm');

const names = ['A','B','C','D','E'];
const episode = (num, people, date, program = 'Show') => ({
  program_id:String(num), program, date, time:'20:00', timezone:'+09:00',
  episode:'#'+num, program_type:'radio', roles:{A:'fixed', B:'guest'},
  performers:people.split('').map(name => ({name,bands:[name==='X' ? 'Other' : 'Ave Mujica']}))
});
const first = episode(1,'AB','2026-12-01');
const context = {window:{bookKey:'programStats',interviewSubjects:names}, programsData:[
  first, first, episode(2,'ABX','2026-12-02'), episode(3,'ABCDE','2026-12-03'),
  episode(4,'B','2026-12-04'), episode(6,'ABC','2026-12-10'),
  episode(7,'AB','2026-12-10','Second'), episode(8,'AB','2027-01-08')
]};
for(const file of ['programs/page.js','js/program-analysis.js']) {
  runInNewContext(readFileSync(resolve(__dirname,'..',file),'utf8'),context);
  context.ProgramArchive = context.window.ProgramArchive;
}
const model = context.window.ProgramAnalysis;
const aired = model.pool(Date.parse('2027-01-08T10:59:59Z'));
const rows = model.scope(aired,{});

test('deduplicate by id and use broadcast timezone',() => {
  assert.equal(aired.length,6);
  assert.equal(model.pool(Date.parse('2027-01-08T11:00:00Z')).length,7);
  assert.equal(model.count(rows,'days'),5);
  assert.equal(model.count(rows,'series'),2);
});

test('excluding a regular host retains guests and unknown roles',() => {
  const excluded = model.scope(aired,{role:'exclude'});
  assert.equal(excluded.length,6);
  assert.ok(excluded.every(r => !model.has(r,'A') && model.has(r,'B')));
  assert.equal(model.scope(aired,{role:'guest',series:'Show'}).length,5);
  assert.equal(model.scope(aired,{role:'unknown'}).length,3);
  assert.equal(model.scope(aired,{role:'fixed',year:'2026',kind:'radio'}).length,5);
  assert.equal(model.scope(aired,{kind:'special'}).length,0);
});

test('distinguish a pair within the band from an exclusive duet',() => {
  for(const [mode,total] of Object.entries({all:5,noFull:4,only:3,duet:2})) {
    const pairs = model.pairs(rows,mode);
    assert.equal(pairs.length,10);
    assert.equal(pairs.find(p => p.key==='0-1').rows.length,total);
  }
});

test('streaks break on an absence or missing episode number',() => {
  assert.equal(model.personalFacts(rows,'A').best,3);
  assert.equal(model.personalFacts(rows,'B').best,4);
  assert.equal(model.personalFacts(rows,'A').gap,7);
  assert.equal(model.personalFacts(rows,'X').gap,null);
});
