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

export async function readPublished(path, config) {
  if (config && config.repository !== 'OWNER/REPO') {
    try {
      return await getJSON(`https://raw.githubusercontent.com/${config.repository}/${config.branch}/public/${path}`);
    } catch (error) {
      if (error.message !== 'HTTP 404') throw error;
    }
  }
  return getJSON(path);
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
  if (snapshot?.schema !== 1 || !Array.isArray(snapshot.sources) || !Array.isArray(snapshot.offers)) return false;
  // The shipped starter snapshot has no scans or records yet.
  if (snapshot.checked === null) return !snapshot.sources.length && !snapshot.offers.length;
  if (!scanTimestamp(snapshot.checked)) return false;

  const text = value => typeof value === 'string' && value.trim() !== '';
  const validSources = snapshot.sources.every(source => source && text(source.provider) &&
    httpsUrl(source.url) && ['index', 'page'].includes(source.mode) &&
    (source.error == null || text(source.error)) &&
    [source.checked, source.last_success, source.changed].every(value => value == null || scanTimestamp(value)));
  const offerText = ['id', 'provider', 'title', 'kind', 'eligibility', 'price', 'payment', 'renewal'];
  const offerStatuses = ['Active (reviewed terms)', 'Upcoming', 'Ended', 'Needs recheck', 'Unknown'];
  const validOffers = snapshot.offers.every(offer => offer && offerText.every(key => text(offer[key])) &&
    offer.india === 'Confirmed India' && offerStatuses.includes(offer.status) &&
    httpsUrl(offer.source) && httpsUrl(offer.claim) &&
    [offer.start, offer.expiry].every(value => value === 'Unknown' || calendarDate(value)) &&
    (offer.start === 'Unknown' || offer.expiry === 'Unknown' || offer.start <= offer.expiry));
  return validSources && validOffers;
}

export function fmt(x) {
  if (!x || !Number.isFinite(Date.parse(x))) {
    return 'Not available';
  }

  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    dateStyle: 'medium',
    timeStyle: 'short'
  }).format(new Date(x)) + ' IST';
}
