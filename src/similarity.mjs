// Optimal string alignment distance: an adjacent swap costs one edit.
// Only compare short, similarly sized strings, and stop above the limit.
export function distance(a, b, limit) {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > limit) return Infinity;
  let previous = Array.from({ length: b.length + 1 }, (_, i) => i);
  let older;
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(previous[j] + 1, row[j - 1] + 1,
        previous[j - 1] + Number(a[i - 1] !== b[j - 1]));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        row[j] = Math.min(row[j], older[j - 2] + 1);
      }
    }
    if (Math.min(...row) > limit) return Infinity;
    older = previous;
    previous = row;
  }
  return previous[b.length] <= limit ? previous[b.length] : Infinity;
}

export function typoLimit(word) {
  return word.length >= 7 ? 2 : word.length >= 4 ? 1 : 0;
}

// Only suggest an unambiguous correction. The caller must ask for confirmation.
export function suggestOption(answer, values) {
  if (!/^[a-z ]{4,32}$/i.test(answer)) return;
  const key = answer.toLowerCase().replaceAll(' ', '');
  const choices = values.map(value => ({
    value, edits: distance(key, value.toLowerCase().replaceAll(' ', ''), typoLimit(key))
  })).filter(item => Number.isFinite(item.edits)).sort((a, b) => a.edits - b.edits);
  if (choices.length && choices[0].edits !== choices[1]?.edits) return choices[0].value;
}
