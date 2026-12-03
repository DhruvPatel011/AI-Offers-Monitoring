export const settingsSections = {
  general: 'General',
  appearance: 'Appearance',
  notifications: 'Notifications',
  privacy: 'Privacy & Data',
  sources: 'Sources',
  analytics: 'Analytics',
  automation: 'Automation',
  'service-status': 'Service Status',
  'alert-delivery': 'Alert Delivery',
  about: 'About'
};

export const hubSections = {
  overview: 'Overview', watchlist: 'Watchlist', bookmarks: 'Bookmarks', subscriptions: 'Subscriptions',
  reminders: 'Calendar', data: 'Workspace settings'
};
const hubAliases = new Map([['calendar', 'reminders']]);
const settingsAliases = new Map([['alerts', 'alert-delivery'], ['privacy-data', 'privacy']]);

const pages = new Set(['dashboard', 'offers', 'tools', 'apis', 'models', 'news', 'developer', 'my-hub', 'settings']);
const recordParams = new Map([['offers', 'offer'], ['tools', 'tool'], ['apis', 'api'],
  ['models', 'model'], ['news', 'article'], ['developer', 'resource']]);

export function recordHref(group, id) {
  const field = recordParams.get(group);
  return field ? `${routeHref(group)}?${new URLSearchParams({[field]: id})}` : routeHref('dashboard');
}

export function readRoute(hash) {
  const [name, section] = hash.replace(/^#\/?/, '').split(/[/?]/, 2);
  if (name === 'my-hub' && ['data', 'settings'].includes(section)) return {page: 'settings', section: 'privacy'};
  const page = !pages.has(name) && (Object.hasOwn(settingsSections, name) || settingsAliases.has(name)) ? 'settings'
    : pages.has(name) ? name : 'dashboard';
  const key = settingsAliases.get(section ?? name) ?? section ?? name;
  const selected = page === 'settings' ? (Object.hasOwn(settingsSections, key) ? key : 'general')
    : page === 'my-hub' ? (hubAliases.get(section) || (Object.hasOwn(hubSections, section) ? section : 'overview')) : null;
  return { page, section: selected };
}

export function routeHref(page, section) {
  if (page === 'my-hub' && ['data', 'settings'].includes(section)) return '#/settings/privacy';
  if (settingsAliases.has(page)) return `#/settings/${settingsAliases.get(page)}`;
  if (page === 'settings' && settingsAliases.has(section)) return `#/settings/${settingsAliases.get(section)}`;
  if (Object.hasOwn(settingsSections, page)) return `#/settings/${page}`;
  return `#/${page}${section ? `/${section}` : ''}`;
}

export function routeQuery(hash) {
  const start = hash.indexOf('?');
  return start < 0 ? '' : new URLSearchParams(hash.slice(start + 1)).get('q')?.trim().slice(0, 250) || '';
}

export function searchHref(page, query) {
  return `${routeHref(page)}?${new URLSearchParams({q: query})}`;
}
