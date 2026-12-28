import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const demo = fileURLToPath(new URL('../demo.mjs', import.meta.url));
const udayan = 'Udayan Healthcare Limited';
const manthan = 'Manthan Logistics Pvt Ltd';

function run(args, input = '') {
  const child = spawnSync(process.execPath, [demo, ...args], {
    input, encoding: 'utf8', timeout: 5000
  });
  assert.ifError(child.error);
  assert.equal(child.status, 0, child.stderr);
  return child.stdout;
}

test('typed Delhi, numbered option and mixed case each select the Delhi company', () => {
  for (const input of ['delhi', '1', '  DeLHi   ']) {
    assert.match(run([udayan], input + '\n'), /One matching company\s+Udayan Healthcare Limited \| Delhi/);
  }
});

test('direct arguments ignore state and status casing and extra spaces', () => {
  assert.match(run([udayan, 'delhi']), /^One matching company/);
  assert.match(run([udayan, ' Uttar    pradesh ', '', 'ACTIVE']), /One matching company\s+.*Uttar Pradesh/);
  assert.match(run([udayan, '', '', 'under   LIQUIDATION']), /Formerly Udayan Healthcare Limited/);
});

test('interactive follow-up works with a typed year or numbered choice', () => {
  for (const input of ['telangana\n1997\n', '1\n1\n']) {
    assert.match(run([manthan], input), /incorporation year\?[\s\S]*One matching company\s+.*100685/);
  }
});

test('invalid answers are rejected without losing the prompt', () => {
  const out = run([udayan], '\n???\n99\n' + 'x'.repeat(5000) + '\ndelhi\n');
  assert.equal(out.match(/Please enter/g).length, 3);
  assert.match(out, /Answer too long/);
  assert.match(out, /One matching company\s+.*Delhi/);
});

test('skip leaves remaining records visible and terminates after all clues', () => {
  const out = run([manthan, 'Telangana'], 'skip\n');
  assert.match(out, /Compare the company numbers/);
  assert.doesNotMatch(out, /One matching company/);
});

test('conflict recovery only removes the chosen clue', () => {
  const args = [manthan, 'telangana', '1994'];
  assert.match(run(args, 'state\n'), /One matching company\s+.*Karnataka/);
  assert.match(run(args, '2\n2000\n'), /One matching company\s+.*Telangana.*157129/);
  assert.match(run(args, 'all\nq\n'), /5 matching companies/);
});

test('quit or closed input ends the demo without choosing a company', () => {
  for (const input of ['q\n', '']) assert.doesNotMatch(run([udayan], input), /One matching company/);
});

test('empty, symbol-only and excessively long searches get feedback', () => {
  for (const value of ['', '!!!']) assert.match(run([value]), /No exact match/);
  assert.match(run(['x'.repeat(5000)]), /Search too long/);
});

test('replay misspelled states and unavailable year without changing the chosen state', () => {
  const out = run([manthan], 'maharaastra\nrajistan\ntelangana\n2002\n2000\n');
  assert.match(out, /Did you mean Maharashtra\?/);
  assert.match(out, /Did you mean Rajasthan\?/);
  assert.match(out, /Available years: 1997, 2000/);
  assert.match(out, /One matching company\s+.*Telangana.*157129/);
});

test('accept or reject a spelling suggestion explicitly', () => {
  assert.match(run([manthan], 'rajistan\nyes\n'), /One matching company\s+.*Rajasthan/);
  assert.match(run([manthan], 'maharaastra\nno\nKarnataka\n'), /One matching company\s+.*Karnataka/);
  assert.doesNotMatch(run([manthan], 'rajistan\nq\n'), /One matching company/);
});

test('a known year outside the selected state offers filter recovery', () => {
  assert.match(run([manthan], 'Telangana\n1994\nstate\n'), /unchanged[\s\S]*One matching company\s+.*Karnataka/);
});

test('a possible number match never claims an exact identity', () => {
  const out = run(['U16488TG1997PTC100686']);
  assert.match(out, /Possible match only/);
  assert.doesNotMatch(out, /One matching company/);
});
