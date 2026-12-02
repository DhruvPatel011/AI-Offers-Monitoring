import { readPreference, writePreference } from './preferences.mjs';

export const bookmarkGroups = ['offers', 'tools', 'news', 'models', 'developer'];
export const watchGroups = ['provider', 'tools', 'apis', 'models'];
export const cycles = ['Weekly', 'Monthly', 'Yearly', 'One-time'];
export const currencies = ['INR', 'USD', 'EUR', 'GBP'];
const key = 'aow-hub';
const dayMs = 86400000;
const isId = value => typeof value === 'string' && /^[a-z0-9-]{1,80}$/.test(value);
const isName = value => typeof value === 'string' && value.trim().length > 0 && value.length <= 120;
const validList = (list, predicate) => Array.isArray(list) && list.length <= 100 && list.every(predicate);

export function blankHub() {
  return {schema: 1, saved: Object.fromEntries(bookmarkGroups.map(group => [group, []])), watches: [], subscriptions: [], calendar: []};
}

export function dayNumber(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value < '1900-01-01' || value > '2199-12-31') return null;
  const instant = new Date(value);
  return Number.isFinite(+instant) && instant.toISOString().slice(0, 10) === value ? +instant / dayMs : null;
}

export function validateHub(data) {
  if (data?.schema !== 1 || !data.saved || !bookmarkGroups.every(group => validList(data.saved[group], isId)) ||
    !validList(data.watches, row => row && watchGroups.includes(row.group) && isName(row.name) &&
      (row.group === 'provider' ? isName(row.id) : isId(row.id))) ||
    !validList(data.subscriptions, row => row && isId(row.id) && isName(row.name) && currencies.includes(row.currency) &&
      cycles.includes(row.cycle) && Number.isFinite(row.amount) && row.amount >= 0 && row.amount <= 1e9 && dayNumber(row.date) !== null) ||
    !validList(data.calendar, row => row && isName(row.name) && dayNumber(row.date) !== null)) return null;
  if (new Set(data.subscriptions.map(item => item.id)).size !== data.subscriptions.length) return null;
  return {
    schema: 1,
    saved: Object.fromEntries(bookmarkGroups.map(group => [group, [...new Set(data.saved[group])]])),
    watches: data.watches.map(({group, id, name}) => ({group, id, name})),
    subscriptions: data.subscriptions.map(({id, name, cycle, currency, amount, date}) => ({id, name, cycle, currency, amount, date})),
    calendar: data.calendar.map(({name, date}) => ({name, date}))
  };
}

export function loadHub() {
  const checked = validateHub(readPreference(key, null));
  if (checked) return checked;
  const migrated = blankHub();
  for (const group of bookmarkGroups) {
    const values = readPreference(`aow-saved-${group}`, []);
    if (Array.isArray(values)) migrated.saved[group] = [...new Set(values.filter(isId))].slice(0, 100);
  }
  return migrated;
}

export function storeHub(data) {
  const clean = validateHub(data);
  if (!clean || !writePreference(key, clean)) return false;
  try {
    for (const group of bookmarkGroups) localStorage.removeItem(`aow-saved-${group}`);
  } catch { /* The validated replacement remains available. */ }
  return true;
}

export function toggleBookmark(group, id) {
  const data = loadHub();
  if (!bookmarkGroups.includes(group) || !isId(id)) return null;
  const values = new Set(data.saved[group]);
  if (values.has(id)) values.delete(id);
  else values.add(id);
  data.saved[group] = [...values];
  return storeHub(data) ? values.has(id) : null;
}

export function toggleWatch(group, id, name) {
  const data = loadHub();
  const exists = data.watches.some(row => row.group === group && row.id === id);
  data.watches = exists ? data.watches.filter(row => row.group !== group || row.id !== id) : [...data.watches, {group, id, name}];
  return storeHub(data) ? !exists : null;
}

export function nextRenewal(subscription, today) {
  const start = dayNumber(subscription.date);
  const current = dayNumber(today);
  if (start === null || current === null || !cycles.includes(subscription.cycle)) return null;
  if (start >= current) return subscription.date;
  if (subscription.cycle === 'One-time') return null;
  if (subscription.cycle === 'Weekly') return asDate((start + Math.ceil((current - start) / 7) * 7) * dayMs);
  const [year, month, day] = subscription.date.split('-').map(Number);
  const [currentYear, currentMonth] = today.split('-').map(Number);
  const step = subscription.cycle === 'Yearly' ? 12 : 1;
  const delta = (currentYear - year) * 12 + currentMonth - month;
  const increments = Math.floor(delta / step) * step;
  function candidate(months) {
    const last = new Date(Date.UTC(year, month + months, 0)).getUTCDate();
    return asDate(Date.UTC(year, month - 1 + months, Math.min(day, last)));
  }
  const renewal = candidate(increments);
  return renewal && renewal < today ? candidate(increments + step) : renewal;
}

function asDate(timestamp) {
  const result = new Date(timestamp).toISOString().slice(0, 10);
  return dayNumber(result) === null ? null : result;
}

export function calendarText(events, now = new Date()) {
  const stamp = now.toISOString().replace(/[-:]|\.\d{3}/g, '');
  const escape = value => value.replace(/\\/g, '\\\\').replace(/[\r\n]+/g, '\\n').replace(/[;,]/g, '\\$&');
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//AI Offers Monitoring//Local Reminders//EN'];
  for (const event of events) {
    if (!/^[a-z0-9-]{1,100}$/.test(event.id) || !isName(event.name) || dayNumber(event.date) === null) continue;
    lines.push('BEGIN:VEVENT', `UID:${event.id}@ai-offers-monitoring.local`, `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${event.date.replaceAll('-', '')}`, `SUMMARY:${escape(event.name)}`, 'END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  const encoder = new TextEncoder();
  function fold(line) {
    let output = '', length = 0;
    for (const character of line) {
      const bytes = encoder.encode(character).length;
      if (length + bytes > 75) {
        output += '\r\n ';
        length = 1;
      }
      output += character;
      length += bytes;
    }
    return output;
  }
  return `${lines.map(fold).join('\r\n')}\r\n`;
}

export function parseCalendar(text) {
  const expanded = text.replace(/\r?\n[ \t]/g, '').replace(/\r\n/g, '\n');
  if (!/^BEGIN:VCALENDAR\n/i.test(expanded) || !/\nEND:VCALENDAR\s*$/i.test(expanded)) return null;
  const events = [];
  for (const match of expanded.matchAll(/^BEGIN:VEVENT\n([\s\S]*?)^END:VEVENT$/gim)) {
    const body = match[1];
    if (/^STATUS:CANCELLED$/im.test(body)) continue;
    const ymd = body.match(/^DTSTART(?:;VALUE=DATE)?:(\d{4})(\d{2})(\d{2})$/im);
    const title = body.match(/^SUMMARY:(.+)$/im);
    if (!ymd || !title) continue;
    const name = title[1].replace(/\\([nN,;\\])/g, (_, value) => /^[nN]$/.test(value) ? ' ' : value).trim();
    const date = ymd.slice(1).join('-');
    if (isName(name) && dayNumber(date) !== null) events.push({name, date});
    if (events.length === 100) break;
  }
  return events;
}
