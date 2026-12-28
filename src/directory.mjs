// Filters and presentation operate on matches, never on the underlying registry.
export const facets = ['state', 'status', 'year', 'category', 'letter'];
const businessTerms = ['Agro','Chemicals','Electricals','Foods','Healthcare','Infra',
  'Logistics','Packaging','Software','Steels','Textiles','Trading'];

function tokens(name) {
  return name.normalize('NFKD').toLowerCase().match(/[a-z0-9]+/g) || [];
}
export function describeName(name) {
  const words = tokens(name);
  const category = businessTerms.filter(term => words.includes(term.toLowerCase()));
  const prefix = words.filter(w => !['india','limited','ltd','pvt','private'].includes(w)).slice(0,2);
  return {
    letter: words[0]?.[0].toUpperCase() || '#',
    category: category.length ? category : ['Uncategorised'],
    group: prefix.map(w => w[0].toUpperCase() + w.slice(1)).join(' · ') || name
  };
}
export function directoryRecord(record) {
  return { ...record, ...describeName(record.name) };
}
export function choiceKey(value) {
  return String(value ?? '').trim().replace(/\s+/g, ' ').toLowerCase();
}
function values(c, field) {
  if (field === 'category') return c.category ?? describeName(c.name).category;
  if (field === 'letter') return [c.letter ?? describeName(c.name).letter];
  return [c[field]];
}
export function filterRecords(records, filters, except) {
  const keys = facets.filter(field => field !== except && choiceKey(filters[field]))
    .map(field => [field, choiceKey(filters[field])]);
  return records.filter(c => keys.every(([field, key]) =>
    values(c, field).some(value => choiceKey(value) === key)));
}
// Count the result of replacing ONE filter with each choice. All other filters still apply.
export function optionsFor(records, filters, field) {
  const eligible = filterRecords(records, filters, field);
  const counts = new Map([['', eligible.length]]);
  for (const c of eligible) for (const value of values(c, field)) counts.set(value, (counts.get(value) || 0) + 1);
  return counts;
}
const alphabetic = new Intl.Collator('en', { sensitivity: 'base', ignorePunctuation: true });
function nameOrder(a,b) {
  return alphabetic.compare(a.name.replace(/\s/g,''), b.name.replace(/\s/g,''));
}
export function sortRecords(records, mode) {
  if (mode === 'best') return records;
  const compare = {
    az: nameOrder, za: (a,b) => nameOrder(b,a),
    newest: (a,b) => b.date.localeCompare(a.date), oldest: (a,b) => a.date.localeCompare(b.date),
    high: (a,b) => b.capital - a.capital, low: (a,b) => a.capital - b.capital
  }[mode];
  return [...records].sort((a,b) => compare(a,b) || a.number.localeCompare(b.number));
}
export function pageGroups(records) {
  return Map.groupBy(records, c => c.group ?? describeName(c.name).group);
}
