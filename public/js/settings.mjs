import { catalogState } from './catalog.mjs';
import { fmt } from './data.mjs';
import { downloadText } from './download.mjs';
import { confirmDrawer, fileChooser, internal } from './hub-controls.mjs';
import { followingUpdates } from './hub-library.mjs';
import { blankHub, bookmarkGroups, dayNumber, inspectHubStorage, loadHub, storeHub, validateHub, workspaceEvents } from './hub-state.mjs';
import { monitoringView } from './monitoring.mjs';
import { localeOptions, saveSetting, settingsPreferences, startOptions, themePreference, timeOptions } from './preferences.mjs';
import { routeHref, settingsSections } from './routes.mjs';
import { analyticsSettings, freshness, sourceSettings, titledSection } from './settings-monitoring.mjs';
import { box, button, empty, icon, link, node } from './ui.mjs';

const groups = [
  ['Preferences', [['general', 'sliders'], ['appearance', 'sun'], ['notifications', 'bell'], ['privacy', 'shield']]],
  ['System', [['sources', 'layers'], ['analytics', 'chart'], ['automation', 'git'], ['service-status', 'globe'], ['alert-delivery', 'inbox']]],
  ['', [['about', 'help']]]
];
const descriptions = {
  general: 'Choose where the app opens and how dates and times are displayed.',
  appearance: 'Set the theme, spacing, and motion for this browser.',
  notifications: 'Manage the reminders and followed-provider updates shown here while you use the app.',
  privacy: 'Back up, restore, or clear your private My Hub workspace.',
  sources: 'Inspect the latest recorded checks of official sources and partner pages.',
  analytics: 'Review source reachability, recorded scan trends, and pricing changes.',
  automation: 'Review schedules, publication, and offer verification policies.',
  'service-status': 'Read incident reports from the official GitHub and Cloudflare status feeds.',
  'alert-delivery': 'Inspect sanitized Discord webhook outcomes recorded by the cloud workflow.',
  about: 'About this project and its published data.'
};
const bookmarkCount = state => bookmarkGroups.reduce((total, group) => total + state.saved[group].length, 0);

function navigation(active) {
  const nav = node('nav', 'settings-nav');
  nav.setAttribute('aria-label', 'Settings sections');
  for (const [title, entries] of groups) {
    const block = box('settings-nav-group');
    if (title) block.append(node('p', 'settings-nav-label', title));
    for (const [key, glyph] of entries) {
      const anchor = node('a', 'settings-nav-link');
      anchor.href = routeHref('settings', key);
      anchor.dataset.focusKey = 'settings:' + key;
      anchor.append(icon(glyph), node('span', '', settingsSections[key]));
      if (key === active) anchor.setAttribute('aria-current', 'page');
      block.append(anchor);
    }
    nav.append(block);
  }
  const wide = box('settings-wide-nav', nav);
  const narrow = node('details', 'settings-mobile-nav');
  const summary = node('summary');
  summary.setAttribute('aria-label', 'Settings sections · ' + settingsSections[active]);
  summary.append(box('settings-mobile-label', icon('settings'), node('span', '', settingsSections[active])), icon('chevron-down'));
  const mobileNav = nav.cloneNode(true);
  mobileNav.querySelectorAll('a').forEach(anchor => {
    if (anchor.hasAttribute('aria-current')) anchor.addEventListener('click', () => {
      narrow.open = false;
      summary.focus();
    });
  });
  narrow.append(summary, mobileNav);
  return nodeAside(wide, narrow);
}

function nodeAside(wide, narrow) {
  const aside = node('aside', 'settings-sidebar');
  aside.append(box('settings-sidebar-title', icon('settings'), node('span', '', 'Settings & Monitoring')), wide, narrow);
  return aside;
}

function feedback() {
  const message = node('p', 'settings-feedback');
  message.setAttribute('role', 'status');
  return message;
}

function preferenceRow(label, description, input) {
  const title = node('label', '', label);
  title.htmlFor = input.id;
  const hint = node('p', 'muted', description);
  hint.id = input.id + '-hint';
  input.setAttribute('aria-describedby', hint.id);
  return box('settings-pref-row', box('', title, hint), input);
}

function choice(label, description, key, options, message) {
  const select = node('select', 'settings-select');
  select.id = 'setting-' + key;
  select.name = key;
  for (const [value, title] of Object.entries(options)) {
    const option = node('option', '', title);
    option.value = value;
    select.append(option);
  }
  select.value = settingsPreferences()[key];
  select.addEventListener('change', () => {
    if (saveSetting(key, select.value)) message.textContent = 'Saved in this browser.';
    else {
      select.value = settingsPreferences()[key];
      message.textContent = 'Browser storage is unavailable. Your previous preference is still in use.';
    }
  });
  return preferenceRow(label, description, select);
}

function toggle(label, description, key, message, change = () => {}) {
  const input = node('input', 'settings-switch');
  input.type = 'checkbox';
  input.setAttribute('role', 'switch');
  input.id = 'setting-' + key;
  input.name = key;
  input.checked = settingsPreferences()[key];
  input.addEventListener('change', () => {
    if (saveSetting(key, input.checked)) {
      message.textContent = 'Saved in this browser.';
      change();
    } else {
      input.checked = settingsPreferences()[key];
      message.textContent = 'Browser storage is unavailable. Your previous preference is still in use.';
    }
  });
  return preferenceRow(label, description, input);
}

function general() {
  const message = feedback();
  return box('settings-stack',
    titledSection('Start page', box('settings-rows',
      choice('Default view', 'Used when opening the site without a page link.', 'start', startOptions, message))),
    titledSection('Regional format', box('settings-rows',
      choice('Time and number format', 'Dates display as DD/MM/YYYY. This setting formats times and statistics.', 'locale', localeOptions, message),
      choice('Display time zone', 'Applies to recorded timestamps. Offer dates and personal calendar days keep their original dates.', 'timeZone', timeOptions, message))),
    message);
}

function themePreview(mode) {
  const preview = box('settings-theme-preview theme-preview-' + mode);
  preview.setAttribute('aria-hidden', 'true');
  for (const variant of mode === 'system' ? ['light', 'dark'] : [mode]) {
    const scheme = box('settings-preview-window preview-' + variant,
      box('settings-preview-top', node('i'), node('i'), node('i')),
      box('settings-preview-body', box('settings-preview-side', node('i'), node('i'), node('i')),
        box('settings-preview-main', node('i'), node('i'), box('settings-preview-panels', node('i'), node('i')))));
    preview.append(scheme);
  }
  return preview;
}

function appearance({setTheme}) {
  const message = feedback();
  const field = node('fieldset','settings-theme-picker');
  field.append(node('legend', 'settings-sr', 'Color theme'));
  for (const [mode, title, glyph] of [['light','Light','sun'], ['dark','Dark','moon'], ['system','System','sliders']]) {
    const control = node('input','settings-theme-radio');
    control.type = 'radio';
    control.name = 'settings-theme';
    control.value = mode;
    control.checked = themePreference() === mode;
    control.addEventListener('change', () => {
      message.textContent = setTheme(mode) ? 'Saved in this browser.' : 'Theme changed for this session. Browser storage is unavailable.';
    });
    const label = node('label','settings-theme-card');
    label.append(control, themePreview(mode), box('settings-theme-label', icon(glyph), node('span','',title), node('span','settings-radio-dot')));
    field.append(label);
  }
  return box('settings-stack',
    titledSection('Color theme', field, 'System follows your device appearance.'),
    titledSection('Display and motion', box('settings-rows',
      choice('Display density', 'Compact uses tighter spacing in settings and data tables.', 'density', {comfortable:'Comfortable',compact:'Compact'}, message),
      toggle('Reduce motion', 'Limit interface motion even when the device allows animations.', 'reduceMotion', message))),
    message);
}

function notifications(context) {
  const message = feedback();
  const notices = box('settings-notice-list');
  let request = 0;
  function load() {
    const id = ++request;
    const preferences = settingsPreferences();
    const state = loadHub();
    const end = new Date((dayNumber(context.today) + 7) * 86400000).toISOString().slice(0,10);
    const deadlines = preferences.reminders ? workspaceEvents(state, context.today, end)
      .filter(item => item.date >= context.today && item.date <= end) : [];
    const reminder = box('settings-notice-row', icon('clock'), box('', node('strong', '', 'Upcoming reminders'),
      node('p','muted', preferences.reminders ? `${deadlines.length} due through ${end}` : 'Hidden by your preference.')),
      internal('My Hub calendar', routeHref('my-hub', 'reminders')));
    const text = node('p','muted',!preferences.followed ? 'Hidden by your preference.' :
      !state.watches.length ? 'Follow providers or resources in My Hub to see updates here.' : 'Loading published updates…');
    const updates = box('settings-notice-row', icon('news'), box('', node('strong', '', 'Followed-provider updates'), text),
      internal('My Hub watchlist', routeHref('my-hub', 'watchlist')));
    notices.replaceChildren(reminder, updates);
    if (!preferences.followed || !state.watches.length) return;
    const markets = new Set(['news', ...state.watches.map(watch => watch.group).filter(group => ['tools','apis','models'].includes(group))]);
    const catalogs = [...markets].map(group => [group, catalogState(group, context.config)]);
    Promise.all(catalogs.map(([, source]) => source.pending)).then(() => {
      if (id !== request || !notices.isConnected) return;
      const news = catalogs.find(([group]) => group === 'news')[1];
      if (!news.data) {
        text.textContent = 'Published news is unavailable.';
        return;
      }
      const data = Object.fromEntries(catalogs.filter(([, source]) => source.data).map(([group, source]) => [group, source.data.records]));
      const recent = followingUpdates(state, data, context.today);
      text.textContent = recent.length ? `Latest published update · ${recent[0].item.title}` : 'No matching updates in the available feed.';
      if (news.error) text.append(' Showing the last available publication.');
    });
  }
  load();
  return box('settings-stack', titledSection('In-app preferences', box('settings-rows',
    toggle('Upcoming reminders', 'Show upcoming local renewals, trials, and reminders in this section.', 'reminders', message, load),
    toggle('Followed-provider updates', 'Show official news that matches your My Hub follows.', 'followed', message, load))),
    message, titledSection('Personal activity', notices),
    internal('Global Discord delivery', routeHref('settings', 'alert-delivery'), 'settings-text-link', 'arrow-right'));
}

function privacy() {
  const message = feedback();
  const summary = node('p');
  const totals = node('p','muted');
  const exportAction = button('Download JSON backup', () =>
    downloadText('ai-hub-backup.json', JSON.stringify(loadHub()), 'application/json'), 'download');
  function update() {
    const information = inspectHubStorage();
    const state = loadHub();
    exportAction.disabled = ['invalid', 'blocked'].includes(information.status);
    summary.textContent = information.status === 'invalid' ? 'Stored data could not be validated. Restore a valid backup or clear the workspace.' :
      information.status === 'blocked' ? 'Browser storage is unavailable.' :
        information.bytes ? `${new Intl.NumberFormat(settingsPreferences().locale).format(information.bytes)} bytes stored in this browser.` :
          bookmarkCount(state) ? 'Bookmarks from the earlier storage format are available.' : 'The workspace has no stored data yet.';
    totals.textContent = exportAction.disabled ? '' : `${bookmarkCount(state)} bookmarks · ${state.watches.length} follows · ${state.subscriptions.length} subscriptions · ${state.payments.length} payments · ${state.calendar.length} reminders`;
  }
  function restore(data, label) {
    if (!storeHub(data, {replaceInvalid:true})) return 'Could not save. Check browser storage or the workspace size.';
    message.textContent = label;
    update();
    return '';
  }
  const restoreAction = fileChooser('Restore JSON backup', '.json,application/json', (text, trigger) => {
    const data = validateHub(JSON.parse(text));
    if (!data) { message.textContent = 'Invalid My Hub backup.'; return; }
    confirmDrawer('Restore this workspace backup?',
      `${bookmarkCount(data)} bookmarks · ${data.subscriptions.length} subscriptions · ${data.calendar.length} reminders. Restoring will replace the workspace in this browser.`,
      'Replace workspace data', trigger, () => restore(data, 'Backup restored.'));
  }, error => { message.textContent = error; });
  const clear = button('Clear workspace data', () => confirmDrawer('Clear this workspace?',
    'This deletes My Hub bookmarks, follows, collections, notes, subscriptions, payments, budgets, and reminders from this browser.',
    'Clear all workspace data', clear, () => restore(blankHub(), 'Workspace data cleared.')), 'alert');
  clear.dataset.focusKey = 'hub-clear';
  const view = box('settings-stack',
    titledSection('Workspace storage',box('settings-panel-body', summary, totals), 'Personal workspace data stays in this browser.'),
    titledSection('Backup and restore', box('settings-panel-body settings-actions', exportAction, restoreAction),
      'JSON backups include personal workspace records. Keep downloaded copies private. Current and legacy backups are supported.'),
    titledSection('Clear local data', box('settings-panel-body', clear), 'Remove the workspace from this browser. Display preferences are kept.'),
    message);
  view.addEventListener('settings-storage', update);
  update();
  return view;
}

function automation({config, repoUrl}) {
  const details = node('dl','settings-policy-list');
  for (const [title, body] of [
    ['Schedule', 'Hourly at minute 30 UTC (on the hour in India). GitHub Actions can delay scheduled runs.'],
    ['Publication', 'The hosted workflow tests the scanner, then publishes validated public snapshots to the default branch. Refresh reloads published data.'],
    ['Offer verification', 'Sources can reveal changed pages and candidate links. India availability and offer terms require human review and matching official evidence.'],
    ['Duplicate prevention', 'Stable offer versions are claimed before a Discord attempt. A failed or unknown attempt receives no automatic resend.']
  ]) details.append(node('dt','',title),node('dd','muted',body));
  return box('settings-stack',
    titledSection('Scanner workflow', box('settings-panel-body', details, box('settings-actions',
      link('GitHub Actions', repoUrl('/actions/workflows/scan.yml'), 'btn primary', 'arrow'),
      link('Scan configuration', repoUrl('/blob/' + (config?.branch || 'main') + '/.github/workflows/scan.yml'), 'btn', 'arrow'),
      link('Vercel dashboard', 'https://vercel.com/dashboard', 'btn', 'arrow')))),
    titledSection('Latest recorded collection', box('settings-panel-body', monitoringView('automation', config))));
}

function delivery({config, latest, repoUrl}) {
  return box('settings-stack',
    titledSection('Delivery records', box('settings-panel-body', monitoringView('delivery', config, latest?.offers))),
    titledSection('Discord configuration', box('settings-panel-body', box('settings-actions',
      link('Workflow runs', repoUrl('/actions/workflows/scan.yml'),'btn','arrow'),
      link('Repository secrets', repoUrl('/settings/secrets/actions'),'btn','arrow'))),
    'Authorized maintainers manage the optional webhook in GitHub. The public snapshot records attempt outcomes when available.'));
}

export function settingsView(active, context) {
  const heading = node('h1', '', settingsSections[active]);
  heading.tabIndex = -1;
  const system = groups[1][1].some(([key]) => key === active);
  const header = box('settings-content-head', box('', heading, node('p', 'muted', descriptions[active])),
    ...(system ? [context.refreshButton()] : []));
  const views = {general, appearance, notifications, privacy, sources:sourceSettings, analytics:analyticsSettings, automation,
    'service-status': ({config}) => titledSection('Reported incidents', box('settings-panel-body', monitoringView('incidents', config))),
    'alert-delivery': delivery,
    about: ({repoUrl}) => titledSection('AI Offers Monitoring', box('settings-panel-body',
      node('p','muted','An independent, India-first AI discovery hub. Published data comes from reviewed official sources and scheduled collection on a free-tier setup.'),
      box('settings-actions', link('Project on GitHub',repoUrl(),'btn','arrow'),
        link('Data and methodology', repoUrl('#verification-and-limitations'), 'btn','arrow'))))
  };
  const content = box('settings-content', header,
    ...(system && ['sources', 'analytics', 'automation'].includes(active) ? [freshness(context)] : []),
    views[active](context));
  return box('settings-center', navigation(active), content);
}
