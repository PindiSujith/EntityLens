function normalize(value) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, ' ')
    .replace(/\bpvt\b/g, 'private').replace(/\bltd\b/g, 'limited').trim();
}

// Step one handles exact identity matches. Each company appears at most once.
export function exactMatches(companies, query) {
  if (query.length > 256) return [];
  const key = normalize(query);
  if (!key) return [];
  const byNumber = companies.find(c => c.number.toLowerCase() === key);
  if (byNumber) return [{ ...byNumber, reason: 'Company number' }];
  const current = [], former = [];
  for (const c of companies) {
    if (normalize(c.name) === key) current.push({ ...c, reason: 'Current name' });
    else if (normalize(c.oldName) === key) former.push({ ...c, reason: 'Former name' });
  }
  return [...current, ...former];
}

const clues = ['state', 'status', 'year'];

// Compare user input without changing the spelling shown on the record.
export function choiceKey(value) {
  return String(value ?? '').trim().replace(/\s+/g, ' ').toLowerCase();
}

// Keep all original candidates available so users can undo a conflicting clue.
export function guide(candidates, filters = {}, skipped = []) {
  const keys = Object.fromEntries(clues.map(field => [field, choiceKey(filters[field])]));
  const selected = clues.filter(field => keys[field]);
  const filterExcept = ignored => candidates.filter(c =>
    selected.every(field => field === ignored || choiceKey(c[field]) === keys[field]));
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
