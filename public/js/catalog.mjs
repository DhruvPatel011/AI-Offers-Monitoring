import { calendarDate, getJSON, httpsUrl, publishedUrl, scanTimestamp } from './data.mjs';
import { validNewsRecord } from './news-data.mjs';
import { validDeveloperResource } from './developer-data.mjs';

export const catalogs = {
  news: { title: 'News', description: 'Recent headlines from official AI announcement feeds.' },
  tools: { title: 'Tools', description: 'Find AI tools by use case, platform and access.' },
  apis: { title: 'APIs', description: 'Compare documented free allowances, billing and setup requirements.' },
  models: { title: 'Models', description: 'Compare documented model versions, access, pricing and benchmarks.' },
  developer: { title: 'Developer', description: 'Find coding tools, official setup guides and reusable resources.' }
};

const states = new Map();
const text = value => typeof value === 'string' && value.trim().length > 0;
const strings = value => Array.isArray(value) && value.every(text);
const apiModelId = value => typeof value === 'string' && /^[a-zA-Z0-9@_./:-]{1,200}$/.test(value);

function validApi(item) {
  const example = item.example;
  const model = row => row && apiModelId(row.id) && httpsUrl(row.href) &&
    (row.catalogId == null || /^[a-z0-9-]{1,80}$/.test(row.catalogId)) && (row.alias == null || typeof row.alias === 'boolean');
  const rate = row => row && apiModelId(row.model) && text(row.label) && httpsUrl(row.source) &&
    [row.input, row.output].every(value => Number.isFinite(value) && value >= 0);
  const bounded = (rows, valid) => rows == null || (Array.isArray(rows) && rows.length <= 24 && rows.every(valid));
  return (item.verified == null || scanTimestamp(item.verified)) && bounded(item.models, model) && bounded(item.rates, rate) &&
    (example == null || (typeof example.url === 'string' && httpsUrl(example.source) &&
      ((httpsUrl(example.url) && /^https:\/\/[a-zA-Z0-9.-]+\/[a-zA-Z0-9/_-]*models$/.test(example.url)) ||
        /^http:\/\/localhost:[0-9]{1,5}\/v1\/models$/.test(example.url)) &&
      ['none', 'bearer', 'google', 'anthropic'].includes(example.auth) &&
      (example.auth === 'none' ? example.env == null : typeof example.env === 'string' && /^[A-Z][A-Z0-9_]{1,50}$/.test(example.env))));
}

function validModel(item) {
  return (item.family == null || text(item.family)) &&
    (item.variant == null || text(item.variant)) &&
    (item.verified == null || scanTimestamp(item.verified)) &&
    (item.modalities == null || strings(item.modalities)) &&
    (item.contextTokens == null || Number.isSafeInteger(item.contextTokens) && item.contextTokens > 0 && item.contextTokens <= 100000000) &&
    (item.announcement == null || httpsUrl(item.announcement)) &&
    (item.setup == null || (httpsUrl(item.setup.url) &&
      (item.setup.command == null || text(item.setup.command) && item.setup.command.length <= 250))) &&
    (item.hosting == null || (Array.isArray(item.hosting) && item.hosting.length <= 12 && item.hosting.every(host =>
      host && text(host.label) && httpsUrl(host.url) && /^[a-z0-9-]{1,80}$/.test(host.apiId) &&
      (host.free == null || typeof host.free === 'boolean'))));
}

export function validCatalog(data, key) {
  if (data?.schema !== 1 || !scanTimestamp(data.checked) || !Array.isArray(data.records) || data.records.length > 250) return false;
  const ids = new Set();
  for (const item of data.records) {
    if (!item || !text(item.id) || !/^[a-z0-9-]{1,80}$/.test(item.id) ||
        ![item.title, item.provider, item.category].every(text) || ids.has(item.id) || !httpsUrl(item.source)) return false;
    ids.add(item.id);
    if (item.tags != null && !strings(item.tags)) return false;
    if (key === 'news') {
      if (!validNewsRecord(item)) return false;
    } else if (!text(item.summary) || !text(item.access) || !strings(item.platforms) ||
      !item.facts || typeof item.facts !== 'object' || Array.isArray(item.facts) || !Object.values(item.facts).every(text) ||
      !Array.isArray(item.links) || !item.links.every(entry => entry && text(entry.label) && httpsUrl(entry.href)) ||
      (item.snippet != null && !text(item.snippet)) ||
      (item.sourceLabel != null && !text(item.sourceLabel)) ||
      (item.download != null && (!text(item.snippet) || !/^[A-Za-z0-9][A-Za-z0-9.-]{0,79}\.md$/.test(item.download)))) return false;
    if (key === 'models' && (!validModel(item) || !Array.isArray(item.benchmarks) || !item.benchmarks.every(result => result &&
      [result.name, result.method, result.evaluator, result.score].every(text) && httpsUrl(result.source)))) return false;
    if (key === 'tools' && ((item.openUrl != null && !httpsUrl(item.openUrl)) ||
      (item.pricingUrl != null && !httpsUrl(item.pricingUrl)) ||
      (item.added != null && !calendarDate(item.added)) ||
      (item.verified != null && !scanTimestamp(item.verified)))) return false;
    if (key === 'apis' && !validApi(item)) return false;
    if (key === 'developer' && !validDeveloperResource(item)) return false;
  }
  return key !== 'news' || (Array.isArray(data.feeds) && data.feeds.length <= 30 &&
    new Set(data.feeds.map(feed => feed?.id)).size === data.feeds.length && data.feeds.every(feed => feed &&
    text(feed.id) && text(feed.provider) && httpsUrl(feed.url) && scanTimestamp(feed.checked) &&
    (feed.lastSuccess == null || scanTimestamp(feed.lastSuccess)) && (feed.error == null || text(feed.error))));
}

async function catalogSnapshot(key, config) {
  const path = `data/${key}.json`;
  const url = key === 'news' ? publishedUrl(path, config) : null;
  if (!url) {
    const data = await getJSON(path);
    if (!validCatalog(data, key)) throw Error('Invalid catalog');
    return {data, origin: key === 'news' ? 'Bundled snapshot' : ''};
  }
  const responses = await Promise.allSettled([getJSON(url), getJSON(path)]);
  const candidates = responses.map((result, index) => result.status === 'fulfilled' && validCatalog(result.value, key)
    ? {data: result.value, origin: index === 0 ? 'GitHub snapshot' : 'Bundled snapshot'} : null)
    .filter(Boolean).sort((a, b) => Date.parse(b.data.checked) - Date.parse(a.data.checked));
  if (!candidates.length) throw Error('News snapshot unavailable');
  const error = candidates.some(candidate => candidate.origin === 'GitHub snapshot') ? '' : 'Unavailable';
  return {...candidates[0], error};
}

export async function readCatalog(key, config) {
  return (await catalogSnapshot(key, config)).data;
}

export function newsSnapshotKey(config) {
  return config && config.repository !== 'OWNER/REPO' ? `news:${config.repository}/${config.branch}` : 'news';
}

export function catalogState(key, config, force = false) {
  const cacheKey = key === 'news' ? newsSnapshotKey(config) : key;
  if (!states.has(cacheKey)) states.set(cacheKey, { query: '', selections: {}, data: null, error: '', pending: null, fetched: 0 });
  const state = states.get(cacheKey);
  if (!state.pending && (force || Date.now() - state.fetched > 300000)) {
    state.pending = catalogSnapshot(key, config).then(({data, origin, error}) => {
      if (key === 'news' && state.data && Date.parse(data.checked) < Date.parse(state.data.checked)) throw Error('Older news snapshot');
      state.data = data;
      state.origin = origin;
      state.error = error || '';
    }).catch(() => {
      state.error = 'Unavailable';
    }).finally(() => {
      state.pending = null;
      state.fetched = Date.now();
    });
  }
  return state;
}

export function catalogSearchText(item) {
  return [item.title, item.provider, item.summary, item.category, item.access,
    ...(item.tags || []), ...(item.platforms || []), ...Object.values(item.facts || {})].join(' ').toLowerCase();
}
