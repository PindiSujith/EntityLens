import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseRegistry } from '../src/registry.mjs';
import { createSearch } from '../src/search.mjs';
import { distance, suggestOption } from '../src/similarity.mjs';

const registry = parseRegistry(readFileSync(new URL('../data/companies.csv', import.meta.url), 'utf8'));
const search = createSearch(registry);

test('exact full name preserves five identities while a shorter query finds all seven', () => {
  assert.equal(search('Manthan Logistics Pvt Ltd').length, 5);
  const ids = search('manthan logistics').map(c => c.number);
  assert.equal(new Set(ids).size, 7);
  for (const q of ['manthan log', 'logistics manthan', 'manthna logistics', 'Manthan logistcs']) {
    assert.deepEqual(search(q).map(c => c.number), ids);
  }
});

test('misspelled old name retains the current identity and its match reason', () => {
  const match = search('Harbourly Electrcials Pvt Ltd').find(c => c.number === 'U16488TG1997PTC100685');
  assert.equal(match.name, 'Manthan Logistics Private Limited');
  assert.equal(match.reason, 'Former name');
});

test('unrelated input, repeated words and mixed aliases do not manufacture a match', () => {
  for (const q of ['zzzzzzzz', 'manthan manthan', 'manthan unknown', '!', 'a'.repeat(257)]) {
    assert.deepEqual(search(q), []);
  }
  assert.ok(!search('manthan electricals').some(c => c.number === 'U16488TG1997PTC100685'));
});

test('a swapped pair costs one edit, and tied state suggestions are withheld', () => {
  assert.equal(distance('manthna', 'manthan', 1), 1);
  assert.equal(suggestOption('delli', ['Delhi', 'Della']), undefined);
});

test('all 600 one-digit substitutions return the original number as a suggestion', () => {
  for (const { number } of registry) {
    const changed = number.slice(0, -1) + (Number(number.at(-1)) + 1) % 10;
    assert.ok(search(changed).some(c => c.number === number && c.reason === 'Possible company number'));
  }
});

test('a missing character and a transposition in a company number stay tentative', () => {
  for (const q of ['U16488TG1997PTC10068', 'U16488GT1997PTC100685']) {
    assert.equal(search(q)[0].reason, 'Possible company number');
  }
  assert.equal(search('u16488tg1997ptc100685')[0].reason, 'Company number');
  assert.deepEqual(search('U16488TG1997PTC100699'), []);
});
