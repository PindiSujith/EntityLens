// The supplied CSV has seven unquoted columns. Reject unsupported formats
// instead of shifting fields or silently losing records.
const header = 'company_number,name,old_name,state,incorporated,status,paid_up_capital_inr';

export function parseRegistry(csv) {
  const [first, ...lines] = csv.replace(/^\uFEFF/, '').trimEnd().split(/\r?\n/);
  if (first !== header || !lines.length) throw new Error('Missing or unexpected registry data');
  const numbers = new Set();
  return lines.map((line, index) => {
    const fields = line.split(',');
    const [number, name, oldName, state, date, status, capital] = fields;
    const invalid = message => new Error(`CSV line ${index + 2}: ${message}`);
    if (line.includes('"') || fields.length !== 7) throw invalid('Expected seven unquoted fields');
    if (!number.trim() || !name.trim() || !state.trim() || !status.trim()) throw invalid('Missing identity data');
    if (numbers.has(number)) throw invalid('Duplicate company number');
    numbers.add(number);
    const time = Date.parse(date);
    if (!Number.isFinite(time) || new Date(time).toISOString().slice(0, 10) !== date) throw invalid('Invalid date');
    if (!/^\d+$/.test(capital) || !Number.isSafeInteger(Number(capital))) throw invalid('Invalid capital');
    return { number, name, oldName, state, date, year: date.slice(0, 4), status, capital: Number(capital) };
  });
}
