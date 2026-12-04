import { formatDate, freshestSnapshot, getJSON, offerSnapshotStale, validSnapshot } from './js/data.mjs';
import { hubSections, readRoute, routeHref, routeQuery, settingsSections } from './js/routes.mjs';
import { box, icon, node } from './js/ui.mjs';
import { catalogs, catalogState, newsSnapshotKey } from './js/catalog.mjs';
import { settingsPreferenceKey, settingsPreferences, themePreference } from './js/preferences.mjs';
import { hubView } from './js/hub.mjs';
import { hubStorageKey } from './js/hub-state.mjs';
import { settingsView } from './js/settings.mjs';
import { providerMark } from './js/brand.mjs';
import { dashboardView } from './js/dashboard.mjs';
import { offersView } from './js/offers.mjs';
import { activeOffer, claimDays, claimDeadline, offerDate, offerStatus } from './js/offer-lifecycle.mjs';
import { toolsView } from './js/tools.mjs';
import { apisView } from './js/apis.mjs';
import { modelsView } from './js/models.mjs';
import { newsView } from './js/news.mjs';
import { developerView } from './js/developer.mjs';
import { openCommand } from './js/command.mjs';
import { setupSidebar } from './js/sidebar.mjs';

const $ = id => document.getElementById(id);

const categoryIcons = {
  'All offers': 'dashboard',
  'Free premium': 'gift',
  India: 'map',
  Trial: 'flask',
  'Student / partner': 'student',
  'Student/partner': 'student',
  Credits: 'key',
  Discount: 'tag',
  Referral: 'users',
  Upcoming: 'spark',
  'Expiring soon': 'clock'
};

function pillIcon(label) {
  if (categoryIcons[label]) {
    return categoryIcons[label];
  }

  if (
    label === 'Active' ||
    label === 'Reached'
  ) return 'check';

  if (label === 'Expired') return 'ban';

  if (
    label === 'Error' ||
    label === 'Needs recheck'
  ) return 'alert';

  if (
    label === 'Unchecked' ||
    label === 'Unknown'
  ) return 'help';

  return null;
}

function decorateFooter() {
  const f = $('repo-footer');

  f.replaceChildren(
    icon('github'),
    document.createTextNode('GitHub'),
    icon('arrow')
  );
}

/* ========================================
   APPLICATION STATE
======================================== */

let latest = null;
let config = null;
let loadError = '';
let origin = '';
let busy = false;
let theme = 'light';
let themeMode = 'light';
const preferredTheme = matchMedia('(prefers-color-scheme: dark)');
const weekday = new Intl.DateTimeFormat('en-IN', {weekday: 'long', timeZone: 'Asia/Kolkata'});
let renderedHash;
function repoUrl(path = '') {
  return config &&
    /^[\w.-]+\/[\w.-]+$/.test(config.repository)
    ? `https://github.com/${config.repository}${path}`
    : 'https://github.com/DhruvPatel011/AI-Offers-Monitoring' + path;
}

/* ========================================
   DATE AND STATUS UTILITIES
======================================== */

function day() {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).formatToParts(new Date())
      .map(x => [x.type, x.value])
  );

  return `${p.year}-${p.month}-${p.day}`;
}

function status(o) {
  const value = offerStatus(o, day());
  return !o.verifiedAt && value !== 'Ended' && offerSnapshotStale(latest) ? 'Needs recheck' : value;
}

function active(o) {
  return status(o) === activeOffer;
}

function expiring(o) {
  const d = claimDays(o, day());

  return active(o) &&
    d !== null &&
    d >= 0 &&
    d <= 7;
}

function expiry(o) {
  const n = claimDays(o, day());
  const deadline = offerDate(claimDeadline(o));

  return n === null
    ? deadline
    : deadline + (
      status(o) === 'Ended' || n < 0
        ? ' · Expired'
        : n === 0
          ? ' · Today'
          : ` · ${n}d`
    );
}

function pill(label, type = '') {
  const p = node('span', `pill ${type}`);
  const i = pillIcon(label);

  if (i) p.append(icon(i));

  p.append(document.createTextNode(label));

  return p;
}

function statusPill(o) {
  const s = status(o);
  return pill(
    s === activeOffer
      ? (expiring(o) ? 'Expiring soon' : 'Active')
      : s === 'Ended' ? 'Expired' : s,
    active(o)
      ? 'good'
      : s === 'Ended'
        ? 'bad'
        : s === 'Upcoming'
          ? 'blue'
          : 'warn'
  );
}

function provider(name, mark = providerMark(name)) {
  return box(
    'provider',
    mark,
    node('span', '', name || 'Unknown')
  );
}

function updateHeader() {
  const currentDay = day();
  $('header-date').dateTime = currentDay;
  $('header-weekday').textContent = weekday.format(new Date(currentDay));
  $('header-day').textContent = formatDate(currentDay);
  const label = busy ? 'Refreshing…' : 'Refresh data';
  $('refresh-label').textContent = label;
  $('refresh-data').setAttribute('aria-label', label);
  $('refresh-data').setAttribute('aria-disabled', String(busy));
}

function dashboard() {
  return dashboardView({config, latest, busy, loadError, active, expiry, today: day()});
}

function applyTheme(mode, persist = false) {
  themeMode = mode;
  const value = mode === 'system' ? (preferredTheme.matches ? 'dark' : 'light') : mode;
  theme = value;

  document.documentElement.dataset.theme = value;
  document.querySelector('meta[name="theme-color"]').content = value === 'dark' ? '#151515' : '#fafafa';

  let saved = true;
  if (persist) {
    try { localStorage.setItem('aow-theme', mode); } catch { saved = false; }
  }
  for (const radio of document.querySelectorAll('input[name="settings-theme"]')) radio.checked = radio.value === mode;

  $('theme').replaceChildren(
    icon(value === 'dark' ? 'moon' : 'sun')
  );

  $('theme').setAttribute(
    'aria-label',
    `Switch to ${value === 'dark' ? 'light' : 'dark'} theme`
  );
  $('theme').title = $('theme').getAttribute('aria-label');
  return saved;
}

function applyDisplay() {
  const {density, reduceMotion} = settingsPreferences();
  document.documentElement.dataset.density = density;
  document.documentElement.dataset.reduceMotion = String(reduceMotion);
}

function activeRoute() {
  return readRoute(location.hash || routeHref(settingsPreferences().start));
}

function render() {
  const { page: p, section: selected } = activeRoute();
  const routeChanged = renderedHash !== location.hash;
  renderedHash = location.hash;
  const query = routeQuery(renderedHash);

  sidebar.setActive(p);
  updateHeader();

  const views = {
    dashboard,
    offers: () => offersView({latest, config, busy, loadError, origin, hash: renderedHash, routeChanged,
      today: day(), retry: () => refresh(true), status, expiry, expiring, provider, statusPill}),
    tools: () => toolsView({latest, config, active, query, hash: renderedHash, routeChanged}),
    apis: () => apisView({config, query, hash: renderedHash, routeChanged}),
    models: () => modelsView({config, query, hash: renderedHash, routeChanged, today: day()}),
    news: () => newsView({config, query, hash: renderedHash, getOffers: () => latest, today: day()}),
    developer: () => developerView({config, query, hash: renderedHash, getOffers: () => latest}),
    'my-hub': section => hubView(section, {getLatest: () => latest, getConfig: () => config, getToday: () => day()}),
    settings: section => settingsView(section, {latest, config, origin, loadError, busy, repoUrl,
      today: day(), setTheme: mode => applyTheme(mode, true)})
  };

  $('view').replaceChildren(views[p](selected));

  $('repo-footer').href = repoUrl();

  document.title =
    `${selected ? (p === 'my-hub' ? 'My Hub · ' + hubSections[selected] : settingsSections[selected]) : catalogs[p]?.title || p[0].toUpperCase() + p.slice(1)} | AI Offers Monitoring`;
}

/* ========================================
   CLOUD DATA FETCHING
======================================== */

async function refresh(forceCatalogs = false) {
  if (busy) return;

  const previousNewsSource = newsSnapshotKey(config);
  busy = true;

  updateHeader();

  let configError;
  try {
    const c = await getJSON('config.json');

    if (
      typeof c?.repository !== 'string' || typeof c.branch !== 'string' ||
      !/^[-\w.]+\/[-\w.]+$/.test(c.repository) ||
      !/^[-\w.]+$/.test(c.branch)
    ) {
      throw Error(
        'Invalid repository configuration'
      );
    }

    config = c;
  } catch (error) {
    configError = error.message;
  }

  try {
    const snapshot = await freshestSnapshot('data.json', config, validSnapshot, latest, forceCatalogs);
    latest = snapshot.data;
    origin = snapshot.origin;
    const error = snapshot.error || configError;
    loadError = error ? `Cloud refresh failed (${error}).` : '';
  } catch (e) {
    loadError = navigator.onLine === false
      ? 'You’re offline. Reconnect to refresh the snapshot.'
      : `Cloud data unavailable (${e.message}). Check repository configuration and Actions status.`;

  } finally {
    busy = false;
    updateHeader();
    if (forceCatalogs) {
      for (const key of Object.keys(catalogs)) catalogState(key, config, true);
    }
    document.querySelector('.command-palette[open]')?.dispatchEvent(new Event('snapshotchange'));

    const currentRoute = activeRoute();
    if (currentRoute.page === 'news' && newsSnapshotKey(config) === previousNewsSource) {
      $('view').firstElementChild?.dispatchEvent(new Event('snapshotchange'));
      return;
    }
    if (currentRoute.page === 'my-hub') {
      $('view').querySelector('.hub-workspace')?.dispatchEvent(new Event('hub-refresh'));
      return;
    }
    if ((currentRoute.page === 'settings' && ['general', 'appearance', 'privacy', 'about'].includes(currentRoute.section)) ||
        currentRoute.page === 'developer') {
      return;
    }

    const focused = document.activeElement;
    const focusKey = focused?.dataset?.focusKey;
    const selection = focused instanceof HTMLInputElement && focused.type === 'search'
      ? [focused.selectionStart, focused.selectionEnd, focused.selectionDirection]
      : null;
    render();

    if (focused && !focused.isConnected) {
      const replacement = focusKey
        ? [...document.querySelectorAll('[data-focus-key]')].find(node => node.dataset.focusKey === focusKey)
        : $(focused.id);
      const target = replacement || $('source-search') || $('offer-search') || $('catalog-search');
      target?.focus({ preventScroll: true });
      if (selection && replacement instanceof HTMLInputElement) replacement.setSelectionRange(...selection);
    }
  }
}

/* ========================================
   QUICK SEARCH AND EVENTS
======================================== */

function quickSearch(event) {
  const trigger = $('quick');
  const opener = sidebar.closeDrawer() ? $('mobile-menu') : event?.type === 'click' ? trigger : document.activeElement;
  openCommand(trigger, () => ({config, latest, busy, loadError}), opener);
}

window.addEventListener('hashchange', () => {
  if (location.hash !== renderedHash) {
    const fromNavigation = document.activeElement?.closest('.settings-sidebar') || document.activeElement === $('mobile-menu');
    for (const dialog of document.querySelectorAll('dialog[open]')) dialog.close();
    render();
    if (fromNavigation) {
      const heading = $('view').querySelector('h1');
      if (heading) {
        heading.tabIndex = -1;
        heading.focus({preventScroll: true});
      }
    }
    window.scrollTo(0, 0);
  }
});

window.addEventListener('settings-preferences', applyDisplay);
window.addEventListener('storage', event => {
  if (event.key === 'aow-theme' || event.key === null) applyTheme(themePreference());
  if (event.key === settingsPreferenceKey || event.key === null) {
    applyDisplay();
    if (activeRoute().page === 'settings' && !document.querySelector('dialog[open]')) render();
  }
  if (event.key !== hubStorageKey && event.key !== null) return;
  const current = location.hash;
  const {page, section} = activeRoute();
  if (page === 'my-hub') {
    $('view').querySelector('.hub-workspace')?.dispatchEvent(new Event('hub-refresh'));
    return;
  }
  if (page === 'settings') {
    if (section === 'privacy') $('view').querySelector('.settings-content > .settings-stack')?.dispatchEvent(new Event('settings-storage'));
    if (section === 'notifications') render();
    return;
  }
  const dialog = document.querySelector('dialog[open]');
  if (dialog) {
    if (dialog.dataset.hubSyncPending) return;
    dialog.dataset.hubSyncPending = 'true';
    dialog.addEventListener('close', () => {if (location.hash === current) render();}, {once:true});
  } else render();
});

document.querySelector('.skip').addEventListener('click', event => {
  event.preventDefault();
  $('main').focus({ preventScroll: true });
  $('main').scrollIntoView();
});

$('theme').addEventListener('click', () => {
  applyTheme(
    theme === 'light'
      ? 'dark'
      : 'light', true
  );
});

preferredTheme.addEventListener('change', () => {
  if (themeMode === 'system') applyTheme(themeMode);
});

$('quick').addEventListener(
  'click',
  quickSearch
);
$('refresh-data').addEventListener('click', () => refresh(true));

document.addEventListener('keydown', e => {
  if (
    (e.ctrlKey || e.metaKey) &&
    e.key.toLowerCase() === 'k'
  ) {
    e.preventDefault();
    quickSearch();
  }
});

for (
  const i of document.querySelectorAll('[data-icon]')
) {
  i.replaceChildren(
    icon(i.dataset.icon)
  );
}

/* ========================================
   INITIALIZATION
======================================== */

const sidebar = setupSidebar();
decorateFooter();
applyTheme(themePreference());
applyDisplay();
refresh();
render();

// Refresh cloud snapshot every 5 minutes.
setInterval(refresh, 300000);
