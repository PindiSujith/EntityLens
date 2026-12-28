import { facets, filterRecords, optionsFor, directoryRecord, sortRecords, pageGroups } from '../directory.mjs';
import { parseRegistry } from '../registry.mjs';
import { createSearch, guide, separateClues } from '../search.mjs';
import { compareIdentity, identityCard } from '../identity.mjs';

const $ = id => document.getElementById(id);
const fieldLabels = { state: 'state', status: 'status', year: 'incorporation year', category: 'category', letter: 'first letter' };
const PAGE_SIZE = 12;
const state = { query: '', filters: Object.fromEntries(facets.map(k => [k,''])), sort:'az', layout:readLayout(), order: [], skipped: [], page: 1, selected: [], registry: [], candidates: [], search: null };
const money = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
const num = new Intl.NumberFormat('en-IN');
const dateFormat = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const date = value => dateFormat.format(new Date(value + 'T00:00:00Z'));

// Use DOM text nodes for registry and query values, so strings cannot become HTML.
function element(tag, className = '', content) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (content !== undefined) node.textContent = content;
  return node;
}
function button(label, action, className = 'secondary') {
  const b = element('button', className, label);
  b.type = 'button';
  b.addEventListener('click', action);
  return b;
}
function groupCounts(records, field) {
  const counts = new Map();
  for (const record of records) counts.set(record[field], (counts.get(record[field]) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}
function uniqueValues(field) {
  return [...new Set(state.registry.flatMap(c => c[field]))].sort((a,b) => field === 'year' ? Number(b) - Number(a) : a.localeCompare(b));
}
function displayStatus(c) {
  return element('span', 'status ' + c.status.toLowerCase().replaceAll(' ', '-'), c.status);
}
function resetFilters() {
  for (const key of Object.keys(state.filters)) state.filters[key] = '';
  refreshFilters();
}
function refreshFilters() {
  state.skipped = [];
  state.page = 1;
  render();
}
function setFilter(field, value) {
  state.order = state.order.filter(key => key !== field);
  if (value) state.order.push(field);
  state.filters[field] = value;
  refreshFilters();
}
function applyQuery(value) {
  if (!state.search) return;
  if (state.query !== value.trim()) {
    state.sort = value.trim() ? 'best' : 'az';
    $('identity-map').open = false;
    state.selected = [];
    updateCompare();
  }
  state.query = value.trim();
  $('query').value = value;
  document.querySelector('.hero').classList.toggle('compact', Boolean(state.query));
  $('clear-query').hidden = !state.query;
  state.skipped = [];
  state.page = 1;
  state.candidates = state.query.length > 256 ? [] : state.query ? state.search(state.query) : state.registry;
  render();
}
function submitQuery(value) {
  const parts = separateClues(value, state.registry);
  toggleFilters(false);
  Object.assign(state.filters, parts.filters);
  applyQuery(parts.text);
  if (state.search && window.matchMedia('(max-width: 900px), (pointer:coarse)').matches) {
    $('result-title').tabIndex = -1;
    $('result-title').focus({ preventScroll: true });
    scrollResults();
  }
}

function why(c) {
  if (c.evidence?.partial) return 'Partial CIN';
  if (c.reason === 'Possible company number') return 'Possible CIN';
  if (c.evidence?.spacing) return c.reason === 'Former name' ? 'Former name · spacing' : 'Spacing adjusted';
  if (c.evidence?.wordMatches?.some(w => w.method === 'abbreviation')) return c.reason === 'Former name' ? 'Former name · abbreviation' : 'Abbreviation match';
  if (c.reason === 'Company number') return 'Exact CIN';
  if (c.reason === 'Former name') return c.approximate ? 'Close former-name match' : c.rank === undefined ? 'Exact former name' : 'Former name';
  if (c.approximate) return 'Close spelling match';
  if (c.reason === 'Current name') return c.rank === undefined ? 'Exact name' : 'Partial name match';
  return '';
}
function matchEvidence(c) {
  if (!c.evidence) return null;
  const evidence = c.evidence;
  const details = element('details', 'match-evidence');
  details.append(element('summary', '', 'Why this match?'));
  const content = element('div', 'evidence-content');
  const list = element('ul');
  if (evidence.kind === 'number') {
    list.append(element('li', '', evidence.partial ? 'The entered characters match the start or end of this CIN. Check every digit.' : evidence.edits === 0 ? 'The entered CIN matches the stored identifier exactly.' : 'A single insertion, deletion, change or swap would produce this CIN.'));
    if (evidence.edits) list.append(element('li', '', 'Entered: ' + evidence.entered + ' | Stored: ' + c.number));
  } else {
    list.append(element('li', '', 'Matched ' + (c.reason === 'Former name' ? 'former' : 'registered') + ' name: ' + evidence.matchedName));
    if (evidence.kind === 'exact') list.append(element('li', '', 'The full name matches after standardizing capitalization, punctuation and legal suffixes.'));
    else if (evidence.spacing) list.append(element('li', '', 'The letters match when spaces are removed.'));
    else if (!evidence.wordMatches.length) list.append(element('li', '', 'Every entered word matched a distinct word in this name.'));
    for (const word of evidence.wordMatches) {
      list.append(element('li', '', '“' + word.entered + '” → “' + word.matched + '” (' + (word.method === 'abbreviation' ? 'abbreviation' : word.method === 'prefix' ? 'word prefix' : word.edits + (word.edits === 1 ? ' spelling edit' : ' spelling edits')) + ')'));
    }
    if (evidence.expandedAbbreviation) list.append(element('li', '', 'Pvt and Ltd are treated as Private and Limited.'));
  }
  content.append(list);
  if (c.approximate || evidence.partial || evidence.edits > 0) content.append(element('p', '', 'Suggested match only. Check the full company number.'));
  details.append(content);
  return details;
}
function renderJourney() {
  const root = $('journey');
  root.replaceChildren();
  state.order = [...new Set([...state.order, ...facets])].filter(k => state.filters[k]);
  root.hidden = !state.order.length || !state.candidates.length;
  $('reset-filters').hidden = !state.order.length;
  if (root.hidden) return;
  const chosen = {};
  function step(count, label, index, key) {
    const node = element('span', 'step');
    node.style.setProperty('--i', index);
    const restore = index < state.order.length;
    const target = restore ? button('', () => {
      for (const field of state.order.slice(index)) state.filters[field] = '';
      refreshFilters();
    }, 'step-part') : element('span', 'step-part');
    if (restore) target.setAttribute('aria-label', 'Return to ' + label + ', ' + count + ' companies');
    target.append(element('strong', '', count), element('span','',label));
    node.append(target);
    if (key) {
      const remove = button('×', () => setFilter(key, ''), 'remove-clue');
      remove.setAttribute('aria-label', 'Remove ' + fieldLabels[key] + ' ' + state.filters[key]);
      node.append(remove);
    }
    root.append(node);
  }
  step(state.candidates.length, state.query ? 'Matches' : 'All', 0);
  for (const [i, key] of state.order.entries()) {
    chosen[key] = state.filters[key];
    step(filterRecords(state.candidates, chosen).length, (key === 'letter' ? 'Starts with ' : '') + state.filters[key], i + 1, key);
  }
}

function buildFilters() {
  for (const key of facets) {
    if (key === 'letter') continue;
    const select = $(key);
    select.options[0].dataset.label = select.options[0].text;
    for (const value of uniqueValues(key)) {
      const option = new Option(value, value);
      option.dataset.label = value;
      select.add(option);
    }
    select.addEventListener('change', () => setFilter(key, select.value));
  }
  const bar = $('alphabet');
  for (const letter of ['', ...'ABCDEFGHIJKLMNOPQRSTUVWXYZ']) {
    const b = button(letter || 'All', () => setFilter('letter', letter), 'letter');
    b.value = letter;
    bar.append(b);
  }
  bar.addEventListener('keydown', event => {
    const enabled = [...bar.querySelectorAll('button:enabled')];
    const i = enabled.indexOf(event.target);
    const next = { ArrowRight:i+1, ArrowLeft:i-1, Home:0, End:enabled.length-1 }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    enabled[(next + enabled.length) % enabled.length].focus();
  });
}
function renderFilters() {
  const active = Object.values(state.filters).filter(Boolean).length;
  $('active-count').textContent = active ? '(' + active + ')' : '';
  for (const key of facets) {
    const counts = optionsFor(state.candidates, state.filters, key);
    if (key !== 'letter') {
      const select = $(key);
      select.value = state.filters[key];
      for (const option of select.options) {
        const text = option.dataset.label + ' (' + (counts.get(option.value) || 0) + ')';
        if (option.text !== text) option.text = text;
      }
      select.classList.toggle('is-set', Boolean(select.value));
      continue;
    }
    for (const b of $('alphabet').children) {
      const n = counts.get(b.value) || 0;
      const selected = state.filters.letter === b.value;
      b.disabled = Boolean(b.value) && n === 0 && !selected;
      b.tabIndex = selected ? 0 : -1;
      b.setAttribute('aria-pressed', selected);
      b.dataset.count = n;
      b.title = (b.value ? 'Current names starting with ' + b.value : 'Any initial') + ' (' + n + ')';
      b.setAttribute('aria-label', b.title);
      if (selected && b.offsetWidth) {
        const bar = $('alphabet');
        if (b.offsetLeft < bar.scrollLeft || b.offsetLeft + b.offsetWidth > bar.scrollLeft + bar.clientWidth)
          bar.scrollLeft = b.offsetLeft - (bar.clientWidth - b.offsetWidth) / 2;
      }
    }
  }
}

// Suggest category only when a short query has several useful name terms.
function suggestion(result) {
  if (result.kind !== 'narrow' || !state.query || state.query.includes(' ') ||
      state.filters.category || state.skipped.includes('category')) return result;
  const counts = optionsFor(result.matches, {}, 'category');
  counts.delete('');
  if (counts.size < 2 || [...counts.values()].includes(result.matches.length)) return result;
  return {...result, field:'category', options:Object.fromEntries(counts)};
}

function twinChoices(root, matches) {
  const sorted = [...matches].sort((a,b) => a.date.localeCompare(b.date));
  root.classList.add('twins');
  const top = element('div', 'guide-top');
  top.append(element('h3', '', 'Same name, state and status. Which year fits?'),
    button('Compare these two', () => {
      state.selected = sorted.map(c => c.number);
      updateCompare();
      openCompare();
    }, 'text-button'));
  const choices = element('div', 'guide-options');
  for (const c of sorted) {
    const b = button('', () => setFilter('year', c.year), 'guide-option twin');
    b.append(element('strong', '', c.year), element('span', '', (c.oldName ? 'Formerly ' + c.oldName + ' · ' : '') +
      'CIN ending ' + c.number.slice(-6) + ' · ' + money.format(c.capital)));
    choices.append(b);
  }
  root.append(top, choices);
}

function renderGuide(result) {
  const root = $('guidance');
  root.replaceChildren();
  root.classList.remove('warning','twins');
  root.hidden = true;
  if (state.query.length > 256 || !state.candidates.length) return;
  const tentative = state.candidates.some(c => c.reason === 'Possible company number' || c.evidence?.partial);
  if (result.kind === 'conflict') {
    root.hidden = false;
    root.classList.add('warning');
    root.append(element('div', 'guide-label', 'Conflicting filters'),
      element('h3', '', 'No company matches all these details.'),
      element('p', '', 'We found ' + num.format(result.total) + ' before filters. Choose a filter to remove, or clear them all.'));
    const choices = element('div', 'guide-options');
    for (const { remove, count } of result.recovery) {
      choices.append(button('Remove ' + fieldLabels[remove] + ' (' + state.filters[remove] + ') · ' + count,
        () => setFilter(remove, ''), 'guide-option'));
    }
    if ((state.filters.letter || state.filters.category) && state.candidates.some(c => c.reason === 'Former name')) {
      root.append(element('p','','Letters and categories use current names, even for a former-name match.'));
    }
    choices.append(button('Clear all filters (' + result.total + ')', resetFilters, 'guide-option'));
    root.append(choices);
    return;
  }
  if (tentative) {
    root.hidden = false;
    root.classList.add('warning');
    const partial = result.matches[0]?.evidence?.partial;
    root.append(element('h3', '', partial ? 'Only part of the CIN matches.' : 'We couldn’t find an exact CIN.'),
      element('p', '', partial ? 'Confirm the full 21-character number before choosing.' : 'A possible match is one edit away. Check the full number before choosing.'));
    return;
  }
  if (!state.query) return;
  if (result.kind === 'single') {
    const c = result.matches[0];
    root.hidden = false;
    root.append(element('h3', '', c.approximate ? 'One possible match. Check the full CIN.' : 'One matching record. Check the CIN to confirm.'));
    return;
  }
  const [first,second] = result.matches;
  if (result.matches.length === 2 && result.field === 'year' &&
      first.name === second.name && first.state === second.state && first.status === second.status) {
    root.hidden = false;
    twinChoices(root, result.matches);
    return;
  }
  if (result.kind !== 'narrow' && result.kind !== 'compare') return;
  root.hidden = false;
  const heading = element('div', 'guide-top');
  const intro = element('div');
  intro.append(element('h3', '', result.field === 'category' ? 'Which word was in the company name?' : result.kind === 'narrow' ? 'Do you remember the ' + fieldLabels[result.field] + '?' : 'Select two companies to compare their details.'));
  heading.append(intro);
  if (result.kind === 'narrow') heading.append(button('Skip question', () => {
    state.skipped.push(result.field);
    render();
  }, 'text-button'));
  root.append(heading);
  if (result.kind === 'narrow') {
    const choices = element('div', 'guide-options');
    const options = Object.entries(result.options).sort((a, b) => result.field === 'year' ? Number(a[0]) - Number(b[0]) : b[1] - a[1] || a[0].localeCompare(b[0]));
    const limit = options.length > 5 ? 4 : 5;
    for (const [value, count] of options.slice(0, limit)) {
      const b = button(value, () => setFilter(result.field, value), 'guide-option');
      b.append(element('span', '', count));
      b.setAttribute('aria-label', value + ', ' + count + (count === 1 ? ' company' : ' companies'));
      choices.append(b);
    }
    if (options.length > limit) choices.append(button('All ' + options.length + ' choices', () => {
      toggleFilters(true);
      $(result.field).focus();
      $('filters').scrollIntoView({block:'start'});
    }, 'text-button'));
    root.append(choices);
  }
}
function field(term, description, className = '') {
  const block = element('div', className);
  block.append(element('dt', '', term), element('dd', '', description));
  return block;
}
function renderIdentityMap(matches) {
  const root = $('identity-map');
  const content = $('map-content');
  root.hidden = !state.query || matches.length < 2;
  if (root.hidden) { root.open = false; content.replaceChildren(); return; }
  $('map-count').textContent = matches.length + ' matches';
  const origin = element('div', 'map-origin');
  origin.append(element('span', '', 'Your search'), element('strong', '', state.query));
  const grid = element('div', 'map-nodes');
  const visible = matches.slice((state.page - 1) * PAGE_SIZE, state.page * PAGE_SIZE);
  for (const c of visible) {
    const node = element('button', 'map-node');
    node.type = 'button';
    node.append(element('span', 'map-reason', why(c)), element('strong', '', c.name), element('span', '', c.state + ' · ' + c.year), element('span', 'map-number', c.number));
    if (c.reason === 'Former name') node.classList.add('former-match');
    node.addEventListener('click', () => openProfile(c));
    grid.append(node);
  }
  content.replaceChildren(origin, element('div', 'map-connector'), grid, element('p', 'map-note', 'Showing ' + visible.length + ' of ' + matches.length + ' matching records (current results page). Connections indicate search matches, not company ownership or business relationships.'));
}
// All marks come from the winning alias, not from a second fuzzy match.
function highlight(node, value, evidence) {
  if (!evidence) { node.append(value); return; }
  const mark = text => element('mark', '', text);
  if (evidence.kind === 'number') {
    const i = value.indexOf(evidence.entered);
    if (i < 0) node.append(value);
    else node.append(value.slice(0,i), mark(evidence.entered), value.slice(i + evidence.entered.length));
    return;
  }
  if (evidence.kind === 'exact') { node.append(mark(value)); return; }
  const hits = [...(evidence.highlights || [])];
  let letters = evidence.letters || 0;
  for (const token of value.split(/([a-z0-9]+)/i)) {
    if (!/^[a-z0-9]+$/i.test(token)) { node.append(token); continue; }
    const key = token.toLowerCase().replace(/^pvt$/, 'private').replace(/^ltd$/, 'limited');
    const i = hits.findIndex(h => h.word === key);
    const length = evidence.spacing ? Math.min(letters, key.length) : i < 0 ? 0 : hits.splice(i,1)[0].length;
    letters = Math.max(0, letters - key.length);
    if (length) node.append(mark(token.slice(0,length)));
    node.append(token.slice(length));
  }
}
function identity(c) {
  const head = element('div', 'company-head');
  const name = button('', () => openProfile(c), 'company-name');
  highlight(name, c.name, c.reason === 'Current name' && c.evidence);
  name.setAttribute('aria-label', c.name + ', ' + c.state + ', ' + c.year + ', view profile');
  const cin = element('p', 'cin');
  highlight(cin, c.number, c.evidence?.kind === 'number' && c.evidence);
  head.append(name, cin);
  if (c.oldName) {
    const former = element('p', 'former', 'Formerly: ');
    highlight(former, c.oldName, c.reason === 'Former name' && c.evidence);
    head.append(former);
  }
  return head;
}
function matchType(c) {
  const reasons = element('div', 'match-reasons');
  if (why(c)) reasons.append(element('span', 'match-tag' + (c.approximate || c.evidence?.partial || c.reason === 'Possible company number' ? ' tentative' : ''), why(c)));
  const same = state.byName.get(c.name);
  if (same.length > 1) {
    const twins = same.filter(r => r.state === c.state && r.status === c.status).length;
    const detail = same.length + ' share this registered name in the registry. ' +
      (twins > 1 ? twins + ' share this state and status. ' : '') + 'Compare dates and CINs.';
    const note = element('span', 'shared', same.length + ' with this name in registry' + (twins > 1 ? ' · ' + twins + ' share state and status' : ''));
    note.title = detail;
    reasons.append(note);
  }
  return reasons;
}
function card(c) {
  const article = element('article', 'company-card');
  const top = element('div', 'card-top');
  const icon = element('div', 'company-avatar', c.name.split(' ').slice(0,2).map(x => x[0]).join(''));
  icon.setAttribute('aria-hidden', 'true');
  top.append(icon, identity(c), displayStatus(c));
  article.append(top);
  if (c.reason === 'Former name') article.classList.add('historical');
  const info = element('dl', 'detail-row');
  info.append(field('Registered state', c.state), field('Incorporated', date(c.date)), field('Paid-up capital', money.format(c.capital)));
  article.append(info);
  const bottom = element('div', 'card-bottom');
  bottom.append(matchType(c), recordActions(c));
  article.append(bottom);
  const evidence = matchEvidence(c);
  if (evidence) article.append(evidence);
  return article;
}
function recordActions(c) {
  const actions = element('div', 'card-actions');
  const label = element('label', 'compare-choice');
  const check = element('input');
  check.type = 'checkbox';
  check.checked = state.selected.includes(c.number);
  check.disabled = !check.checked && state.selected.length >= 2;
  check.setAttribute('aria-label', 'Compare ' + c.name + ', ' + c.state + ', ' + c.year + ', ' + c.number);
  check.dataset.compareId = c.number;
  check.addEventListener('change', () => {
    if (check.checked && state.selected.length < 2) state.selected.push(c.number);
    else state.selected = state.selected.filter(x => x !== c.number);
    updateCompare();
  });
  label.append(check, document.createTextNode('Compare'));
  actions.append(label, button('View profile', () => openProfile(c), 'text-button'));
  return actions;
}

function registryTable(records) {
  const wrap = element('div','table-scroll');
  wrap.tabIndex = 0;
  wrap.setAttribute('role', 'region');
  wrap.setAttribute('aria-label', 'Company list, scroll horizontally on small screens');
  const table = element('table', 'registry');
  table.append(element('caption','sr-only','Company records. Select a company name for its profile.'));
  const headings = table.createTHead().insertRow();
  for (const [label, asc, desc] of [['Company / CIN','az','za'], ['State / status'], ['Incorporated','oldest','newest'],
      ['Paid-up capital','low','high'], ['Match'], ['Actions']]) {
    const th = element('th');
    th.scope = 'col';
    if (asc) {
      const active = [asc,desc].includes(state.sort);
      if (active) th.setAttribute('aria-sort', state.sort === asc ? 'ascending' : 'descending');
      const sort = button(label + (active ? state.sort === asc ? ' ↑' : ' ↓' : ' ↕'), () => {
        changeSort(state.sort === asc ? desc : asc);
        $('results').querySelector('[data-order="' + asc + '"]').focus({preventScroll:true});
      }, 'column-sort');
      sort.dataset.order = asc;
      th.append(sort);
    } else th.textContent = label;
    headings.append(th);
  }
  const body = table.createTBody();
  for (const c of records) {
    const row = body.insertRow();
    row.insertCell().append(identity(c));
    row.insertCell().append(element('p','',c.state), displayStatus(c));
    row.insertCell().append(date(c.date));
    row.insertCell().append(money.format(c.capital));
    const match = row.insertCell();
    match.append(matchType(c));
    const evidence = matchEvidence(c);
    if (evidence) match.append(evidence);
    if (!match.textContent) match.textContent = '—';
    row.insertCell().append(recordActions(c));
  }
  wrap.append(table);
  return wrap;
}

function displayPage(records) {
  const root = $('results');
  const groups = pageGroups(records);
  const canGroup = records.length >= 4 && groups.size > 1 && groups.size < records.length;
  const layout = state.layout === 'groups' && !canGroup ? 'cards' : state.layout;
  $('layout').querySelector('[value="groups"]').disabled = !canGroup;
  $('layout').value = layout;
  root.classList.toggle('wide', layout !== 'cards');
  if (!records.length) return;
  if (layout === 'cards') root.append(...records.map(card));
  if (layout === 'table') root.append(registryTable(records));
  if (layout === 'groups') {
    root.append(element('p','group-note','Grouped by words in the current name. Counts cover this page only. Shared names do not imply ownership.'));
    for (const [label, members] of groups) {
      const group = element('details','name-group');
      group.open = members.includes(records[0]);
      const summary = element('summary', '', label);
      summary.append(element('span','',members.length + (members.length === 1 ? ' company' : ' companies')));
      const grid = element('div','results');
      grid.append(...members.map(card));
      group.append(summary, grid);
      root.append(group);
    }
  }
}
function changeSort(mode) {
  state.sort = mode;
  state.page = 1;
  render();
  scrollResults();
}
function scrollResults() {
  window.scrollTo(0, window.scrollY + $('alphabet').getBoundingClientRect().bottom);
}

function render() {
  if (!state.search) return;
  const active = document.activeElement;
  const restoreFocus = ['guidance','journey','results','reset-filters'].some(id => $(id).contains(active));
  const result = suggestion(guide(state.candidates, state.filters, state.skipped));
  result.matches = sortRecords(result.matches, state.sort);
  const count = result.matches.length;
  const pages = Math.ceil(count / PAGE_SIZE);
  state.page = Math.max(1, Math.min(state.page, pages));
  const start = (state.page - 1) * PAGE_SIZE;
  renderFilters();
  renderIdentityMap(result.matches);
  const results = $('results');
  results.replaceChildren();
  results.setAttribute('aria-busy', 'false');
  const tooLong = state.query.length > 256;
  $('query').setAttribute('aria-invalid', String(tooLong));
  $('sort').options[0].disabled = !state.query;
  $('sort').value = state.sort;
  $('result-title').textContent = state.query ? 'Search results' : 'Browse companies';
  const hasFilters = Object.values(state.filters).some(Boolean);
  const suffix = state.query && !tooLong ? ' for “' + (state.query.length > 44 ? state.query.slice(0,41) + '…' : state.query) + '”' : '';
  $('result-count').replaceChildren(element('span','',num.format(count) + (count === 1 ? ' company' : ' companies') + suffix));
  $('result-mode').textContent = hasFilters ? 'Filtered results' : state.query ? (count ? 'Ranked matches' : 'No results') : 'All records';
  renderJourney();
  renderGuide(result);
  const excluded = filterRecords(state.candidates, state.filters, 'letter').filter(c =>
    c.reason === 'Former name' && state.filters.letter && c.letter !== state.filters.letter);
  if (count && excluded.length) {
    $('guidance').hidden = false;
    const note = element('p','','The letter filters current names. ');
    note.append(button('Include ' + excluded.length + ' more former-name ' + (excluded.length===1 ? 'match' : 'matches'),
      () => setFilter('letter',''), 'text-button'));
    $('guidance').append(note);
  }
  displayPage(result.matches.slice(start, start + PAGE_SIZE));
  $('pagination').hidden = pages <= 1;
  $('previous').disabled = state.page === 1;
  $('next').disabled = state.page === pages;
  $('page-info').textContent = (start + 1) + '–' + Math.min(start + PAGE_SIZE, count) + ' of ' + num.format(count);
  if (!count && result.kind !== 'conflict') {
    const empty = element('div', 'empty');
    const digits = (state.query.match(/\d/g) || []).length;
    const title = tooLong ? 'Search is too long' : 'No matching companies';
    const hint = tooLong ? 'Use up to 256 characters. Try the name or company number.' :
      !/[a-z0-9]/i.test(state.query) ? 'Enter letters or numbers from a company name or CIN.' :
      digits >= 3 || /^\d+$/.test(state.query) ? 'Check the 21-character CIN, or try at least six characters from the start or end.' :
      'Check the spelling or try one distinctive word from the current or former name.';
    empty.append(element('h3', '', title), element('p', '', hint),
      button('Edit search', () => { $('query').focus(); $('query').select(); }),
      button('Browse all ' + state.registry.length + ' companies', resetAll));
    results.append(empty);
  }
  if (restoreFocus) {
    const target = $('guidance').hidden ? $('result-title') : $('guidance').querySelector('h3');
    target.tabIndex = -1;
    target.focus({preventScroll:true});
    if (target.getBoundingClientRect().top < 0) scrollResults();
  }
}

function updateCompare() {
  const records = state.selected.map(id => state.registry.find(c => c.number === id));
  $('compare-bar').hidden = !records.length || $('search-view').hidden;
  document.body.classList.toggle('comparing', !$('compare-bar').hidden);
  $('compare-count').textContent = records.length + ' of 2 companies selected';
  $('compare-names').textContent = records.map(c => c.name + ' (' + c.state + ', ' + c.year + ')').join(' · ');
  $('open-compare').disabled = records.length !== 2;
  for (const check of document.querySelectorAll('[data-compare-id]')) {
    check.checked = state.selected.includes(check.dataset.compareId);
    check.disabled = !check.checked && state.selected.length >= 2;
  }
}
const dialog = $('detail-dialog');
const heading = document.querySelector('.results-heading');
new ResizeObserver(() => $('results').style.setProperty('--tools-height', heading.offsetHeight + 'px')).observe(heading);
function showDialog(content) {
  $('dialog-content').replaceChildren(content);
  if (!dialog.open) {
    history.pushState({ overlay:true }, '', location.href);
    dialog.showModal();
    dialog.scrollTop = 0;
    document.title = $('dialog-title').textContent + ' | EntityLens';
  }
}
function openProfile(c) {
  const section = element('section');
  const head = element('h2', '', c.name);
  head.id = 'dialog-title';
  section.append(head, element('p', 'profile-subtitle', c.number), displayStatus(c));
  const copyRow = element('div', 'copy-row');
  const copyStatus = element('span', 'muted');
  copyStatus.setAttribute('role', 'status');
  copyRow.append(button('Copy CIN', async () => {
    try {
      await navigator.clipboard.writeText(c.number);
      copyStatus.textContent = 'Company number copied.';
    } catch {
      copyStatus.textContent = 'Copy unavailable. Select the company number above to copy it manually.';
    }
  }), copyStatus);
  copyRow.append(button('Download identity card (.txt)', () => {
    const url = URL.createObjectURL(new Blob([identityCard(c)], { type: 'text/plain;charset=utf-8' }));
    const link = element('a');
    link.href = url;
    link.download = 'EntityLens-' + c.number.replace(/[^A-Za-z0-9]/g, '') + '.txt';
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }));
  section.append(copyRow);
  if (c.approximate || c.evidence?.partial || c.reason === 'Possible company number') {
    section.append(element('p', 'profile-warning', 'Suggested match only. Confirm the complete company number before relying on this record.'));
  }
  const dl = element('dl', 'profile-fields');
  dl.append(field('Company number (CIN)', c.number), field('Registered state', c.state),
    field('Incorporation date', date(c.date)), field('Registration status', c.status),
    field('Paid-up capital', money.format(c.capital)), field('Former registered name', c.oldName || 'Not listed in dataset'));
  section.append(dl);
  const evidence = matchEvidence(c);
  if (evidence) section.append(evidence);
  const note = element('div', 'source-note');
  note.append(element('strong', '', 'Source: fictional FileSure assessment data'),
    element('p', '', 'These are supplied registry attributes. Paid-up capital does not measure revenue or company valuation.'));
  section.append(note);
  showDialog(section);
}
function openCompare() {
  if (state.selected.length !== 2) return;
  const records = state.selected.map(id => state.registry.find(c => c.number === id));
  const section = element('section');
  const title = element('h2', '', 'Compare companies');
  title.id = 'dialog-title';
  section.append(title);
  const comparison = compareIdentity(...records);
  const explanation = element('div', 'comparison-explanation');
  explanation.append(element('strong', '', 'What distinguishes these companies?'));
  if (comparison.shared.length) explanation.append(element('p', '', 'Shared: ' + comparison.shared.join(', ') + '.'));
  explanation.append(element('p', '', 'Check the CIN' + (comparison.distinguishing.length ? ', ' + comparison.distinguishing.join(', ') : '') + '. Differences are labelled below.'));
  section.append(explanation);
  const table = element('table', 'comparison-table');
  const header = element('thead');
  const heading = element('tr');
  for (const t of ['Attribute', ...records.map(c => c.name + ' · ' + c.year)]) {
    const th = element('th', '', t); th.scope = 'col'; heading.append(th);
  }
  header.append(heading);
  table.append(header);
  const body = element('tbody');
  for (const [label, key, format] of [
    ['Company number', 'number', String], ['State', 'state', String], ['Status', 'status', String],
    ['Incorporation date', 'date', date], ['Paid-up capital', 'capital', x => money.format(x)],
    ['Former name', 'oldName', x => x || 'Not listed']
  ]) {
    const values = records.map(c => format(c[key]));
    const differs = values[0] !== values[1];
    const row = element('tr', differs ? 'different' : '');
    if (key === 'number') row.classList.add('cin-row');
    const th = element('th', '', label + (differs ? ' · Different' : ''));
    th.scope = 'row';
    row.append(th, ...values.map(value => {
      const td = element('td', '', value);
      if (key === 'number') {
        td.replaceChildren(element('span', '', value.slice(0,15)), element('strong','',value.slice(15)));
      }
      return td;
    }));
    body.append(row);
  }
  table.append(body);
  section.append(table);
  showDialog(section);
}
function renderInsights() {
  const registry = state.registry;
  const nameCounts = groupCounts(registry, 'name');
  for (const [label, value] of [
    ['Companies', registry.length], ['Companies with former names', registry.filter(c => c.oldName).length],
    ['Companies sharing a name', nameCounts.filter(([,count]) => count > 1).reduce((sum, [,count]) => sum + count, 0)],
    ['States & territories', uniqueValues('state').length]
  ]) {
    const box = element('div', 'stat');
    box.append(element('span', '', label), element('strong', '', num.format(value)));
    $('insight-stats').append(box);
  }
  for (const [label, key] of [['Registration status', 'status'], ['Registered state', 'state']]) {
    const counts = groupCounts(registry, key);
    const max = Math.max(...counts.map(c => c[1]));
    const chart = element('article', 'chart-panel');
    chart.append(element('h2', '', label));
    for (const [name, count] of counts) {
      const row = element('button', 'chart-action');
      row.title = name + ' · ' + count + ' of ' + registry.length + ' companies';
      row.type = 'button';
      row.dataset.chartField = key;
      row.dataset.chartValue = name;
      row.setAttribute('aria-label', 'Browse ' + count + ' companies: ' + name);
      row.addEventListener('click', () => browseChart(key, name));
      const track = element('div', 'bar-track');
      track.setAttribute('aria-hidden', 'true');
      const fill = element('span', 'bar-fill');
      fill.style.width = (count / max * 100) + '%';
      track.append(fill);
      row.append(element('span', '', name), track, element('strong', '', String(count)));
      chart.append(row);
    }
    $('insight-charts').append(chart);
  }
  const years = groupCounts(registry, 'year').sort((a,b) => Number(a[0]) - Number(b[0]));
  const decades = [...new Set(years.map(([year]) => Math.floor(Number(year) / 10) * 10))];
  const yearPanel = element('article', 'chart-panel year-panel');
  const heading = element('div', 'chart-heading');
  heading.append(element('h2', '', 'Companies incorporated by year'));
  const select = element('select');
  select.setAttribute('aria-label', 'Choose incorporation decade');
  for (const decade of decades) {
    const available = years.filter(([y]) => Number(y) >= decade && Number(y) < decade + 10);
    const option = element('option', '', available[0][0] + '–' + available.at(-1)[0]); option.value = String(decade); select.append(option);
  }
  select.value = String(decades.at(-1));
  heading.append(select);
  const chart = element('div', 'year-chart');
  const max = Math.max(...years.map(([,count]) => count));
  function showYears() {
    const decade = Number(select.value);
    chart.replaceChildren();
    for (const [year, count] of years.filter(([y]) => Number(y) >= decade && Number(y) < decade + 10)) {
      const bar = element('button', 'year-bar');
      bar.title = year + ' · ' + count + ' companies';
      bar.type = 'button'; bar.dataset.chartField = 'year'; bar.dataset.chartValue = year;
      bar.setAttribute('aria-label', 'Browse ' + count + ' companies incorporated in ' + year);
      const track = element('span', 'year-bar-track'); track.setAttribute('aria-hidden', 'true');
      const fill = element('span', 'year-bar-fill'); fill.style.height = (count / max * 100) + '%'; track.append(fill);
      bar.append(element('strong', '', String(count)), track, element('small', '', year));
      bar.addEventListener('click', () => browseChart('year', year)); chart.append(bar);
    }
  }
  select.addEventListener('change', showYears);
  yearPanel.append(heading, chart, element('p', 'chart-caption', 'Counts are based on incorporation dates in the fictional dataset, not company growth. Select a year to browse matching records.'));
  $('insight-charts').append(yearPanel);
  showYears();
}
function browseChart(field, value) {
  for (const key of Object.keys(state.filters)) state.filters[key] = '';
  state.filters[field] = value;
  state.selected = [];
  location.hash = 'search';
  navigate();
  applyQuery('');
  $('result-title').tabIndex = -1;
  $('result-title').focus({preventScroll:true});
  $('result-title').scrollIntoView({block:'start'});
}
async function renderQuality() {
  const root = $('quality-report');
  try {
    const response = await fetch(new URL('../../data/evaluation.json', import.meta.url));
    if (!response.ok) throw new Error('Evaluation unavailable');
    const report = await response.json();
    const t = report.totals;
    if (report.version !== 1 || report.records !== state.registry.length || !t || !Number.isInteger(t.examples) || t.examples <= 0 || ![report.exactCIN,t.top3,t.anywhere,t.exactOnly].every(Number.isInteger) || report.exactCIN < 0 || report.exactCIN > report.records || t.top3 < 0 || t.top3 > t.anywhere || t.anywhere > t.examples || t.exactOnly < 0 || t.exactOnly > t.examples) throw new Error('Evaluation invalid');
    root.replaceChildren(element('h2', '', 'Search quality checks'), element('p', 'quality-note', 'These tests use the supplied records and simulated mistakes.'));
    for (const [label, numerator, denominator] of [['Exact CIN retrieval', report.exactCIN, report.records], ['Synthetic typo · intended record in top three', t.top3, t.examples], ['Synthetic typo · intended record anywhere', t.anywhere, t.examples], ['Missing first space · intended record anywhere', report.spacing.anywhere, report.spacing.examples]]) {
      const stat = element('div', 'quality-stat');
      const heading = element('div', 'quality-value');
      const percent = 100 * numerator / denominator;
      heading.append(element('span', '', label), element('strong', '', Number(percent.toFixed(1)) + '%'));
      const track = element('div', 'bar-track');
      track.setAttribute('aria-hidden', 'true');
      const fill = element('span', 'bar-fill'); fill.style.width = percent + '%'; track.append(fill);
      stat.append(heading, track, element('small', '', num.format(numerator) + ' of ' + num.format(denominator) + ' cases'));
      root.append(stat);
    }
    root.append(element('p', 'quality-note', 'Typo tests delete one character or swap two adjacent characters in the first word. Spacing tests remove the first space in each current and former name. Companies with identical names count separately. The exact-only baseline retrieved ' + num.format(t.exactOnly) + ' of ' + num.format(t.examples) + ' typo cases. Results measure retrieval, not identity certainty.'));
  } catch {
    root.replaceChildren(element('h2', '', 'Measured search quality'), element('p', 'quality-note', 'Evaluation report unavailable. Search remains available.'));
  }
}
function navigate() {
  const view = ['search', 'insights', 'help'].includes(location.hash.slice(1)) ? location.hash.slice(1) : 'search';
  document.title = ({search:'Company search', insights:'Registry insights', help:'Search help'})[view] + ' | EntityLens';
  for (const name of ['search', 'insights', 'help']) $(name + '-view').hidden = view !== name;
  updateCompare();
  for (const link of document.querySelectorAll('nav a')) {
    if (link.hash === '#' + view) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
}
function toggleFilters(open) {
  $('filters').classList.toggle('expanded', open);
  $('filter-toggle').setAttribute('aria-expanded', String(open));
}
function resetAll() {
  state.order = [];
  state.selected = [];
  for (const key of facets) state.filters[key] = '';
  state.sort = 'az';
  toggleFilters(false);
  applyQuery('');
  updateCompare();
  $('query').focus({preventScroll:true});
  window.scrollTo(0,0);
}
function readLayout() {
  try { return localStorage.getItem('entitylens.view') === 'table' ? 'table' : 'cards'; }
  catch { return 'cards'; }
}
$('filter-toggle').addEventListener('click', () => {
  const open = !$('filters').classList.contains('expanded');
  toggleFilters(open);
  if (open) {
    $('filters').scrollIntoView({block:'start'});
    $('state').focus({preventScroll:true});
  } else scrollResults();
});
$('reset-all').addEventListener('click', resetAll);
$('sort').addEventListener('change', () => changeSort($('sort').value));
$('layout').addEventListener('change', () => {
  state.layout = $('layout').value;
  if (state.layout !== 'groups') {
    try { localStorage.setItem('entitylens.view', state.layout); } catch { /* Private browsing */ }
  }
  render();
  scrollResults();
});
document.addEventListener('keydown', event => {
  if (event.key !== '/' || event.defaultPrevented || event.isComposing || event.ctrlKey || event.altKey ||
      event.metaKey || event.shiftKey || dialog.open || $('search-view').hidden ||
      event.target.closest('input, select, textarea, [contenteditable]')) return;
  event.preventDefault();
  $('query').focus();
  $('query').select();
});
$('home').addEventListener('click', resetAll);
$('query').addEventListener('input', () => { $('clear-query').hidden = !$('query').value; });
$('search-form').addEventListener('submit', event => { event.preventDefault(); submitQuery($('query').value); });
$('clear-query').addEventListener('click', () => { applyQuery(''); $('query').focus(); });
$('query').addEventListener('search', () => { if (!$('query').value) applyQuery(''); });
for (const b of document.querySelectorAll('[data-query]')) b.addEventListener('click', () => {
  for (const key of Object.keys(state.filters)) state.filters[key] = '';
  state.selected = [];
  updateCompare();
  submitQuery(b.dataset.query);
});

$('reset-filters').addEventListener('click', resetFilters);
$('previous').addEventListener('click', () => { state.page--; render(); scrollResults(); $('result-title').focus({preventScroll:true}); });
$('next').addEventListener('click', () => { state.page++; render(); scrollResults(); $('result-title').focus({preventScroll:true}); });
$('clear-compare').addEventListener('click', () => { state.selected = []; updateCompare(); });
$('open-compare').addEventListener('click', openCompare);
function dismissDialog() {
  if (history.state?.overlay) history.back();
  else dialog.close();
}
$('close-dialog').addEventListener('click', dismissDialog);
dialog.addEventListener('cancel', e => { e.preventDefault(); dismissDialog(); });
window.addEventListener('popstate', () => {
  if (dialog.open) dialog.close();
  navigate();
});
document.querySelector('.skip-link').addEventListener('click', event => {
  event.preventDefault();
  $('main').tabIndex = -1;
  $('main').focus();
});
window.addEventListener('hashchange', navigate);
navigate();

$('result-title').tabIndex = -1;
const slow = setTimeout(() => { $('result-count').textContent = 'Still loading the registry…'; }, 1500);
try {
  const response = await fetch(new URL('../../data/companies.csv', import.meta.url));
  if (!response.ok) throw new Error('Registry request failed');
  state.registry = parseRegistry(await response.text()).map(directoryRecord);
  state.byName = Map.groupBy(state.registry, c => c.name);
  if (state.registry.length !== 600) throw new Error('Incomplete assessment dataset');
  state.search = createSearch(state.registry);
  for (const b of document.querySelectorAll('[data-query]')) b.title = 'Search for ' + b.dataset.query;
  $('hero-total').textContent = num.format(state.registry.length);
  $('hero-states').textContent = uniqueValues('state').length;
  buildFilters();
  applyQuery($('query').value);
  renderInsights();
  void renderQuality();
} catch (error) {
  $('quality-report').textContent = 'Charts require the company data. Return to Search to reload.';
  document.querySelector('#insights-view .lead').hidden = true;
  for (const id of ['filters','alphabet','search-form','compare-bar']) $(id).hidden = true;
  document.querySelector('.browse-strip').hidden = true;
  document.querySelector('.tools').hidden = true;
  document.querySelector('.examples').hidden = true;
  document.querySelector('.illustration').hidden = true;
  $('result-count').textContent = 'Registry unavailable';
  $('results').setAttribute('aria-busy', 'false');
  const box = element('div', 'empty');
  box.append(element('h3', '', 'We couldn’t load the company registry.'), element('p', '', 'Please reload the page. If opening this locally, run the development server first.'), button('Reload', () => location.reload()));
  $('results').replaceChildren(box);
} finally {
  clearTimeout(slow);
}
