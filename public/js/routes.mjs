export const settingsSections = {
  appearance: 'Appearance',
  sources: 'Sources',
  analytics: 'Analytics',
  alerts: 'Alerts',
  about: 'About'
};

export const hubSections = {
  watchlist: 'Watchlist', bookmarks: 'Bookmarks', subscriptions: 'Subscriptions',
  reminders: 'Reminders', data: 'Data controls'
};

const pages = new Set(['dashboard', 'offers', 'tools', 'apis', 'models', 'news', 'developer', 'my-hub', 'settings']);

export function readRoute(hash) {
  const [name, section] = hash.replace(/^#\/?/, '').split(/[/?]/, 2);
  const page = !pages.has(name) && Object.hasOwn(settingsSections, name) ? 'settings'
    : pages.has(name) ? name : 'dashboard';
  const selected = page === 'settings' ? (Object.hasOwn(settingsSections, section ?? name) ? section ?? name : 'appearance')
    : page === 'my-hub' ? (Object.hasOwn(hubSections, section) ? section : 'watchlist') : null;
  return { page, section: selected };
}

export function routeHref(page, section) {
  if (Object.hasOwn(settingsSections, page)) return `#/settings/${page}`;
  return `#/${page}${section ? `/${section}` : ''}`;
}
