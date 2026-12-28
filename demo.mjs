import { readFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { parseRegistry } from './src/registry.mjs';
import { choiceKey, createSearch, guide } from './src/search.mjs';
import { suggestOption } from './src/similarity.mjs';

const registry = parseRegistry(readFileSync(new URL('./data/companies.csv', import.meta.url), 'utf8'));
const labels = { state: 'state', year: 'incorporation year', status: 'status' };
const [name = 'Manthan Logistics Private Limited', state, year, status] = process.argv.slice(2);
const search = createSearch(registry);
const candidates = search(name);
const filters = { state, year, status };
const skipped = [];
const input = createInterface({ input: process.stdin, output: process.stdout, crlfDelay: Infinity });
const lines = input[Symbol.asyncIterator]();

async function choose(options, field) {
  const showOptions = () => options.forEach((option, i) => console.log('  ' + (i + 1) + '. ' + option.label));
  showOptions();
  const values = options.map(o => o.value).filter(Boolean);
  let suggestion;
  while (true) {
    process.stdout.write(suggestion ? 'Did you mean ' + suggestion + '? (yes/no, or another choice): '
      : 'Your choice (number or text, q to quit): ');
    const { value, done } = await lines.next();
    if (done) return;
    if (value.length > 256) {
      console.log('Answer too long. Choose a listed option.');
      continue;
    }
    const answer = choiceKey(value);
    if (['q', 'quit', 'exit'].includes(answer)) return;
    if (suggestion && ['yes', 'y'].includes(answer)) return { value: suggestion };
    if (suggestion && ['no', 'n'].includes(answer)) {
      suggestion = undefined;
      showOptions();
      continue;
    }
    suggestion = undefined;
    const match = options.find((option, i) =>
      answer === String(i + 1) || option.keys.includes(answer));
    if (match) return match;
    if (field === 'year' && /^\d{4}$/.test(answer)) {
      // A year from another state is a conflicting clue, not a spelling error.
      if (candidates.some(c => c.year === answer)) return { value: answer };
      console.log('No matching company was incorporated in ' + answer + '. Available years: ' + values.join(', ') + '.');
      if (filters.state || filters.status) console.log('Type back to change filters.');
      continue;
    }
    if (field && answer === 'back') return { reset: true };
    if (field === 'state' || field === 'status') {
      suggestion = suggestOption(answer, values);
      if (suggestion) continue;
    }
    console.log('Please enter a listed number or answer.');
  }
}

function showMatches(matches) {
  for (const c of matches) {
    console.log([c.name, c.state, c.year, c.status, c.number].join(' | ') +
      (c.approximate ? ' | Close spelling match' : ''));
    if (c.reason === 'Former name') console.log('  Formerly ' + c.oldName);
  }
}

async function run() {
  if (name.length > 256) return console.log('Search too long. Use 256 characters or fewer.');
  if (!candidates.length) return console.log('No exact match or close suggestion. Try fewer words or check the company number.');
  if (candidates[0].reason === 'Possible company number') {
    console.log('No exact company number. Possible match only. Verify the full number before choosing.');
    showMatches(candidates);
    return;
  }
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

    if (result.kind === 'single') {
      console.log(result.matches[0].approximate ? 'One possible spelling match' : 'One matching company');
    } else console.log(result.matches.length + ' matching companies');
    showMatches(result.matches);
    if (result.kind === 'single') return;
    if (result.kind === 'compare') return console.log('Compare the company numbers to distinguish these records.');

    console.log('Do you remember the ' + labels[result.field] + '?');
    const options = Object.entries(result.options).map(([value, count]) => ({
      label: value + ' (' + count + ')', keys: [choiceKey(value)], value
    }));
    options.push({ label: "I'm not sure - skip", keys: ['skip', "i'm not sure", 'not sure'] });
    const answer = await choose(options, result.field);
    if (!answer) return;
    if (answer.reset) {
      for (const key of Object.keys(filters)) delete filters[key];
      skipped.length = 0;
      continue;
    }
    if (answer.value) filters[result.field] = answer.value;
    else skipped.push(result.field);
  }
}

try {
  await run();
} finally {
  input.close();
}
