import { calendarDate, fmt, formatDate, freshestSnapshot, getJSON, httpsUrl, scanTimestamp, snapshotStaleMs } from './data.mjs';
import { activeOffer, claimDeadline, offerStatus } from './offer-lifecycle.mjs';
import { openDrawer } from './drawer.mjs';
import { box, empty, link, node, svg, table } from './ui.mjs';

const snapshots = new Map();
const requests = new Map();
const hour = 3600000;

const text = value => typeof value === 'string' && value.trim() !== '';
const list = (value, max, valid) => Array.isArray(value) && value.length <= max && value.every(row => row && valid(row));
const count = value => Number.isSafeInteger(value) && value >= 0;
const outcome = row => ['accepted', 'failed'].includes(row.outcome) && (
  row.httpStatus === null ? row.outcome === 'failed' :
    Number.isInteger(row.httpStatus) && row.httpStatus >= 100 && row.httpStatus <= 599 &&
    (row.httpStatus >= 200 && row.httpStatus < 300) === (row.outcome === 'accepted')
);

export function validMonitoring(data, key) {
  if (data?.schema !== 1) return false;
  if (key === 'delivery') return (scanTimestamp(data.checked) || data.checked === null && data.records?.length === 0) &&
    list(data.records, 100, row =>
    text(row.id) && /^[a-f0-9]{64}$/.test(row.id) && text(row.offer) && /^[a-z0-9-]{1,80}$/.test(row.offer) &&
    scanTimestamp(row.checked) && outcome(row));
  return scanTimestamp(data.checked) &&
    list(data.runs, 168, row => scanTimestamp(row.checked) && (row.started === null || scanTimestamp(row.started)) &&
      count(row.successful) && count(row.failed) &&
      (row.durationSeconds === null || Number.isFinite(row.durationSeconds) && row.durationSeconds >= 0)) &&
    list(data.changes, 120, row => ['offer', 'pricing'].includes(row.kind) && [row.id, row.record, row.title].every(text) &&
      scanTimestamp(row.observed) && httpsUrl(row.source) && list(row.fields, 24, field =>
        text(field.field) && [field.before, field.after].every(value => value === null || text(value)))) &&
    list(data.services, 10, row => text(row.provider) && httpsUrl(row.url) && scanTimestamp(row.checked) &&
      (row.error === null || text(row.error)) && (row.lastSuccess === null || scanTimestamp(row.lastSuccess)) &&
      list(row.incidents, 25, incident => [incident.id, incident.title, incident.state].every(text) &&
        scanTimestamp(incident.updated) && httpsUrl(incident.url))) &&
    (data.apiModels == null || (data.apiModels.source === 'https://openrouter.ai/api/v1/models' &&
      scanTimestamp(data.apiModels.checked) &&
      (data.apiModels.lastSuccess === null || scanTimestamp(data.apiModels.lastSuccess)) &&
      (data.apiModels.error === null || text(data.apiModels.error)) &&
      list(data.apiModels.records, 12, id => typeof id === 'string' && id.length <= 200 && /^[\w.-]+\/[\w.-]+:free$/.test(id)) &&
      (data.apiModels.contexts == null || (typeof data.apiModels.contexts === 'object' && !Array.isArray(data.apiModels.contexts) &&
        Object.entries(data.apiModels.contexts).every(([id, size]) => data.apiModels.records.includes(id) &&
          count(size) && size > 0 && size <= 100000000)))));
}

function changeValue(value) {
  return calendarDate(value) || scanTimestamp(value) ? fmt(value) : value ?? '—';
}

function changes(data, kind, record, prefix = '') {
  const records = data.changes.filter(row => row.kind === kind && row.record.startsWith(prefix) &&
    (record === undefined || row.record === record));
  if (!records.length) return empty(kind === 'offer' ? 'No offer changes recorded' : 'No pricing changes recorded',
    'Changes appear here as published terms are updated.');
  if (record !== undefined) {
    const timeline = node('ul', 'offer-timeline');
    for (const row of [...records].sort((a, b) => Date.parse(b.observed) - Date.parse(a.observed))) {
      const item = node('li');
      const date = node('time', 'muted', fmt(row.observed));
      date.dateTime = row.observed;
      const terms = node('dl');
      for (const field of row.fields) {
        terms.append(node('dt', '', field.field), node('dd', '', `Previous: ${changeValue(field.before)}`),
          node('dd', '', `Updated: ${changeValue(field.after)}`));
      }
      item.append(date, terms, link('Official evidence for ' + row.title, row.source, 'offers-official', 'arrow'));
      timeline.append(item);
    }
    return timeline;
  }
  return table(['Observed', 'Record', 'Field', 'Previous', 'Updated'], records.flatMap(row => row.fields.map(field => [
    fmt(row.observed), link(row.title, row.source), field.field, changeValue(field.before), changeValue(field.after)
  ])), kind === 'offer' ? 'Offer changes' : 'Pricing changes');
}

function historicalTrend(runs) {
  const recent = [...runs].sort((a, b) => Date.parse(a.checked) - Date.parse(b.checked)).slice(-12);
  if (recent.length < 2) return empty('Trend needs two recorded scans', 'Individual reports appear in scan history.');
  const max = Math.max(1, ...recent.map(row => row.successful + row.failed));
  const compact = svg('svg', {viewBox: '0 0 480 120', 'aria-hidden': 'true', class: 'settings-trend-svg', preserveAspectRatio: 'none'});
  for (const y of [10, 55, 100]) {
    compact.append(svg('line', {x1: 0, x2: 480, y1: y, y2: y, class: 'trend-rule'}));
  }
  const slot = 480 / recent.length;
  recent.forEach((row, index) => {
    const reached = row.successful / max * 90;
    const failed = row.failed / max * 90;
    const x = index * slot + slot * .2;
    compact.append(svg('rect', {x, y: 100 - reached, width: slot * .6, height: reached, class: 'trend-reached'}),
      svg('rect', {x, y: 100 - reached - failed, width: slot * .6, height: failed, class: 'trend-errors'}));
  });
  return box('settings-trend', box('settings-trend-legend', node('span', 'settings-badge good', 'Reached'), node('span', 'settings-badge bad', 'Errors')), compact,
    box('settings-trend-axis', node('span', '', fmt(recent[0].checked)), node('span', '', fmt(recent.at(-1).checked))),
    node('p', 'muted', 'Scans are shown in recorded order. Exact counts and timestamps are in the table.'));
}

function history(data) {
  const rows = [...data.runs].sort((a,b) => Date.parse(b.checked) - Date.parse(a.checked));
  const reports = rows.map(row => [row.started ? fmt(row.started) : 'Unknown', fmt(row.checked), row.successful, row.failed,
    row.durationSeconds === null ? 'Unknown' : `${row.durationSeconds} s`]);
  return box('settings-stack',
    box('settings-block', box('settings-block-head', node('h2', '', 'Recent scan trend')), historicalTrend(rows)),
    box('settings-block', box('settings-block-head', node('h2', '', 'Scan history')),
      reports.length ? table(['Started', 'Finished', 'Reached', 'Errors', 'Collection time'], reports, 'Recorded scans') :
        empty('No scans recorded', 'Reports appear after a successful publication.')),
    box('settings-block', box('settings-block-head', node('h2', '', 'Recorded pricing changes')), changes(data, 'pricing')));
}

function latestRun(data) {
  const row = [...data.runs].sort((a,b) => Date.parse(b.checked) - Date.parse(a.checked))[0];
  if (!row) return empty('No scan reports available', 'Reports are added after publication.');
  return table(['Published scan', 'Sources reached', 'Errors', 'Collection time'],
    [[fmt(row.checked), row.successful, row.failed, row.durationSeconds === null ? 'Unknown' : `${row.durationSeconds} s`]],
    'Latest recorded collection');
}

function incidents(data) {
  if (!data.services.length) return empty('No services checked', 'Incident reports appear after a provider status check.');
  return box('monitoring-stack', ...data.services.map(service => {
    const stale = Date.now() - Date.parse(service.checked) > snapshotStaleMs;
    const status = service.error ? `Check failed. ${service.lastSuccess ? 'Last successful check' : 'No successful check'}` :
      stale ? 'Stale report. Last checked' : 'Checked';
    const last = service.error ? service.lastSuccess : service.checked;
    const details = box('monitoring-stack');
    if (service.incidents.length) {
      const items = service.incidents.map(incident => {
        const li = node('li');
        li.append(link(incident.title, incident.url),
          node('span', 'muted', ` · ${incident.state.replaceAll('_', ' ')} · ${fmt(incident.updated)}`));
        return li;
      });
      const list = node('ul', 'incident-list');
      list.append(...items);
      details.append(list);
    } else {
      details.append(node('p', '', service.error ? 'Current incident status is unknown.' :
        stale ? 'No open incidents in the last report.' : 'No open incidents reported.'));
    }
    return box('monitoring-service', box('info-line', node('strong', '', service.provider),
      link('Official status', new URL('/', service.url).href, 'btn', 'arrow')),
    node('p', 'muted', last ? `${status} ${fmt(last)}` : status),
    ...(service.error ? [node('p', 'muted', service.error)] : []), details);
  }));
}

function deliveries(data, offers) {
  const titles = new Map((offers || []).map(offer => [offer.id, offer.title]));
  if (!data.records.length) return empty('No delivery outcomes recorded', 'The public snapshot cannot show whether a webhook is configured or whether an attempt went unrecorded. Check the workflow runs for context.');
  return box('monitoring-stack', node('p', 'muted', 'Discord acceptance records an HTTP success response from the webhook.'),
    table(['Attempt time', 'Offer', 'Recorded outcome', 'HTTP response'], data.records.map(row => [
      fmt(row.checked), titles.get(row.offer) || row.offer, row.outcome === 'accepted' ? 'Accepted by Discord' : 'Attempt failed',
      row.httpStatus ?? 'No response recorded'
    ]), 'Published webhook outcomes'));
}

export function loadMonitoring(key, config) {
  const source = `${config?.repository || ''}/${config?.branch || ''}:${key}`;
  if (!requests.has(source)) {
    const request = freshestSnapshot(`data/${key}.json`, config, data => validMonitoring(data, key), snapshots.get(source), true)
      .then(result => {
        snapshots.set(source, result.data);
        return result;
      }).finally(() => requests.delete(source));
    requests.set(source, request);
  }
  return requests.get(source);
}

export function monitoringView(view, config, offers, record) {
  const key = view === 'delivery' ? view : 'monitoring';
  const output = box('monitoring-stack');
  const message = node('p', 'catalog-status');
  message.setAttribute('role', 'status');
  const content = box('monitoring-content');
  output.append(message, content);
  const render = ({data, cached, origin, error}) => {
    const stale = key === 'monitoring' && Date.now() - Date.parse(data.checked) > snapshotStaleMs;
    message.textContent = [error ? 'Cloud refresh failed.' : '', cached ? origin + '.' : '',
      data.checked ? `${stale ? 'Stale snapshot · ' : ''}Updated ${fmt(data.checked)}` : ''].filter(Boolean).join(' ');
    const result = view === 'automation' ? latestRun(data) : view === 'history' ? history(data) : view === 'incidents' ? incidents(data) :
      view === 'offers' ? changes(data, 'offer', record) : view === 'apis' ? changes(data, 'pricing', record, 'apis:') :
      view === 'models' ? changes(data, 'pricing', record, 'models:') :
      deliveries(data, offers);
    content.replaceChildren(result);
  };
  message.textContent = 'Loading published data…';
  loadMonitoring(key, config).then(render).catch(() => {
    message.textContent = 'Published data unavailable.';
    content.replaceChildren(empty('Could not load this snapshot', 'Try again after refreshing.', 'alert'));
  });
  return output;
}

export function calendarEntries(offers, models, today) {
  const releaseDates = models.filter(model => calendarDate(model.facts.Release)).map(model => ({
    date: model.facts.Release, title: model.title, event: 'Model release', source: model.source
  }));
  const istDate = new Intl.DateTimeFormat('sv-SE', {timeZone: 'Asia/Kolkata', dateStyle: 'short'});
  const offerDates = offers.filter(offer => [activeOffer, 'Upcoming', 'Ongoing benefit'].includes(offerStatus(offer, today)))
    .flatMap(offer => [
      [offer.start, 'Offer starts'],
      [claimDeadline(offer), offer.claimDeadline === undefined ? 'Offer expires' : 'Claim deadline'],
      [offer.benefitExpiry, 'Benefit ends']
    ].map(([date, event]) => [scanTimestamp(date) ? istDate.format(new Date(date)) : date, event])
      .filter(([date]) => calendarDate(date) && date >= today)
      .map(([date, event]) => ({date, title: offer.title, event, source: offer.source})));
  return [...releaseDates, ...offerDates].sort((a, b) => a.date.localeCompare(b.date));
}

export function validCalendar(data) {
  if (data?.schema !== 1 || !scanTimestamp(data.checked)) return false;
  const ids = new Set();
  return list(data.records, 100, row => {
    if (![row.id, row.title, row.timezone].every(text) || ids.has(row.id) || !httpsUrl(row.source) ||
      !calendarDate(row.date) || !calendarDate(row.end) || row.date > row.end) return false;
    try { new Intl.DateTimeFormat('sv-SE', {timeZone: row.timezone}); } catch { return false; }
    ids.add(row.id);
    return true;
  });
}

export async function openReleaseCalendar(trigger, snapshot, today, loadModels, news = []) {
  const loading = node('p', 'muted', 'Loading documented dates…');
  loading.setAttribute('role', 'status');
  const content = box('monitoring-stack', loading);
  openDrawer('Release calendar', content, trigger);
  const [models, events] = await Promise.all([
    loadModels().catch(() => null),
    getJSON('data/calendar.json').then(data => validCalendar(data) ? data : null).catch(() => null)
  ]);
  const entries = calendarEntries(snapshot?.offers || [], models || [], today);
  const eventDates = (events?.records || [])
    .filter(row => row.end >= new Intl.DateTimeFormat('sv-SE', {timeZone: row.timezone, dateStyle: 'short'}).format(new Date()))
    .map(row => ({...row, event: row.timezone.replaceAll('_', ' ')}));
  const newsDates = news.filter(row => row.event?.date >= today)
    .map(row => ({date: row.event.date, title: row.title, event: row.event.label, source: row.source}));
  const upcoming = [...entries.filter(row => row.date >= today), ...eventDates, ...newsDates].sort((a, b) => a.date.localeCompare(b.date));
  const historical = entries.filter(row => row.date < today).reverse();
  const eventTable = (rows, label) => table(['Date', 'Event', 'Official record'], rows.map(row =>
    [row.end && row.end !== row.date ? `${formatDate(row.date)} – ${formatDate(row.end)}` : formatDate(row.date), row.end ? `Conference · ${row.event}` : row.event,
      link(row.title, row.source)]), label);
  const offerDatesStale = snapshot?.checked && Date.now() - Date.parse(snapshot.checked) > snapshotStaleMs;
  const eventsStale = events && Date.now() - Date.parse(events.checked) > 30 * 24 * hour;
  const clear = snapshot?.checked && models && events && !offerDatesStale && !eventsStale;
  content.replaceChildren(
    node('p', 'muted', 'Official conferences, documented model releases, reviewed offer dates and dated provider notices. Offer dates use IST.'),
    ...(!snapshot?.checked ? [node('p', '', 'Reviewed offer dates are unavailable.')] :
      offerDatesStale ? [node('p', '', 'Reviewed offer dates are from the last published snapshot.')] : []),
    ...(models === null ? [node('p', '', 'Model release dates are unavailable.')] : []),
    ...(!events ? [node('p', '', 'Conference dates are unavailable.')] :
      eventsStale ? [node('p', 'muted', `Conference schedule last checked ${fmt(events.checked)}.`)] : []),
    node('h3', '', 'Upcoming dates'), upcoming.length ? eventTable(upcoming, 'Upcoming dates') :
      node('p', 'muted', clear ? 'No upcoming dates are documented in these catalogs.' : 'No upcoming dates in the available records.'),
    node('h3', '', 'Past model releases'), historical.length ? eventTable(historical, 'Past model releases') :
      node('p', 'muted', 'No past model dates in the available records.'));
}
