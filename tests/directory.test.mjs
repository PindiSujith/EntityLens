import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseRegistry} from '../src/registry.mjs';
import {createSearch, guide} from '../src/search.mjs';
import {facets, directoryRecord, describeName, pageGroups, sortRecords, optionsFor, filterRecords} from '../src/directory.mjs';

const rows = parseRegistry(readFileSync(new URL('../data/companies.csv', import.meta.url),'utf8')).map(directoryRecord);
const search = createSearch(rows);
const ids = list => list.map(c=>c.number);

test('all available initials use current names and partition the registry by CIN', () => {
  const options = optionsFor(rows, {}, 'letter');
  const numbers = [];
  for (const letter of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') {
    const found = filterRecords(rows,{letter});
    assert.equal(found.length, options.get(letter) || 0);
    assert.equal(found.length===0, letter==='X');
    assert.ok(found.every(c=>c.name.startsWith(letter)));
    numbers.push(...ids(found));
  }
  assert.deepEqual(numbers.sort(),ids(rows).sort());
});

test('category inference uses whole current-name words and copes with unknown or multiple terms', () => {
  assert.deepEqual(describeName('Demo (SOFTWARE) + Healthcare Ltd.').category,['Healthcare','Software']);
  assert.deepEqual(describeName('Demo softwarehouse private limited').category,['Uncategorised']);
  const matches = search('Udayan Healthcare Limited');
  assert.equal(filterRecords(matches,{category:'Healthcare'}).length,2);
  assert.equal(filterRecords(matches,{category:'Packaging'})[0].reason,'Former name');
  assert.deepEqual(guide(matches,{letter:'Y'}).recovery,[{remove:'letter',count:3}]);
  for (const c of rows) assert.deepEqual(c.category,[c.name.split(' ')[1]]);
});

test('alternative counts ignore just their own filter, including on conflicts', () => {
  for (const filters of [{},{state:'Delhi',status:'Active'},{year:'1994',state:'Telangana',letter:'M',category:'Logistics'}]) {
    for (const key of facets) {
      const expected = rows.filter(c=>Object.keys(filters).every(k=>k===key || (k==='category'?c.name.split(' ')[1]:c[k])===filters[k]));
      const counts = optionsFor(rows,filters,key);
      assert.equal(counts.get(''),expected.length);
      for (const value of new Set(rows.flatMap(c=>c[key]))) {
        const count = expected.filter(c=>(key==='category'?c.name.split(' ')[1]:c[key])===value).length;
        assert.equal(counts.get(value) || 0,count);
      }
    }
  }
});

test('all sort modes retain identities and sort over the complete set before paging', () => {
  const hits = search('manthna logistics');
  assert.deepEqual(ids(sortRecords(hits,'best')),ids(hits));
  for (const [mode,key,sign] of [['az','name',1],['za','name',-1],['oldest','date',1],['newest','date',-1],['high','capital',-1],['low','capital',1]]) {
    const sorted = sortRecords(rows,mode);
    assert.deepEqual(ids(sorted).sort(),ids(rows).sort());
    const get = c => key==='name'?c.name.toLowerCase().replace(/[^a-z]/g,''):c[key];
    sorted.slice(1).forEach((b,i)=>{
      const a = sorted[i];
      if (get(a)===get(b)) assert.ok(a.number<b.number);
      else assert.ok(sign>0 ? get(a)<get(b) : get(a)>get(b));
    });
  }
  assert.deepEqual(ids(sortRecords([{name:' A-B',number:'2'},{name:'ab',number:'1'}],'az')),['1','2']);
});

test('disjoint page groups preserve every CIN, strongest result and correct legal suffix handling', () => {
  assert.equal(describeName('Kaveriya India (Pvt) Ltd').group,'Kaveriya');
  for (const records of [sortRecords(rows,'az'),search('Indrayani'),search('Udayan Healthcare Limited')]) {
    for (let i=0;i<records.length;i+=12) {
      const page=records.slice(i,i+12);
      const groups=[...pageGroups(page).values()];
      assert.equal(groups[0][0].number,page[0].number);
      assert.deepEqual(ids(groups.flat()).sort(),ids(page).sort());
      assert.ok(groups.every(group=>group.every(c=>c.group===group[0].group)));
    }
  }
});

test('short-term corrections require a distinctive exact term on the same name', () => {
  assert.deepEqual(search('ago'),[]);
  assert.deepEqual(search('ago private limited'),[]);
  assert.deepEqual(search('pkg india'),[]);
  for (const c of rows.filter(c=>c.category.includes('Agro')||c.category.includes('Packaging'))) {
    const query = c.name.replace('Agro','Ago').replace('Packaging','Pkg');
    const match = search(query).find(r=>r.number===c.number);
    assert.ok(match?.approximate,query);
    assert.equal(match.evidence.wordMatches[0].method,c.category.includes('Agro')?'spelling':'abbreviation');
  }
});

test('invalid required data, dates and capital fail closed',()=>{
  const heading='company_number,name,old_name,state,incorporated,status,paid_up_capital_inr\n';
  for(const line of ['id,,,,2020-03-10,Active,42','id,test,,Delhi,2023-02-29,Active,42','id,test,,Delhi,2023-01-01,Active,-4']) {
    assert.throws(()=>parseRegistry(heading+line),/CSV line 2/);
  }
});
