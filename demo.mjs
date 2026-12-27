import { readFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { parseRegistry } from './src/registry.mjs';
import { choiceKey, exactMatches, guide } from './src/search.mjs';

const registry = parseRegistry(readFileSync(new URL('./data/companies.csv', import.meta.url), 'utf8'));
const labels = { state: 'state', year: 'incorporation year', status: 'status' };
const [name = 'Manthan Logistics Private Limited', state, year, status] = process.argv.slice(2);
const candidates = exactMatches(registry, name);
const filters = { state, year, status };
const skipped = [];
const input = createInterface({ input: process.stdin, output: process.stdout, crlfDelay: Infinity });
const lines = input[Symbol.asyncIterator]();

async function choose(options) {
  options.forEach((option, i) => console.log('  ' + (i + 1) + '. ' + option.label));
  while (true) {
    process.stdout.write('Your choice (number or text, q to quit): ');
    const { value, done } = await lines.next();
    if (done) return;
    if (value.length > 256) {
      console.log('Answer too long. Choose a listed option.');
      continue;
    }
    const answer = choiceKey(value);
    if (['q', 'quit', 'exit'].includes(answer)) return;
    const match = options.find((option, i) =>
      answer === String(i + 1) || option.keys.includes(answer));
    if (match) return match;
    console.log('Please enter a listed number or answer.');
  }
}

function showMatches(matches) {
  for (const c of matches) {
    console.log([c.name, c.state, c.year, c.status, c.number].join(' | '));
    if (c.reason === 'Former name') console.log('  Formerly ' + c.oldName);
  }
}

async function run() {
  if (name.length > 256) return console.log('Search too long. Use 256 characters or fewer.');
  if (!candidates.length) return console.log('No exact match. Try the full current name, former name or company number.');
  while (true) {
    const result = guide(candidates, filters, skipped);
    if (result.kind === 'conflict') {
      console.log('No record matches all your clues. Your filters are unchanged.');
      const options = result.recovery.map(({ remove, count }) => ({
        label: 'Clear ' + labels[remove] + ' (' + filters[remove] + ') to see ' + count + (count === 1 ? ' record' : ' records'),
        keys: [remove, 'clear ' + labels[remove]], remove
      }));
      options.push({ label: 'Clear all filters (' + result.total + ')', keys: ['all', 'clear all'] });
      const action = await choose(options);
      if (!action) return;
      if (action.remove) delete filters[action.remove];
      else for (const key of Object.keys(filters)) delete filters[key];
      skipped.length = 0;
      continue;
    }

    console.log(result.kind === 'single' ? 'One matching company' : result.matches.length + ' matching companies');
    showMatches(result.matches);
    if (result.kind === 'single') return;
    if (result.kind === 'compare') return console.log('Compare the company numbers to distinguish these records.');

    console.log('Do you remember the ' + labels[result.field] + '?');
    const options = Object.entries(result.options).map(([value, count]) => ({
      label: value + ' (' + count + ')', keys: [choiceKey(value)], value
    }));
    options.push({ label: "I'm not sure - skip", keys: ['skip', "i'm not sure", 'not sure'] });
    const answer = await choose(options);
    if (!answer) return;
    if (answer.value) filters[result.field] = answer.value;
    else skipped.push(result.field);
  }
}

try {
  await run();
} finally {
  input.close();
}
