import { readFileSync, writeFileSync } from 'node:fs';
import { parseRegistry } from '../src/registry.mjs';
import { evaluateRegistry } from '../src/quality.mjs';

const registry = parseRegistry(readFileSync(new URL('../data/companies.csv', import.meta.url), 'utf8'));
const report = evaluateRegistry(registry);
console.table(report.rows);
console.log('Exact CIN:', report.exactCIN + '/' + report.records, '| Synthetic typo totals:', report.totals);
if (process.argv.includes('--write')) {
  writeFileSync(new URL('../data/evaluation.json', import.meta.url), JSON.stringify(report, null, 2) + '\n');
  console.log('Wrote data/evaluation.json');
}
