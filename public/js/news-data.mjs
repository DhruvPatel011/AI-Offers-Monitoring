import { calendarDate, formatDate, httpsUrl, scanTimestamp } from './data.mjs';
import { recordHref } from './routes.mjs';

export const newsTopics = ['Model releases', 'Product updates', 'Developer updates', 'Pricing', 'Deprecations', 'Announcements'];
export const newsGroups = ['tools', 'apis', 'models', 'offers'];
const explicitTopics = [
  ['Deprecations', /\b(?:deprecat\w*|retir(?:e|es|ed|ement|ing)|sunset)\b/i],
  ['Pricing', /\b(?:pricing|price changes?|billing changes?)\b/i],
  ['Model releases', /^(?:introduc\w*|launch\w*|releas\w*)\s+(?:gpt[\s‑-]?\d|gemini \d|claude (?:haiku|sonnet|opus)|llama \d|qwen\d)\b|\bmodel releases?\b/i],
  ['Developer updates', /\b(?:apis?|sdk|changelog|breaking changes?)\b/i],
  ['Product updates', /\b(?:introduc\w*|launch\w*|releas\w*|update\w*|now available|new feature)\b/i]
];
const dayFormat = new Intl.DateTimeFormat('sv-SE', {timeZone: 'Asia/Kolkata', dateStyle: 'short'});
const timeFormat = new Intl.DateTimeFormat('en-IN', {timeZone: 'Asia/Kolkata', timeStyle: 'short'});
const text = (value, max) => typeof value === 'string' && value.trim().length > 0 && value.length <= max;
const optional = (value, test) => value == null || test(value);
const list = (value, limit, test) => Array.isArray(value) && value.length <= limit && value.every(test);
const id = value => typeof value === 'string' && /^[a-z0-9-]{1,80}$/.test(value);

export function validNewsRecord(item) {
  return id(item.id) && text(item.feed, 80) && text(item.title, 200) &&
    (scanTimestamp(item.published) || calendarDate(item.published)) &&
    optional(item.topic, value => newsTopics.includes(value)) &&
    optional(item.excerpt, value => text(value, 231)) &&
    optional(item.summary, value => text(value, 500)) &&
    optional(item.audience, value => text(value, 350)) &&
    optional(item.impact, value => text(value, 350)) &&
    optional(item.products, rows => list(rows, 8, row => text(row, 100))) &&
    optional(item.changes, rows => list(rows, 8, row => text(row, 300))) &&
    optional(item.links, rows => list(rows, 8, row => row && text(row.label, 100) && httpsUrl(row.href))) &&
    optional(item.event, event => calendarDate(event.date) && text(event.label, 120)) &&
    [item.india, item.offer].every(value => optional(value, flag => typeof flag === 'boolean')) &&
    optional(item.related, groups => typeof groups === 'object' && !Array.isArray(groups) &&
      Object.entries(groups).every(([group, rows]) => newsGroups.includes(group) && list(rows, 8, id)));
}

export function newsTopic(item) {
  return item.topic || explicitTopics.find(([, pattern]) => pattern.test(item.title + ' ' + item.category))?.[0] || 'Announcements';
}

export const indiaNews = item => item.india === true || /\b(?:India|Indian)\b/i.test(item.title);
export const newsDay = value => calendarDate(value) ? value : dayFormat.format(new Date(value));
export const newsDateLabel = formatDate;
export const newsTime = value => scanTimestamp(value) ? timeFormat.format(new Date(value)) + ' IST' : '';
export function newsTimestamp(value) {
  const time = newsTime(value);
  return time ? newsDateLabel(value) + ', ' + time : newsDateLabel(value);
}
export const newsHref = id => recordHref('news', id);
export const hasNewsDetails = item => Boolean(item.summary || item.excerpt || item.changes?.length || item.event || item.impact || item.audience);
const providerAliases = new Map([['GitHub Copilot','GitHub'], ['Google Gemini','Google'], ['Google One','Google']]);
export const newsProvider = name => providerAliases.get(name) || name;

export function newsRank(item, search) {
  const normal = value => value.toLowerCase().replace(/[‐‑–—]/g, '-').trim();
  const query = normal(search);
  if (!query) return 0;
  const title = normal(item.title);
  if (title === query) return 0;
  if (title.includes(query)) return 1;
  const haystack = normal([item.title, item.provider, newsTopic(item), item.summary, item.excerpt, item.category,
    item.impact, ...(item.tags || []), ...(item.products || [])].join(' '));
  return query.split(/\s+/).every(word => haystack.includes(word)) ? 2 : Infinity;
}

export function featuredNews(rows, now = Date.now()) {
  const recent = rows.filter(item => {
    const age = now - Date.parse(item.published);
    return age >= 0 && age <= 14 * 86400000;
  });
  const major = recent.filter(item => ['Model releases', 'Pricing', 'Deprecations'].includes(newsTopic(item)) ||
    indiaNews(item) || newsTopic(item) === 'Developer updates' &&
      (!item.tags?.includes('Release notes') || /\bbreaking changes?\b/i.test(item.title)));
  const picked = new Map();
  for (const item of [...major, ...recent.filter(item => !item.tags?.includes('Release notes'))]) {
    if (!picked.has(item.provider)) picked.set(item.provider, item);
    if (picked.size === 3) break;
  }
  return [...picked.values()];
}
