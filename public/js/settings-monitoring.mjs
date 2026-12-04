import { fmt, lastSuccessfulCheck, offerSnapshotStale } from './data.mjs';
import { openDrawer } from './drawer.mjs';
import { providerMark } from './brand.mjs';
import { monitoringView } from './monitoring.mjs';
import { settingsPreferences } from './preferences.mjs';
import { box, button, empty, icon, link, node, search, select } from './ui.mjs';

const filters = {query: '', state: 'All statuses'};
let sort = {key: 'provider', ascending: true};
const statusOptions = ['All statuses', 'Reached', 'Error', 'Unchecked'];

export function sourceStatus(source) {
  return source.error ? 'Error' : source.last_success ? 'Reached' : 'Unchecked';
}

export function summarizeSources(sources) {
  const groups = new Map();
  const totals = {total: 0, Reached: 0, Error: 0, Unchecked: 0};
  for (const source of sources) {
    const group = groups.get(source.provider) ?? {provider: source.provider, rows: [], total: 0, Reached: 0, Error: 0, Unchecked: 0};
    groups.set(source.provider, group);
    const state = sourceStatus(source);
    group[state]++;
    group.total++;
    group.rows.push(source);
    totals[state]++;
    totals.total++;
  }
  return {groups: [...groups.values()], totals};
}

export function errorBreakdown(sources) {
  const counts = new Map();
  for (const {error} of sources) {
    if (error) counts.set(error, (counts.get(error) ?? 0) + 1);
  }
  return [...counts].sort(([a, countA], [b, countB]) => countB - countA || a.localeCompare(b));
}

const stamped = value => {
  if (!value) return node('span', 'muted', 'Not recorded');
  const time = node('time', '', fmt(value));
  time.dateTime = value;
  return time;
};

function badge(label, color) {
  return box(`settings-badge ${color}`, node('span', 'settings-dot'), node('span', '', label));
}

export function freshness({latest, origin, loadError, busy}) {
  let label = busy ? 'Refreshing snapshot' : 'No snapshot loaded';
  let color = 'neutral';
  if (latest?.checked) {
    const stale = offerSnapshotStale(latest);
    label = stale ? 'Stale snapshot' : origin === 'GitHub snapshot' ? 'Published snapshot' : origin;
    color = stale ? 'warn' : origin === 'GitHub snapshot' ? 'good' : 'neutral';
  } else if (loadError && !busy) {
    label = 'Snapshot unavailable';
    color = 'bad';
  } else if (latest && !busy) {
    label = 'No scan recorded';
  }
  const metadata = box('settings-fresh-meta', badge(label, color));
  if (latest?.checked) metadata.append(
    box('', node('span', 'muted', 'Last scan attempt '), stamped(latest.checked)),
    box('', node('span', 'muted', 'Last successful source check '), stamped(lastSuccessfulCheck(latest)))
  );
  if (latest?.checked && origin && label !== origin && origin !== 'GitHub snapshot') {
    metadata.append(node('span', 'muted', origin));
  }
  const result = box('settings-fresh', metadata);
  result.setAttribute('role', 'status');
  if (loadError && !busy) result.append(node('p', 'muted', loadError));
  return result;
}

function unavailable({busy, loadError}) {
  return loadError && !busy
    ? empty('Published data unavailable', 'Use Refresh data to try again.', 'alert')
    : empty('Loading published data…', 'Retrieving the source snapshot.', 'refresh');
}

const sourceIcon = state => state === 'Reached' ? 'good' : state === 'Error' ? 'bad' : 'neutral';

function providerDetails(group, records, trigger) {
  const content = box('settings-detail-stack', node('p', 'muted',
    `${records.length} of ${group.total} tracked sources`));
  for (const source of records) {
    const url = new URL(source.url);
    const state = sourceStatus(source);
    const row = node('section', 'settings-source-detail');
    const dates = node('dl', 'settings-dates');
    const timestamps = [['Last attempted', source.checked], ['Last successful', source.last_success], ['Last changed', source.changed]];
    if (source.retryAfter) timestamps.push(['Retry after', source.retryAfter]);
    for (const [label, value] of timestamps) {
      const term = node('dd');
      term.append(stamped(value));
      dates.append(node('dt', '', label), term);
    }
    row.append(box('settings-source-detail-head', node('h3', '', url.hostname), badge(state, sourceIcon(state))),
      link(source.url, source.url, 'settings-source-url'),
      node('p', 'muted', {index: 'Discovery index', feed: 'Official feed', page: 'Monitored page'}[source.mode]), dates);
    if (source.error) row.append(node('p', 'settings-source-error', source.error));
    content.append(row);
  }
  openDrawer(group.provider + ' sources', content, trigger);
}

function metric(label, value, tone = '') {
  return box('settings-metric', node('span', 'muted', label), node('strong', tone, value));
}

export function sourceSettings(context) {
  if (!context.latest) return unavailable(context);
  if (!context.latest.checked) return empty('No scan recorded', 'Source checks appear after the first publication.');
  const {groups, totals} = summarizeSources(context.latest.sources);
  const results = box('settings-source-grid');
  const count = node('p', 'settings-result-count');
  count.setAttribute('role', 'status');
  const searchBox = search(filters.query, 'Search providers, URLs, or errors…', value => {
    filters.query = value;
    draw();
  }, 'source-search');
  const statusFilter = select('Source status', statusOptions, filters.state, value => {
    filters.state = value;
    draw();
  }, 'source-status-filter');
  const toolbar = box('settings-toolbar', searchBox, statusFilter, button('Clear filters', () => {
    filters.query = '';
    filters.state = 'All statuses';
    searchBox.querySelector('input').value = '';
    statusFilter.value = filters.state;
    draw();
    searchBox.querySelector('input').focus();
  }));

  function draw() {
    const terms = filters.query.trim().toLowerCase().split(/\s+/);
    const matching = groups.map(group => [group, group.rows.filter(source => {
      const value = [group.provider, source.url, source.error, source.mode].join(' ').toLowerCase();
      return (filters.state === 'All statuses' || filters.state === sourceStatus(source)) && terms.every(term => value.includes(term));
    })]).filter(([, records]) => records.length);
    count.textContent = `${matching.reduce((sum, [, rows]) => sum + rows.length, 0)} of ${totals.total} sources · ${matching.length} of ${groups.length} providers`;
    results.replaceChildren(...matching.map(([group, records]) => {
      const card = node('article', 'settings-source-card');
      const action = button('View sources', () => providerDetails(group, records, action), 'arrow-right');
      action.setAttribute('aria-label', 'View sources for ' + group.provider);
      action.dataset.focusKey = 'source:' + group.provider;
      const health = group.Error ? badge('Checks failed', 'bad') : group.Unchecked ?
        badge('Awaiting checks', 'neutral') : badge('Reached', 'good');
      card.append(box('settings-source-heading', providerMark(group.provider),
        box('', node('h2', '', group.provider), node('p', 'muted', `${group.total} tracked`))),
      box('settings-source-health', health, node('span', 'muted', `${group.Reached} reached · ${group.Error} errors · ${group.Unchecked} unchecked`)),
      action);
      return card;
    }));
    if (!matching.length) results.append(empty(totals.total ? 'No matching sources' : 'No sources published',
      totals.total ? 'Try another search or clear the filters.' : 'Source records appear after a recorded scan.'));
  }
  draw();
  return box('settings-stack', box('settings-metric-strip', metric('Tracked sources', totals.total), metric('Reached', totals.Reached, 'good'),
    metric('Errors', totals.Error, 'bad'), metric('Unchecked', totals.Unchecked)), toolbar, count, results);
}

function providerTable(groups) {
  const headings = [['provider', 'Provider'], ['total', 'Tracked'], ['Reached', 'Reached'], ['Error', 'Errors'],
    ['Unchecked', 'Unchecked'], ['rate', 'Reachability']];
  const ratio = group => group.Reached / group.total;
  const body = node('tbody');
  const row = node('tr');
  const controls = new Map();
  for (const [key, label] of headings) {
    const th = node('th');
    th.scope = 'col';
    const action = button(label, () => {
      sort = {key, ascending: sort.key === key ? !sort.ascending : key === 'provider'};
      draw();
    });
    action.className = 'settings-sort';
    action.dataset.focusKey = 'provider-sort:' + key;
    th.append(action);
    row.append(th);
    controls.set(key, [th, action, label]);
  }
  const head = node('thead');
  head.append(row);
  const element = node('table');
  const caption = node('caption', 'settings-sr', 'Source reachability by provider');
  element.append(caption, head, body);
  const region = box('table-wrap settings-table', element);
  region.tabIndex = 0;
  region.setAttribute('role', 'region');
  region.setAttribute('aria-label', 'Source reachability by provider');
  function draw() {
    for (const [key, [th, action, label]] of controls) {
      if (key === sort.key) th.setAttribute('aria-sort', sort.ascending ? 'ascending' : 'descending');
      else th.removeAttribute('aria-sort');
      action.replaceChildren(document.createTextNode(label), ...(key === sort.key ?
        [icon(sort.ascending ? 'chevron-up' : 'chevron-down')] : []));
    }
    const sorted = [...groups].sort((a, b) => {
      const comparison = sort.key === 'provider' ? a.provider.localeCompare(b.provider) :
        sort.key === 'rate' ? ratio(a) - ratio(b) : a[sort.key] - b[sort.key];
      return comparison * (sort.ascending ? 1 : -1) || a.provider.localeCompare(b.provider);
    });
    const percent = new Intl.NumberFormat(settingsPreferences().locale, {style: 'percent', maximumFractionDigits: 1});
    body.replaceChildren(...sorted.map(group => {
      const tr = node('tr');
      for (const value of [group.provider, group.total, group.Reached, group.Error, group.Unchecked, percent.format(ratio(group))]) {
        tr.append(node('td', '', value));
      }
      return tr;
    }));
  }
  draw();
  return region;
}

export function titledSection(title, content, description) {
  const result = node('section', 'settings-block');
  result.append(box('settings-block-head', node('h2', '', title), ...(description ? [node('p', 'muted', description)] : [])), content);
  return result;
}

export function analyticsSettings(context) {
  const result = box('settings-stack', monitoringView('history', context.config));
  if (!context.latest) return box('settings-stack', unavailable(context), result);
  if (!context.latest.checked) return box('settings-stack', empty('No current scan recorded', 'Source totals need a published scan.'), result);
  const {groups, totals} = summarizeSources(context.latest.sources);
  const errors = errorBreakdown(context.latest.sources);
  const list = node('ul', 'settings-error-bars');
  for (const [label, count] of errors) {
    const meter = node('meter');
    meter.min = 0;
    meter.max = totals.Error;
    meter.value = count;
    meter.setAttribute('aria-label', label);
    const item = node('li');
    item.append(node('span', '', label), node('strong', '', count), meter);
    list.append(item);
  }
  return box('settings-stack',
    box('settings-analytics-grid', titledSection('Latest scan', box('settings-metric-strip', metric('Tracked', totals.total),
      metric('Reached', totals.Reached, 'good'), metric('Errors', totals.Error, 'bad'), metric('Unchecked', totals.Unchecked))),
    titledSection('Error breakdown', errors.length ? list : empty('No source errors reported', 'From the latest loaded scan.'))),
    result, titledSection('Providers', groups.length ? providerTable(groups) : empty('No provider results', 'Provider counts appear after a scan.'),
      'Reachability is the share of tracked sources reached in the latest scan.'));
}
