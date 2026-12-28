import { choiceKey, filterRecords } from './directory.mjs';
export { choiceKey };
import { distance, typoLimit } from './similarity.mjs';

function normalize(value) {
  return value.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ')
    .replace(/\bpvt\b/g, 'private').replace(/\bltd\b/g, 'limited').trim();
}

function nameEvidence(query, name, kind, wordMatches = []) {
  return { kind, matchedName: name, wordMatches,
    expandedAbbreviation: /\b(?:pvt|ltd)\b/i.test(query) || /\b(?:pvt|ltd)\b/i.test(name) };
}

// Each company appears at most once, even if it matches on both names.
export function exactMatches(companies, query) {
  if (query.length > 256) return [];
  const key = normalize(query);
  if (!key) return [];
  const byNumber = companies.find(c => c.number.toLowerCase() === key);
  if (byNumber) return [{ ...byNumber, reason: 'Company number', evidence: { kind: 'number', entered: key.toUpperCase(), edits: 0 } }];
  const current = [], former = [];
  for (const c of companies) {
    if (normalize(c.name) === key) current.push({ ...c, reason: 'Current name', evidence: nameEvidence(query, c.name, 'exact') });
    else if (normalize(c.oldName) === key) former.push({ ...c, reason: 'Former name', evidence: nameEvidence(query, c.oldName, 'exact') });
  }
  return [...current, ...former];
}

// Turn a separate state, status or year into a visible, removable filter.
// Never extract a year from within a company number.
export function separateClues(input, companies) {
  if (input.length > 256 || !input.trim()) return { text: input, filters: {} };
  // A pasted CIN can contain spaces around its components, including the year.
  // Preserve identifier-shaped input before interpreting standalone filter clues.
  const compact = normalize(input).replaceAll(' ', '');
  const digits = (compact.match(/\d/g) || []).length;
  if ((digits >= 10 && compact.length >= 20 && compact.length <= 22) ||
      /^[a-z]?\d{4,6}[a-z]{0,2}\d{0,4}$/i.test(compact)) return { text: input, filters: {} };
  const filters = {};
  let text = input.trim();
  for (const field of ['state', 'status', 'year']) {
    const options = [...new Set(companies.map(c => c[field]))];
    for (const value of options) {
      const phrase = value.replace(/[.*+?^$(){}|[\]\\]/g, '\\$&').replaceAll(' ', '\\s+');
      const pattern = new RegExp('(?:^|[\\s,;]+)' + phrase + '(?=$|[\\s,;])', 'i');
      const rest = text.replace(pattern, ' ').replace(/^[\s,;]+|[\s,;]+$/g, '');
      if (pattern.test(text) && /[a-z]{3}/i.test(rest)) {
        filters[field] = value;
        text = rest;
        break;
      }
    }
  }
  return { text, filters };
}

function wordKey(name) {
  return normalize(name).replaceAll(' ', '');
}

function byNumber(companies, number) {
  const full = companies.find(c => c.number === number);
  if (full) return [{ ...full, reason: 'Company number', evidence: {kind:'number', entered:number, edits:0} }];
  const partial = number.length >= 6 && number.length < 20;
  const candidates = companies.filter(c => partial ? c.number.startsWith(number) || c.number.endsWith(number) :
    number.length >= 20 && number.length <= 22 && distance(number, c.number, 1) <= 1);
  return candidates.map(c => ({ ...c, reason: partial ? 'Partial company number' : 'Possible company number',
    evidence:{ kind:'number', entered:number, edits:partial ? null : 1, partial } }));
}

// Build once per dataset. Search current and former names independently so
// a mixed query cannot take one word from each and create a false identity.
export function createSearch(companies) {
  const entries = companies.flatMap(company =>
    [company.name, company.oldName].filter(Boolean).map((name, index) => ({
      company, name, former: index === 1, compact: wordKey(name), words: normalize(name).split(' ')
    })));

  return function search(query) {
    if (query.length > 256) return [];
    const key = normalize(query);
    if (!key) return [];
    const exact = exactMatches(companies, query);
    if (exact.length) return exact;

    const compact = key.replaceAll(' ', '');
    if ((compact.match(/\d/g) || []).length >= 4) return byNumber(companies, compact.toUpperCase());
    if (key.split(' ').length > 10 || compact.length > 68) return [];

    const terms = key.split(' ');
    const costs = new Map();
    function cost(term, word, anchored) {
      if (term === word) return 0;
      if (term.length === 3 && (word === 'private' || word === 'limited') &&
          distance(term, word === 'private' ? 'pvt' : 'ltd', 1) <= 1) return 2;
      if (word.startsWith(term)) return 1;
      // Only relax short words with an exact, distinctive term on this same name.
      if (anchored && term.length === 3) {
        if (term === 'pkg' && word === 'packaging') return 2;
        if (word.length === 4 && distance(term,word,1) === 1) return 2;
      }
      const pair = term + ':' + word;
      if (!costs.has(pair)) costs.set(pair, 2 * distance(term, word, typoLimit(term)));
      return costs.get(pair);
    }

    const best = new Map();
    for (const { company, name, words, former, compact: joined } of entries) {
      // A spacing correction must be a contiguous prefix of one alias.
      if (compact.length >= 5 && joined.startsWith(compact) && !words.join(' ').startsWith(key)) {
        const rank = (joined === compact ? 20 : 50) + words.length * 2 + Number(former);
        if (!best.has(company.number) || rank < best.get(company.number).rank) {
          best.set(company.number, { ...company, reason: former ? 'Former name' : 'Current name', rank,
            approximate: true, evidence: { ...nameEvidence(query, name, 'words'), spacing:true, letters:compact.length } });
        }
        continue;
      }
      if (terms.length > words.length) continue;
      const anchored = terms.some(t => t.length >= 4 && !['private','limited','india'].includes(t) && words.includes(t));
      const remaining = [...words];
      let score = 0;
      let approximate = false;
      const wordMatches = [], highlights = [];
      for (const term of terms) {
        const scores = remaining.map(word => cost(term, word, anchored));
        const lowest = Math.min(...scores);
        if (lowest >= 2) approximate = true;
        score += lowest;
        if (!Number.isFinite(score)) break;
        const [word] = remaining.splice(scores.indexOf(lowest), 1);
        highlights.push({ word, length: lowest === 1 ? term.length : word.length });
        if (term === 'pkg' && word === 'packaging') wordMatches.push({ entered:term, matched:word, method:'abbreviation', edits:null });
        else if (lowest > 0) wordMatches.push({ entered: term, matched: word, method: lowest === 1 ? 'prefix' : 'spelling', edits: lowest === 1 ? null : lowest / 2 });
      }
      if (!Number.isFinite(score)) continue;
      const rank = score * 100 + remaining.length * 2 + Number(former);
      if (best.has(company.number) && best.get(company.number).rank <= rank) continue;
      const reason = former ? 'Former name' : 'Current name';
      best.set(company.number, { ...company, reason, rank, approximate, evidence: { ...nameEvidence(query, name, 'words', wordMatches), highlights } });
    }
    const ranked = [...best.values()].sort((a, b) => a.rank - b.rank);
    return ranked;
  };
}

const clues = ['state', 'status', 'year'];

// Keep all original candidates available so users can undo a conflicting clue.
export function guide(candidates, filters = {}, skipped = []) {
  const selected = Object.keys(filters).filter(field => choiceKey(filters[field]));
  const filterExcept = ignored => filterRecords(candidates, filters, ignored);
  const matches = filterExcept();
  if (!candidates.length) return { kind: 'no-match', matches };
  if (!matches.length) {
    const recovery = selected.map(remove => ({ remove, count: filterExcept(remove).length }))
      .filter(option => option.count > 0);
    return { kind: 'conflict', matches, recovery, total: candidates.length };
  }
  if (matches.length === 1) return { kind: 'single', matches };
  for (const field of clues) {
    if (skipped.includes(field)) continue;
    const counts = new Map();
    for (const c of matches) counts.set(c[field], (counts.get(c[field]) ?? 0) + 1);
    if (counts.size > 1) return { kind: 'narrow', matches, field, options: Object.fromEntries(counts) };
  }
  return { kind: 'compare', matches };
}
