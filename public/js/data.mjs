import { settingsPreferences } from './preferences.mjs';

export function httpsUrl(value) {
  if (typeof value !== 'string' || !/^https:\/\//i.test(value) || /[\x00-\x20\x7f\\]/.test(value)) return null;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password ? url : null;
  } catch {
    return null;
  }
}

export async function getJSON(url) {
  const r = await fetch(url, {
    cache: 'no-store',
    signal: AbortSignal.timeout(15000)
  });

  if (!r.ok) {
    throw Error(`HTTP ${r.status}`);
  }

  try {
    return await r.json();
  } catch {
    throw Error('Invalid JSON response');
  }
}

export function publishedUrl(path, config) {
  return config && config.repository !== 'OWNER/REPO'
    ? `https://raw.githubusercontent.com/${config.repository}/${config.branch}/public/${path}` : null;
}

export async function freshestSnapshot(path, config, validate, previous, cacheBust = false) {
  async function read(url) {
    const data = await getJSON(url);
    if (!validate(data)) throw Error('Invalid snapshot schema');
    return data;
  }
  const time = (data, field) => data?.[field] ? Date.parse(data[field]) : 0;
  const raw = publishedUrl(path, config);
  const [hosted, local] = await Promise.allSettled([
    raw ? read(cacheBust ? `${raw}?t=${Date.now()}` : raw) : null,
    read(path)
  ]);
  const remote = hosted.value;
  const bundled = local.value;
  const error = hosted.reason?.message || (!bundled && !remote ? local.reason?.message : undefined);
  if (previous && !validate(previous)) previous = null;
  const options = [[remote, 'GitHub snapshot'], [bundled, 'Bundled snapshot'], [previous, 'Last loaded snapshot']]
    .filter(([data]) => data).sort(([a], [b]) => time(b, 'checked') - time(a, 'checked') ||
      time(b, 'publishedAt') - time(a, 'publishedAt'));
  if (!options.length) throw Error(error || 'No valid snapshot');
  const [[data, origin]] = options;
  return {data, origin, cached: origin !== 'GitHub snapshot', error};
}

export const snapshotStaleMs = 3 * 3600000;

export function lastSuccessfulCheck(snapshot) {
  if (scanTimestamp(snapshot?.lastSuccess)) return snapshot.lastSuccess;
  if (snapshot?.successful > 0) return snapshot.checked;
  return (snapshot?.sources || []).map(source => source.last_success).filter(scanTimestamp)
    .reduce((latest, current) => Date.parse(current) > Date.parse(latest) || !latest ? current : latest, null);
}

export function offerSnapshotStale(snapshot, now = Date.now()) {
  const success = lastSuccessfulCheck(snapshot);
  return !success || now - Date.parse(success) > snapshotStaleMs;
}

export function lastOfferVerification(snapshot) {
  return (snapshot?.offers || []).map(item => item.verifiedAt).filter(scanTimestamp)
    .reduce((latest, current) => !latest || Date.parse(current) > Date.parse(latest) ? current : latest, null);
}

export function calendarDate(value) {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;
}

export function scanTimestamp(value) {
  return typeof value === 'string' &&
    /^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(value) &&
    calendarDate(value.slice(0, 10)) && Number.isFinite(Date.parse(value));
}

export function validSnapshot(snapshot) {
  if (snapshot?.schema !== 1 || ![undefined, 2].includes(snapshot.offerSchema) ||
      !Array.isArray(snapshot.sources) || !Array.isArray(snapshot.offers)) return false;
  // The shipped starter snapshot has no scans or records yet.
  if (snapshot.checked === null) return !snapshot.sources.length && !snapshot.offers.length;
  if (!scanTimestamp(snapshot.checked)) return false;
  if (snapshot.startedAt != null && (!scanTimestamp(snapshot.startedAt) ||
      Date.parse(snapshot.startedAt) > Date.parse(snapshot.checked))) return false;
  if (snapshot.publishedAt != null && (!scanTimestamp(snapshot.publishedAt) ||
      Date.parse(snapshot.publishedAt) < Date.parse(snapshot.checked))) return false;
  if (snapshot.lastSuccess != null && (!scanTimestamp(snapshot.lastSuccess) ||
      Date.parse(snapshot.lastSuccess) > Date.parse(snapshot.checked))) return false;

  const text = value => typeof value === 'string' && value.trim() !== '';
  const validSources = snapshot.sources.every(source => source && text(source.provider) &&
    httpsUrl(source.url) && ['index', 'page', 'feed'].includes(source.mode) &&
    (source.error == null || text(source.error)) &&
    [source.checked, source.last_success, source.changed, source.retryAfter].every(value => value == null || scanTimestamp(value)));
  if (snapshot.offerSchema === 2) {
    const failed = snapshot.sources.filter(source => source?.error).length;
    if (snapshot.failed !== failed || snapshot.successful !== snapshot.sources.length - failed) return false;
  }
  const offerText = ['provider', 'title', 'kind', 'eligibility', 'price', 'payment', 'renewal'];
  const offerStatuses = ['Active (reviewed terms)', 'Upcoming', 'Ended', 'Needs recheck', 'Unknown',
    'Account-specific', 'Existing users only', 'Ongoing benefit'];
  const regions = ['Confirmed India', 'Global (supported markets)', 'Selected markets', 'Outside India', 'Region varies'];
  const newTerms = ['plan', 'benefit', 'currency', 'region', 'cancellation', 'benefitDuration'];
  const validDate = value => value === 'Unknown' || calendarDate(value) || scanTimestamp(value);
  const ids = new Set();
  const validOffers = snapshot.offers.every(offer => {
    if (!offer || typeof offer.id !== 'string' || !/^[a-z0-9-]{1,80}$/.test(offer.id) || ids.has(offer.id)) return false;
    ids.add(offer.id);
    return offerText.every(key => text(offer[key])) &&
      (offer.access === undefined || ['free', 'purchase', 'payment-trial', 'discount'].includes(offer.access)) &&
      (offer.verification === undefined || ['verified', 'needs-recheck'].includes(offer.verification)) &&
      (offer.lifecycle === undefined || (offerStatuses.includes(offer.lifecycle) && offer.lifecycle !== 'Needs recheck')) &&
      (offer.evidenceSources === undefined || (Array.isArray(offer.evidenceSources) &&
        offer.evidenceSources.length <= 4 && offer.evidenceSources.every(httpsUrl))) &&
      regions.includes(offer.india) && offerStatuses.includes(offer.status) &&
      httpsUrl(offer.source) && httpsUrl(offer.claim) &&
      [offer.start, offer.expiry].every(value => value === 'Unknown' || calendarDate(value)) &&
      (offer.start === 'Unknown' || offer.expiry === 'Unknown' || offer.start <= offer.expiry) &&
      (offer.availability === undefined || (newTerms.every(key => text(offer[key])) &&
        ['public', 'account', 'existing', 'benefit', 'closed', 'unknown'].includes(offer.availability) &&
        [offer.claimDeadline, offer.benefitExpiry].every(validDate) && scanTimestamp(offer.verifiedAt) &&
        scanTimestamp(offer.firstSeen) && Date.parse(offer.firstSeen) <= Date.parse(offer.verifiedAt) &&
        Date.parse(offer.verifiedAt) <= Date.parse(snapshot.checked) && (offer.evidenceExcerpt === undefined ||
          (text(offer.evidenceExcerpt) && offer.evidenceExcerpt.length <= 300)) &&
        (offer.stale === undefined || typeof offer.stale === 'boolean')));
  });
  return validSources && validOffers;
}

const indiaZone = 'Asia/Kolkata';
const dateFormats = new Map();

function displayDate(instant, timeZone) {
  if (!dateFormats.has(timeZone)) {
    dateFormats.set(timeZone, new Intl.DateTimeFormat('en-GB', {
      timeZone, day: '2-digit', month: '2-digit', year: 'numeric'
    }));
  }
  return dateFormats.get(timeZone).format(instant);
}

export function formatDate(value) {
  if (calendarDate(value)) return displayDate(new Date(value), 'UTC');
  const instant = new Date(value);
  return value != null && Number.isFinite(+instant) ? displayDate(instant, indiaZone) : 'Not available';
}

export function fmt(x) {
  if (calendarDate(x)) return formatDate(x);
  if (!scanTimestamp(x)) return 'Not available';
  const {locale, timeZone} = settingsPreferences();
  return formatTimestamp(x, locale, timeZone);
}

export function fmtIST(x) {
  return calendarDate(x) ? formatDate(x) : scanTimestamp(x) ? formatTimestamp(x, 'en-IN', 'ist') : 'Not available';
}

function formatTimestamp(x, locale, timeZone) {
  const zone = timeZone === 'local' ? undefined : timeZone === 'utc' ? 'UTC' : indiaZone;
  const instant = new Date(x);
  const time = new Intl.DateTimeFormat(locale, {
    timeZone: zone,
    timeStyle: 'short'
  }).format(instant);
  return displayDate(instant, zone) + ', ' + time +
    (timeZone === 'local' ? ' (device time)' : timeZone === 'utc' ? ' UTC' : ' IST');
}
