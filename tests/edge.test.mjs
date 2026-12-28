import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseRegistry } from '../src/registry.mjs';
import { createSearch, separateClues, guide } from '../src/search.mjs';

const rows = parseRegistry(readFileSync(new URL('../data/companies.csv', import.meta.url), 'utf8'));
const search = createSearch(rows);
const ids = q => search(q).map(r => r.number).sort();

test('each registered and former name survives one missing word boundary', () => {
  const misses = [];
  for (const c of rows) for (const name of [c.name, c.oldName].filter(Boolean)) {
    const query = name.replace(' ', '');
    if (!ids(query).includes(c.number)) misses.push(query);
  }
  assert.equal(misses.length, 0, misses.length + ' misses including ' + misses.slice(0, 2));
});
test('adjacent words can be joined or split without mixing two identities', () => {
  assert.deepEqual(ids('manthanlogistics'), ids('Manthan Logistics'));
  assert.deepEqual(ids('Udayan Health Care'), ids('udayan healthcare'));
  assert.ok(!ids('ManthanElectricals').includes('U16488TG1997PTC100685'));
  assert.equal(search('ManthanLogistics')[0].evidence.spacing, true);
});
test('a digit in a word does not force the query into CIN search', () => {
  assert.deepEqual(ids('Manthan Log1stics'), ids('Manthan Logistics'));
  for (const id of ids('Udayan Healthcare Limited')) assert.ok(ids('Udayan Healthcar3 Limited').includes(id));
  assert.deepEqual(search('Manthan L0gistics Ptv Ldt').slice(0, 5).map(c => c.number).sort(), ids('Manthan Logistics Private Limited'));
});
test('numbers require sufficient evidence and never get reported as a verified identity', () => {
  assert.deepEqual(ids('100685'), ['U16488TG1997PTC100685']);
  assert.equal(search('100685')[0].reason,'Partial company number');
  assert.deepEqual(ids('U16488TG'), ['U16488TG1997PTC100685']);
  assert.deepEqual(ids('100'), []);
  assert.deepEqual(ids('U16488TG1997PTC100699'), []);
  assert.equal(search('U16488 TG 1997 PTC 100685')[0].reason,'Company number');
});
test('blank, punctuation, unrelated and excessively long terms stay bounded', () => {
  for (const q of ['    ','#@#','zxq111','ZZZZZZQQQQ','x'.repeat(257),'manthan '.repeat(31)]) assert.deepEqual(ids(q),[]);
});

test('recognized inline clues become removable filters, including multi-word states', () => {
  assert.deepEqual(separateClues('Manthan Logistics Telangana 1997',rows), {text:'Manthan Logistics', filters:{state:'Telangana', year:'1997'}});
  assert.deepEqual(separateClues('Udayan Healthcare, Uttar Pradesh Active',rows), {text:'Udayan Healthcare', filters:{state:'Uttar Pradesh',status:'Active'}});
  for (const number of rows.map(c=>c.number)) assert.deepEqual(separateClues(number,rows), {text:number,filters:{}});
  const parts=separateClues('manthna logistics telangana Active',rows);
  assert.equal(guide(search(parts.text),parts.filters).matches.length,2);
});
test('all spaced full CINs keep their year as part of the identifier, not an inline filter', () => {
  for (const c of rows) {
    const spaced = c.number.replace(/^(\w{6})(\w{2})(\d{4})(\w{3})(\d{6})$/, '$1 $2 $3 $4 $5');
    const parts = separateClues(spaced,rows);
    assert.deepEqual(parts.filters,{});
    assert.equal(search(parts.text)[0]?.number,c.number);
    assert.equal(search(parts.text)[0]?.reason,'Company number');
  }
  const partial=separateClues('U28346 DL 1997',rows);
  assert.deepEqual(partial.filters,{});
  assert.ok(search(partial.text).some(c=>c.number==='U28346DL1997PTC181789'));
});
test('spelling recovery keeps alternative names and old-name evidence', () => {
  assert.equal(ids('Harbourly Electrcials Pvt Ltd').length,4);
  assert.equal(search('HarbourlyElectricals Pvt Ltd').find(x => x.number==='U16488TG1997PTC100685').reason,'Former name');
});
