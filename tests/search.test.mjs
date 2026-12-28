import { readFileSync } from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { parseRegistry } from '../src/registry.mjs';
import { exactMatches, guide } from '../src/search.mjs';

const csv = readFileSync(new URL('../data/companies.csv', import.meta.url), 'utf8');
const registry = parseRegistry(csv);
const manthan = exactMatches(registry, 'Manthan Logistics Pvt. Ltd.');

test('600 companies have distinct numbers and are all reachable by number', () => {
  assert.equal(registry.length, 600);
  for (const company of registry) {
    const hits = exactMatches(registry, company.number.toLowerCase());
    assert.deepEqual(hits.map(c => c.number), [company.number]);
  }
});

test('duplicate company numbers stop the import', () => {
  assert.throws(() => parseRegistry(csv.trimEnd() + '\n' + csv.split(/\r?\n/)[1]), /Duplicate/);
});

test('every recorded current and former name retrieves its own company', () => {
  assert.equal(registry.filter(c => c.oldName).length, 90);
  for (const c of registry) {
    for (const name of [c.name, c.oldName].filter(Boolean)) {
      assert.ok(exactMatches(registry, name).some(hit => hit.number === c.number), c.number);
    }
  }
});

test('the same query can match current names and a former name', () => {
  const hits = exactMatches(registry, 'Udayan Healthcare Limited');
  assert.deepEqual(hits.map(c => c.reason), ['Current name', 'Current name', 'Former name']);
  assert.equal(hits[2].name, 'Vasundhra Packaging Limited');
});

test('five Manthan records narrow to two in Telangana and one in 1997', () => {
  assert.equal(manthan.length, 5);
  assert.equal(guide(manthan).options.Telangana, 2);
  const pair = guide(manthan, { state: 'Telangana' });
  assert.equal(pair.field, 'year');
  assert.deepEqual(pair.options, { 1997: 1, 2000: 1 });
  const result = guide(manthan, { state: 'Telangana', year: 1997 });
  assert.equal(result.kind, 'single');
  assert.equal(result.matches[0].number, 'U16488TG1997PTC100685');
});

test('Telangana + 1994 keeps the filters and reports both ways to recover', () => {
  const filters = Object.freeze({ state: 'Telangana', year: 1994 });
  assert.deepEqual(guide(manthan, filters), {
    kind: 'conflict', matches: [], total: 5,
    recovery: [{ remove: 'state', count: 1 }, { remove: 'year', count: 2 }]
  });
  assert.equal(guide(manthan, { year: 1994 }).matches[0].state, 'Karnataka');
});

test('all eight identical name, state and status pairs can be separated by year', () => {
  const groups = Object.groupBy(registry, c => JSON.stringify([c.name, c.state, c.status]));
  const ties = Object.values(groups).filter(group => group.length > 1);
  assert.equal(ties.length, 8);
  for (const group of ties) {
    assert.equal(group.length, 2);
    const { name, state, status } = group[0];
    const result = guide(exactMatches(registry, name), { state, status });
    assert.equal(result.field, 'year');
    assert.notEqual(group[0].year, group[1].year);
  }
});

test('no name match is different from a filter conflict', () => {
  for (const query of ['', '   ', '!!!', 'Unlisted Example']) {
    assert.equal(guide(exactMatches(registry, query)).kind, 'no-match');
  }
});

test('all state/status combinations return exactly the records with those attributes', () => {
  const states = [...new Set(registry.map(c => c.state))];
  const statuses = [...new Set(registry.map(c => c.status))];
  for (const state of states) for (const status of statuses) {
    const expected = registry.filter(c => c.state === state && c.status === status);
    const actual = guide(registry, { state, status });
    assert.deepEqual(actual.matches.map(c => c.number), expected.map(c => c.number));
  }
});

test('all 600 company records survive their own combined state/status/year filters', () => {
  for (const c of registry) {
    const result = guide(exactMatches(registry, c.name), { state: c.state, status: c.status, year: c.year });
    assert.ok(result.matches.some(hit => hit.number === c.number), c.number);
    assert.ok(result.matches.every(hit => hit.state === c.state && hit.status === c.status && hit.year === c.year));
  }
});
