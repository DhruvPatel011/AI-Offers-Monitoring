import { readPreference, writePreference } from './preferences.mjs';
import { scanTimestamp } from './data.mjs';

export const bookmarkGroups = ['offers', 'tools', 'news', 'models', 'developer', 'apis'];
export const watchGroups = ['provider', 'tools', 'apis', 'models'];
export const cycles = ['Weekly', 'Monthly', 'Yearly', 'One-time'];
export const currencies = ['INR', 'USD', 'EUR', 'GBP'];
export const subscriptionKinds = ['Plan', 'Free trial'];
export const hubStorageKey = 'aow-hub';
export const hubBackupLimit = 256 * 1024;
const dayMs = 86400000;
const isId = value => typeof value === 'string' && /^[a-z0-9-]{1,80}$/.test(value);
const isName = value => typeof value === 'string' && value.trim().length > 0 && value.length <= 120;
const isNote = value => typeof value === 'string' && value.length <= 600;
const isAmount = value => Number.isFinite(value) && value >= 0 && value <= 1e9;
const validList = (list, predicate, limit = 100) => Array.isArray(list) && list.length <= limit && list.every(predicate);
const unique = (rows, identify) => [...new Map(rows.map(row => [identify(row), row])).values()];
const normalize = value => value.trim().replace(/\s+/g, ' ').toLowerCase();
export const bookmarkKey = (group, id) => group + ':' + id;
export const eventKey = event => event.date + ':' + normalize(event.name);

export function blankHub() {
  return {schema: 2, saved: Object.fromEntries(bookmarkGroups.map(group => [group, []])), watches: [],
    subscriptions: [], calendar: [], collections: [], bookmarkDetails: [], payments: [], budgets: []};
}

export function dayNumber(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value < '1900-01-01' || value > '2199-12-31') return null;
  const instant = new Date(value);
  return Number.isFinite(+instant) && instant.toISOString().slice(0, 10) === value ? +instant / dayMs : null;
}

export function validateHub(data) {
  if (![1, 2].includes(data?.schema) || !data.saved || typeof data.saved !== 'object' || Array.isArray(data.saved)) return null;
  const saved = group => group === 'apis' && !Object.hasOwn(data.saved, group) ? [] : data.saved[group];
  const optionalRows = name => Object.hasOwn(data, name) ? data[name] : [];
  const collections = optionalRows('collections');
  const details = optionalRows('bookmarkDetails');
  const payments = optionalRows('payments');
  const budgets = optionalRows('budgets');
  if (!bookmarkGroups.every(group => validList(saved(group), isId)) ||
    !validList(data.watches, row => row && watchGroups.includes(row.group) && isName(row.name) &&
      (row.group === 'provider' ? isName(row.id) : isId(row.id))) ||
    !validList(data.subscriptions, row => row && isId(row.id) && isName(row.name) && currencies.includes(row.currency) &&
      cycles.includes(row.cycle) && isAmount(row.amount) && dayNumber(row.date) !== null &&
      (row.provider == null || isName(row.provider)) && (row.kind == null || subscriptionKinds.includes(row.kind)) &&
      (row.archived == null || typeof row.archived === 'boolean') &&
      (row.kind !== 'Free trial' || row.amount === 0)) ||
    !validList(data.calendar, row => row && isName(row.name) && dayNumber(row.date) !== null &&
      (row.id == null || isId(row.id)) && (row.note == null || isNote(row.note))) ||
    !validList(collections, row => row && isId(row.id) && isName(row.name), 40) ||
    !validList(details, row => row && bookmarkGroups.includes(row.group) && isId(row.id) &&
      (row.collection == null || collections.some(collection => collection.id === row.collection)) &&
      (row.note == null || isNote(row.note)) &&
      (row.savedAt == null || scanTimestamp(row.savedAt)), 600) ||
    !validList(payments, row => row && isId(row.id) && isName(row.name) && isName(row.provider) &&
      currencies.includes(row.currency) && isAmount(row.amount) && dayNumber(row.date) !== null, 500) ||
    !validList(budgets, row => row && currencies.includes(row.currency) && isAmount(row.amount), currencies.length)) return null;
  const calendar = data.calendar.map(({id, name, date, note}, index) => ({id: id ?? `legacy-calendar-${index}`, name, date, note: note ?? ''}));
  const identified = [data.subscriptions, calendar, collections, payments];
  if (identified.some(rows => unique(rows, row => row.id).length !== rows.length) ||
    unique(collections, row => normalize(row.name)).length !== collections.length ||
    unique(budgets, row => row.currency).length !== budgets.length ||
    unique(details, row => bookmarkKey(row.group, row.id)).length !== details.length) return null;
  return {
    schema: 2,
    saved: Object.fromEntries(bookmarkGroups.map(group => [group, [...new Set(saved(group))]])),
    watches: unique(data.watches, row => bookmarkKey(row.group, row.group === 'provider' ? normalize(row.id) : row.id))
      .map(({group, id, name}) => ({group, id, name})),
    subscriptions: data.subscriptions.map(({id, name, provider, cycle, currency, amount, date, kind, archived}) =>
      ({id, name, provider: provider ?? name, cycle, currency, amount, date, kind: kind ?? 'Plan', archived: Boolean(archived)})),
    calendar: unique(calendar, eventKey),
    collections: collections.map(({id, name}) => ({id, name})),
    bookmarkDetails: details.map(({group, id, collection, note, savedAt}) =>
      ({group, id, collection: collection ?? null, note: note ?? '', savedAt: savedAt ?? null})),
    payments: payments.map(({id, name, provider, currency, amount, date}) => ({id, name, provider, currency, amount, date})),
    budgets: budgets.map(({currency, amount}) => ({currency, amount}))
  };
}

export function inspectHubStorage() {
  try {
    const raw = localStorage.getItem(hubStorageKey);
    if (raw === null) return {status:'empty', bytes:0};
    const bytes = new TextEncoder().encode(raw).length;
    try {
      const data = validateHub(JSON.parse(raw));
      return data ? {status:'available', bytes, data} : {status:'invalid', bytes};
    } catch {
      return {status:'invalid', bytes};
    }
  } catch {
    return {status:'blocked', bytes:0};
  }
}

export function loadHub() {
  const existing = inspectHubStorage().data;
  if (existing) return existing;
  const migrated = blankHub();
  for (const group of bookmarkGroups) {
    const values = readPreference(`aow-saved-${group}`, []);
    if (Array.isArray(values)) migrated.saved[group] = [...new Set(values.filter(isId))].slice(0, 100);
  }
  return migrated;
}

export function storeHub(data, {replaceInvalid = false} = {}) {
  const clean = validateHub(data);
  if (!clean || new TextEncoder().encode(JSON.stringify(clean)).length > hubBackupLimit ||
    (!replaceInvalid && inspectHubStorage().status === 'invalid') || !writePreference(hubStorageKey, clean)) return false;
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
  const metadata = data.bookmarkDetails.find(row => row.group === group && row.id === id);
  if (values.has(id)) {
    if (metadata) metadata.savedAt = new Date().toISOString();
    else if (data.bookmarkDetails.length < 600) data.bookmarkDetails.push({group, id, savedAt: new Date().toISOString()});
  } else if (metadata && !metadata.note && !metadata.collection) {
    data.bookmarkDetails = data.bookmarkDetails.filter(row => row !== metadata);
  }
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
  if (start === null || current === null || subscription.archived || !cycles.includes(subscription.cycle)) return null;
  if (start >= current) return subscription.date;
  if (subscription.kind === 'Free trial' || subscription.cycle === 'One-time') return null;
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

export function workspaceEvents(state, today, until = null) {
  const plans = [];
  for (const item of state.subscriptions) {
    if (item.archived) continue;
    const kind = item.kind === 'Free trial' ? 'Trial ends' : item.cycle === 'One-time' ? 'Scheduled payment' : 'Renewal';
    let date = kind === 'Renewal' ? nextRenewal(item, today) : item.date;
    for (let count = 0; date && (!until || date <= until) && count < 8; count++) {
      plans.push({id: `${item.id}-${date}`, name: `${item.name.slice(0, 98)} · ${kind}`, title: item.name, date, kind, subscriptionId: item.id});
      if (!until || kind !== 'Renewal') break;
      date = nextRenewal(item, asDate((dayNumber(date) + 1) * dayMs));
    }
  }
  return [...state.calendar.map(item => ({...item, kind: 'Reminder'})), ...plans]
    .sort((a, b) => a.date.localeCompare(b.date) || a.name.localeCompare(b.name));
}

export function workspaceSpending(state, month) {
  const yearly = new Map();
  const recorded = new Map();
  const providers = new Map();
  const factor = {Weekly: 52, Monthly: 12, Yearly: 1};
  const add = (map, key, cents) => map.set(key, (map.get(key) || 0) + cents);
  for (const row of state.subscriptions) {
    if (!row.archived && row.kind !== 'Free trial' && factor[row.cycle]) {
      add(yearly, row.currency, Math.round(row.amount * 100) * factor[row.cycle]);
    }
  }
  for (const row of state.payments.filter(item => item.date.slice(0, 7) === month)) {
    const cents = Math.round(row.amount * 100);
    add(recorded, row.currency, cents);
    const key = normalize(row.provider) + ':' + row.currency;
    if (!providers.has(key)) providers.set(key, {name: row.provider, currency: row.currency, cents: 0});
    providers.get(key).cents += cents;
  }
  const budget = new Map(state.budgets.map(row => [row.currency, Math.round(row.amount * 100)]));
  const totals = currencies.filter(currency => [yearly, recorded, budget].some(group => group.has(currency))).map(currency =>
    ({currency, recorded: recorded.get(currency) ?? null, yearly: yearly.get(currency) ?? null, budget: budget.get(currency) ?? null}));
  return {totals, providers: [...providers.values()].sort((a,b) => a.currency.localeCompare(b.currency) || b.cents - a.cents)};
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
      `DTSTART;VALUE=DATE:${event.date.replaceAll('-', '')}`, `SUMMARY:${escape(event.name)}`);
    if (event.note && isNote(event.note)) lines.push(`DESCRIPTION:${escape(event.note)}`);
    lines.push('END:VEVENT');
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
  if (typeof text !== 'string' || new TextEncoder().encode(text).length > hubBackupLimit) return null;
  const lines = text.replace(/^\uFEFF/, '').replace(/\r?\n[ \t]/g, '').replace(/\r\n/g, '\n').trim().split('\n');
  if (lines[0]?.toUpperCase() !== 'BEGIN:VCALENDAR' || lines.at(-1)?.toUpperCase() !== 'END:VCALENDAR') return null;
  const stack = ['VCALENDAR'];
  const events = new Map();
  let version = false;
  let fields;
  const unescape = (value, separator) => value.replace(/\\([nN,;\\])/g,
    (_, character) => /^[nN]$/.test(character) ? separator : character);
  for (const line of lines.slice(1,-1)) {
    const component = /^(BEGIN|END):([A-Z][A-Z0-9-]*)$/i.exec(line.toUpperCase());
    if (component) {
      const [, boundary, type] = component;
      if (boundary === 'BEGIN') {
        if (type === 'VCALENDAR' || (type === 'VEVENT' && stack.length !== 1)) return null;
        stack.push(type);
        if (type === 'VEVENT') fields = new Map();
      } else {
        if (stack.length === 1 || stack.pop() !== type) return null;
        if (type === 'VEVENT') {
          const dates = [...(fields.get('DTSTART') || []), ...(fields.get('DTSTART;VALUE=DATE') || [])];
          const title = fields.get('SUMMARY');
          const recurring = ['RRULE','RDATE','EXDATE','RECURRENCE-ID'].some(key => fields.has(key));
          const ymd = dates.length === 1 && /^(\d{4})(\d{2})(\d{2})$/.exec(dates[0]);
          if (ymd && title?.length === 1 && !recurring && !fields.get('STATUS')?.some(status => status.toUpperCase() === 'CANCELLED')) {
            const name = unescape(title[0], ' ').trim();
            const date = ymd.slice(1).join('-');
            const descriptions = fields.get('DESCRIPTION');
            const note = descriptions?.length === 1 ? unescape(descriptions[0], '\n').trim() : '';
            if (isName(name) && dayNumber(date) !== null) {
              const key = eventKey({name, date});
              if (!events.has(key)) events.set(key, {name, date, ...(note && isNote(note) ? {note} : {})});
            }
            if (events.size > 100) return null;
          }
        }
      }
    } else if (stack.length === 1 && line.toUpperCase() === 'VERSION:2.0') {
      version = true;
    } else if (stack.length === 2 && stack[1] === 'VEVENT') {
      const index = line.indexOf(':');
      if (index < 0) continue;
      const property = line.slice(0,index).toUpperCase();
      const base = property.split(';')[0];
      const key = ['SUMMARY','DESCRIPTION','RRULE','RDATE','EXDATE','RECURRENCE-ID','STATUS'].includes(base) ? base : property;
      if (!fields.has(key)) fields.set(key, []);
      fields.get(key).push(line.slice(index + 1));
    }
  }
  return version && stack.length === 1 ? [...events.values()] : null;
}
