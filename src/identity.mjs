// Record comparisons and export contain only supplied registry attributes.
const labels = { name: 'registered name', state: 'state', status: 'registration status', date: 'incorporation date', capital: 'paid-up capital', oldName: 'former name', number: 'CIN' };

export function compareIdentity(a, b) {
  const shared = Object.keys(labels).filter(key => a[key] === b[key] && (key !== 'oldName' || Boolean(a.oldName))).map(key => labels[key]);
  const distinguishing = ['name', 'state', 'status', 'date', 'capital', 'oldName'].filter(key => a[key] !== b[key]).map(key => labels[key]);
  return { shared, distinguishing, sameName: a.name === b.name, sameNumber: a.number === b.number };
}

export function identityCard(c) {
  return [
    'ENTITYLENS | COMPANY IDENTITY CARD', '',
    'Registered name: ' + c.name,
    'Company number (CIN): ' + c.number,
    'Former name: ' + (c.oldName || 'Not listed in dataset'),
    'Registered state: ' + c.state,
    'Registration status: ' + c.status,
    'Incorporation date: ' + c.date,
    'Paid-up capital (INR): ' + c.capital, '',
    'Source: FileSure take-home assessment dataset (companies.csv).',
    'FICTIONAL DEMO DATA. Not an official MCA record or identity verification.',
    'Paid-up capital is not revenue, profit or company valuation.', ''
  ].join('\n');
}
