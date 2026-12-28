import { createSearch, exactMatches } from './search.mjs';

// Deterministic synthetic retrieval evaluation. Each source record counts once
// per mutation, even when several companies share a name.
export function evaluateRegistry(registry) {
  const search = createSearch(registry);
  const rows = [];
  for (const field of ['name', 'oldName']) {
    for (const change of ['delete', 'swap']) {
      const metrics = { field, change, examples: 0, exactOnly: 0, top3: 0, anywhere: 0 };
      for (const c of registry) {
        const name = c[field];
        if (!name) continue;
        const i = Math.floor(name.indexOf(' ') / 2);
        if (i < 0 || i + 1 >= name.length) continue;
        const query = name.slice(0, i) + (change === 'delete' ? name.slice(i+1) : name[i+1] + name[i] + name.slice(i+2));
        if (query === name) continue;
        const same = hit => hit.number === c.number;
        const position = search(query).findIndex(same);
        metrics.examples++;
        if (exactMatches(registry, query).some(same)) metrics.exactOnly++;
        if (position >= 0) metrics.anywhere++;
        if (position >= 0 && position < 3) metrics.top3++;
      }
      rows.push(metrics);
    }
  }
  const totals = Object.fromEntries(['examples','exactOnly','top3','anywhere'].map(key => [key, rows.reduce((sum, r) => sum + r[key], 0)]));
  const exactCIN = registry.filter(c => {
    const hits = search(c.number);
    return hits.length === 1 && hits[0].number === c.number && hits[0].reason === 'Company number';
  }).length;
  const spacing = {examples:0, anywhere:0};
  for (const c of registry) {
    for (const name of [c.name,c.oldName].filter(Boolean)) {
      spacing.examples++;
      if (search(name.replace(' ', '')).some(hit => hit.number === c.number)) spacing.anywhere++;
    }
  }
  return { version: 1, records: registry.length, exactCIN, totals, rows, spacing };
}
