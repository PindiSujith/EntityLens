import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseRegistry } from '../src/registry.mjs';
import { createSearch } from '../src/search.mjs';
import { compareIdentity, identityCard } from '../src/identity.mjs';
import { evaluateRegistry } from '../src/quality.mjs';

const registry = parseRegistry(readFileSync(new URL('../data/companies.csv', import.meta.url), 'utf8'));
const search = createSearch(registry);

test('former-name typo evidence describes the actual matched stored words', () => {
  const c = search('Harbourly Electrcials Pvt Ltd').find(c => c.number === 'U16488TG1997PTC100685');
  assert.equal(c.reason, 'Former name');
  assert.equal(c.evidence.matchedName, c.oldName);
  assert.deepEqual(c.evidence.wordMatches, [{ entered: 'electrcials', matched: 'electricals', method: 'spelling', edits: 1 }]);
  assert.equal(c.evidence.expandedAbbreviation, true);
});

test('exact and prefix evidence remain separate from approximate matches', () => {
  const exact = search('Manthan Logistics Pvt Ltd')[0];
  assert.equal(exact.evidence.kind, 'exact');
  assert.equal(exact.evidence.expandedAbbreviation, true);
  const prefix = search('manthan log')[0];
  assert.deepEqual(prefix.evidence.wordMatches, [{ entered: 'log', matched: 'logistics', method: 'prefix', edits: null }]);
  assert.equal(prefix.approximate, false);
  assert.equal(search('U16488TG1997PTC100685')[0].evidence.edits, 0);
  assert.equal(search('U16488TG1997PTC100686')[0].evidence.edits, 1);
});

test('near-twin comparison explains shared name/state/status and different date', () => {
  const a = registry.find(c => c.number === 'U16488TG1997PTC100685');
  const b = registry.find(c => c.number === 'U98736TG2000PTC157129');
  const comparison = compareIdentity(a, b);
  assert.equal(comparison.sameName, true);
  assert.equal(comparison.sameNumber, false);
  for (const label of ['registered name', 'state', 'registration status']) assert.ok(comparison.shared.includes(label));
  assert.ok(comparison.distinguishing.includes('incorporation date'));
});

test('all exported identity cards include source, identifier, attributes and fictional-data disclaimer', () => {
  for (const c of registry) {
    const card = identityCard(c);
    for (const value of [c.name, c.number, c.oldName || 'Not listed in dataset', c.state, c.status, c.date, String(c.capital)]) assert.ok(card.includes(value));
    assert.match(card, /FICTIONAL DEMO DATA/);
    assert.match(card, /Not an official MCA record/);
  }
});

test('published quality report matches the freshly computed evaluation', () => {
  const report = JSON.parse(readFileSync(new URL('../data/evaluation.json', import.meta.url), 'utf8'));
  assert.deepEqual(report, evaluateRegistry(registry));
  assert.equal(report.exactCIN, registry.length);
});
