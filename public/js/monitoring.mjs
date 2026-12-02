import { calendarDate, fmt, getJSON, httpsUrl, readPublished, scanTimestamp } from './data.mjs';
import { openDrawer } from './drawer.mjs';
import { box, empty, link, node, table } from './ui.mjs';

const snapshots = new Map();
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
      scanTimestamp(row.observed) && httpsUrl(row.source) && list(row.fields, 12, field =>
        text(field.field) && [field.before, field.after].every(value => value === null || text(value)))) &&
    list(data.services, 10, row => text(row.provider) && httpsUrl(row.url) && scanTimestamp(row.checked) &&
      (row.error === null || text(row.error)) && (row.lastSuccess === null || scanTimestamp(row.lastSuccess)) &&
      list(row.incidents, 25, incident => [incident.id, incident.title, incident.state].every(text) &&
        scanTimestamp(incident.updated) && httpsUrl(incident.url)));
}

function changes(data, kind) {
  const records = data.changes.filter(row => row.kind === kind);
  if (!records.length) return empty(kind === 'offer' ? 'No offer changes recorded' : 'No pricing changes recorded',
    'Changes appear here as published terms are updated.');
  return table(['Observed', 'Record', 'Field', 'Previous', 'Updated'], records.flatMap(row => row.fields.map(field => [
    fmt(row.observed), link(row.title, row.source), field.field, field.before ?? '—', field.after ?? '—'
  ])), kind === 'offer' ? 'Offer changes' : 'Pricing changes');
}

function history(data) {
  const recent = data.runs.slice(0, 12);
  const rows = data.runs.map(row => [row.started ? fmt(row.started) : 'Unknown', fmt(row.checked), row.successful, row.failed,
    row.durationSeconds === null ? 'Unknown' : `${row.durationSeconds} s`]);
  const chart = box('run-chart');
  if (recent.length >= 2) {
    chart.setAttribute('aria-hidden', 'true');
    const maximum = Math.max(1, ...recent.map(row => row.successful + row.failed));
    for (const row of recent.slice().reverse()) {
      const meter = node('meter');
      meter.min = 0;
      meter.max = maximum;
      meter.value = row.successful;
      chart.append(meter);
    }
  }
  return box('monitoring-stack', node('p', 'muted', recent.length >= 2 ?
    'Reported source reachability. The bars show successful checks for up to 12 recent scans.' : 'Reported source reachability.'),
    chart, rows.length ? table(['Started', 'Finished', 'Reached', 'Errors', 'Collection time'], rows, 'Recorded scans') :
      empty('No scans recorded', 'Scan observations appear after a successful publication.'),
    node('h3', '', 'Recorded pricing changes'), changes(data, 'pricing'));
}

function incidents(data) {
  if (!data.services.length) return empty('No services checked', 'Incident reports appear after a provider status check.');
  return box('monitoring-stack', ...data.services.map(service => {
    const stale = Date.now() - Date.parse(service.checked) > 3 * hour;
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
    node('p', 'muted', last ? `${status} ${fmt(last)}` : status), details);
  }));
}

function deliveries(data, offers) {
  const titles = new Map((offers || []).map(offer => [offer.id, offer.title]));
  if (!data.records.length) return empty('No delivery outcomes recorded', 'Webhook responses appear here after the workflow publishes them.');
  return box('monitoring-stack', node('p', 'muted', 'Discord acceptance records an HTTP success response from the webhook.'),
    table(['Attempt time', 'Offer', 'Recorded outcome', 'HTTP response'], data.records.map(row => [
      fmt(row.checked), titles.get(row.offer) || row.offer, row.outcome === 'accepted' ? 'Accepted by Discord' : 'Attempt failed',
      row.httpStatus ?? 'No response recorded'
    ]), 'Published webhook outcomes'));
}

export function monitoringView(view, config, offers) {
  const key = view === 'delivery' ? view : 'monitoring';
  const source = `${config?.repository || ''}/${config?.branch || ''}:${key}`;
  const output = box('monitoring-stack');
  const message = node('p', 'catalog-status');
  message.setAttribute('role', 'status');
  const content = box('monitoring-content');
  output.append(message, content);
  const render = (data, cached = false) => {
    const stale = key === 'monitoring' && Date.now() - Date.parse(data.checked) > 3 * hour;
    message.textContent = [cached ? 'Refresh failed. Showing the last loaded snapshot.' : '',
      data.checked ? `${stale ? 'Stale snapshot · ' : ''}Updated ${fmt(data.checked)}` : ''].filter(Boolean).join(' ');
    const result = view === 'history' ? history(data) : view === 'incidents' ? incidents(data) :
      view === 'offers' ? changes(data, 'offer') : deliveries(data, offers);
    content.replaceChildren(result);
  };
  message.textContent = 'Loading published data…';
  readPublished(`data/${key}.json`, config).then(data => {
    if (!validMonitoring(data, key)) throw Error('Invalid monitoring snapshot');
    snapshots.set(source, data);
    render(data);
  }).catch(() => {
    if (snapshots.has(source)) render(snapshots.get(source), true);
    else {
      message.textContent = 'Published data unavailable.';
      content.replaceChildren(empty('Could not load this snapshot', 'Try again after refreshing.', 'alert'));
    }
  });
  return output;
}

export function calendarEntries(offers, models, today) {
  const releaseDates = models.filter(model => calendarDate(model.facts.Release)).map(model => ({
    date: model.facts.Release, title: model.title, event: 'Model release', source: model.source
  }));
  const offerDates = offers.filter(offer => ['Active (reviewed terms)', 'Upcoming'].includes(offer.status)).flatMap(offer =>
    [[offer.start, 'Offer starts'], [offer.expiry, 'Offer expires']].filter(([date]) => calendarDate(date) && date >= today)
      .map(([date, event]) => ({ date, title: offer.title, event, source: offer.source })));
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

export async function openReleaseCalendar(trigger, snapshot, today, loadModels) {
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
  const upcoming = [...entries.filter(row => row.date >= today), ...eventDates].sort((a, b) => a.date.localeCompare(b.date));
  const historical = entries.filter(row => row.date < today).reverse();
  const eventTable = (rows, label) => table(['Date', 'Event', 'Official record'], rows.map(row =>
    [row.end && row.end !== row.date ? `${row.date} – ${row.end}` : row.date, row.end ? `Conference · ${row.event}` : row.event,
      link(row.title, row.source)]), label);
  const offerDatesStale = snapshot?.checked && Date.now() - Date.parse(snapshot.checked) > 3 * hour;
  const eventsStale = events && Date.now() - Date.parse(events.checked) > 30 * 24 * hour;
  const clear = snapshot?.checked && models && events && !offerDatesStale && !eventsStale;
  content.replaceChildren(
    node('p', 'muted', 'Official conferences, documented model releases and reviewed offer dates. Offer dates use IST.'),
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
