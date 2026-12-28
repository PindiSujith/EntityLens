import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {strict as assert} from 'node:assert';

// Use the identical probes against a previous source tree if its path is supplied.
const base = process.argv[2] ? pathToFileURL(resolve(process.argv[2]) + '/') : new URL('../', import.meta.url);
const {parseRegistry} = await import(new URL('src/registry.mjs', base));
const {createSearch, guide} = await import(new URL('src/search.mjs', base));
const rows = parseRegistry(readFileSync(new URL('data/companies.csv', base),'utf8'));
assert.equal(rows.length,600);
const search = createSearch(rows);
const names = Map.groupBy(rows, c => c.name);
const twins = [...Map.groupBy(rows, c => [c.name,c.state,c.status].join('|')).values()].filter(group=>group.length>1);
const previous = rows.filter(c=>c.oldName);
const normal = name => name.toLowerCase().replace(/\bpvt\b/g,'private').replace(/\bltd\b/g,'limited').replace(/[^\w]+/g,' ').trim();
const current = new Set(rows.map(c=>normal(c.name)));
const repeats = [...names.values()].filter(group=>group.length>1);
const collisions = previous.filter(c=>current.has(normal(c.oldName)));
console.log('Records', rows.length, '| Unique raw names',names.size, '| Repeated names', repeats.length, '| Records sharing names',repeats.flat().length);
console.log('Same name/state/status sets',twins.length,'| Former names',previous.length,'| Former aliases matching a current name',collisions.length);
for (const [label,key] of Object.entries({initial:c=>c.name[0],term:c=>c.name.split(' ')[1],suffix:c=>c.name.split(' ').slice(2).join(' '),state:c=>c.state,status:c=>c.status})) {
  const counts = [...Map.groupBy(rows,key)].sort(([a],[b])=>a.localeCompare(b));
  console.log(label, counts.map(([k,v])=>k+' '+v.length).join(', '));
}
const report = {};
const failures = [];
function record(label, expected, query, results = search(query)) {
  const stats = report[label] ??= {cases:0, first:0, top3:0, top5:0, found:0, zero:0, multiple:0, wrongOnly:0};
  const rank = results.findIndex(c=>c.number===expected?.number);
  assert.equal(new Set(results.map(c=>c.number)).size, results.length);
  stats.cases++;
  if (!results.length) stats.zero++;
  if (results.length>1) stats.multiple++;
  if (rank<0 && results.length) stats.wrongOnly++;
  if (rank>=0) {
    stats.found++;
    if (!rank) stats.first++;
    if (rank<3) stats.top3++;
    if (rank<5) stats.top5++;
  }
  if (expected ? rank<0 : results.length) failures.push({label,query,expected:expected?.number,returned:results.length});
}
for (const c of rows) {
  record('CIN',c,c.number);
  record('registered',c,c.name);
  if (c.oldName) record('former',c,c.oldName);
  record('state+status',c,c.name,guide(search(c.name),{state:c.state,status:c.status}).matches);
}
for (const c of twins.flat()) {
  const result = guide(search(c.name),{state:c.state,status:c.status,year:c.year});
  record('twin+year',c,c.name,result.matches);
}
// A deterministic sample from across the file. Change a business word, not the first word.
for (const [i,c] of rows.entries()) {
  if (i%10 !== 7) continue;
  const [first,word,...rest] = c.name.split(' ');
  const mutate = (label,term) => record(label,c,[first,term,...rest].join(' '));
  mutate('delete',word.slice(0,2)+word.slice(3));
  mutate('insert',word.slice(0,2)+'x'+word.slice(2));
  mutate('replace',word.slice(0,2)+(word[2]==='x'?'y':'x')+word.slice(3));
  mutate('swap',word[0]+word[2]+word[1]+word.slice(3));
  record('joined',c,c.name.replace(' ',''));
  record('extra space',c,c.name.replace(' ','    '));
  record('suffix',c,c.name.replace('Private','Pvt.').replace('Limited','Ltd.'));
  record('case',c,c.name.toUpperCase().replace(/[AEIOU]/g,s=>s.toLowerCase()));
  record('punctuation',c,c.name.replaceAll(' ','-'));
  record('reordered',c,[word,first,...rest].join(' '));
  record('partial',c,first+' '+word.slice(0,3));
  const wrong = c.number.slice(0,17)+'X'+c.number.slice(18);
  const hits = search(wrong);
  assert.ok(hits.every(r=>r.reason==='Possible company number'));
  record('CIN one edit',c,wrong,hits);
  record('CIN two edits',null,wrong.slice(0,19)+'XX');
}
for (const q of ['violet compass','northern orchard','eclipse rocket','mango aviators','alpine services',
  'oceanbridge','wonder mountain','riverstone media','!!!','01234','<b>nothing</b>','z'.repeat(257)]) record('unrelated',null,q);
console.table(report);
console.log('Misses or unexpected hits',failures.length,JSON.stringify(failures.slice(0,5)));
if (failures.length) process.exitCode = 1;
