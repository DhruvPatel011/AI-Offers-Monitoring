import { recordMark } from './brand.mjs';
import { catalogs, catalogSearchText, catalogState } from './catalog.mjs';
import { recordHref, routeHref } from './routes.mjs';
import { box, button, icon, node } from './ui.mjs';

export const moduleIcons = {
  dashboard: 'dashboard', news: 'news', tools: 'layers', apis: 'key', models: 'cpu',
  offers: 'gift', developer: 'git', 'my-hub': 'inbox', settings: 'settings'
};

const modules = [
  ['dashboard', 'Dashboard'], ['news', 'News'], ['tools', 'Tools'], ['apis', 'APIs'], ['models', 'Models'],
  ['offers', 'Offers'], ['developer', 'Developer'], ['my-hub', 'My Hub'], ['settings', 'Settings']
];

export function searchRank(item, query, text) {
  const title = item.title.toLowerCase();
  if (title === query) return 0;
  if (title.startsWith(query)) return 1;
  if (title.includes(query)) return 2;
  if (item.provider.toLowerCase().includes(query)) return 3;
  return text.includes(query) ? 4 : Infinity;
}

export function openCommand(trigger, getSnapshot, opener = document.activeElement) {
  const current = document.querySelector('.command-palette[open]');
  if (current) {
    current.querySelector('input').focus();
    return;
  }
  const dialog = node('dialog', 'command-palette');
  const title = node('h2', 'sr-only', 'Search AI Hub');
  title.id = 'command-title';
  dialog.setAttribute('aria-labelledby', title.id);
  const field = node('input');
  field.type = 'search';
  field.placeholder = 'Search tools, news, models…';
  field.setAttribute('aria-label', 'Search AI Hub');
  field.maxLength = 250;
  const dismiss = button('Close search', () => dialog.close(), 'close');
  dismiss.className = 'quiet command-close';
  dismiss.title = 'Close search (Esc)';
  dismiss.lastChild.textContent = '';
  dismiss.setAttribute('aria-label', 'Close search');
  const results = box('command-results');
  const status = node('p', 'sr-only');
  status.setAttribute('role', 'status');
  const footer = box('command-footer', node('span', '', '↑ ↓ Navigate'), node('span', '', 'Enter Open'), node('span', '', 'Esc Close'));
  dialog.append(title, box('command-field', icon('search'), field, dismiss), status, results, footer);
  document.body.append(dialog);
  dialog.showModal();
  field.focus();

  function row(group, title, description, href, item) {
    const a = node('a', 'command-result');
    a.href = href;
    a.append(item ? recordMark(group, item) : icon(moduleIcons[group]), box('dash-row-copy', node('span', 'dash-row-title', title),
      description ? node('span', 'dash-row-meta', description) : ''), icon('arrow-right'));
    a.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      dialog.close();
    });
    return a;
  }

  const pending = new Set();
  function update() {
    if (!dialog.open) return;
    const {config, latest, busy, loadError} = getSnapshot();
    const query = field.value.trim().toLowerCase();
    const focusedHref = results.contains(document.activeElement) ? document.activeElement.getAttribute('href') : null;
    const groups = [];
    const pages = modules.filter(([, title]) => title.toLowerCase().includes(query));
    if (pages.length) groups.push(['Pages', pages.map(([key, title]) => row(key, title, '', routeHref(key))), -1]);
    let loading = false;
    let limited = false;
    if (query) {
      for (const [key, title] of modules) {
        if (key !== 'offers' && !Object.hasOwn(catalogs, key)) continue;
        const state = key === 'offers' ? null : catalogState(key, config);
        const records = key === 'offers' ? latest?.offers : state.data?.records;
        if (state?.pending && !pending.has(state.pending)) {
          pending.add(state.pending);
          state.pending.then(update);
        }
        loading ||= Boolean(state?.pending || (key === 'offers' && busy));
        limited ||= Boolean(state?.error || state?.data?.feeds?.some(feed => feed.error) ||
          (key === 'offers' && (loadError || !latest) && !busy));
        const matches = (records || []).map(item => [item, searchRank(item, query, key === 'offers' ?
          Object.values(item).join(' ').toLowerCase() : catalogSearchText(item))])
          .filter(([, rank]) => Number.isFinite(rank)).sort((a, b) => a[1] - b[1]).slice(0, 4);
        if (matches.length) groups.push([title, matches.map(([item]) =>
          row(key, item.title, item.provider, recordHref(key, item.id), item)), matches[0][1]]);
      }
    }
    const nodes = groups.sort((a, b) => a[2] - b[2])
      .map(([label, entries]) => box('command-group', node('h3', '', label), ...entries));
    const count = groups.reduce((sum, [, entries]) => sum + entries.length, 0);
    const message = loading ? 'Searching published records…' : limited ? 'Some published data is unavailable or could not refresh.'
      : !count ? 'No matches. Try a title, provider or category.' : '';
    results.replaceChildren(...nodes, ...(message ? [node('p', 'dash-empty', message)] : []));
    status.textContent = [`${count} ${count === 1 ? 'result' : 'results'} shown.`, message].filter(Boolean).join(' ');
    if (focusedHref) ([...results.querySelectorAll('a')].find(a => a.getAttribute('href') === focusedHref) || field).focus();
  }

  field.addEventListener('input', update);
  dialog.addEventListener('snapshotchange', update);
  dialog.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      event.preventDefault();
      dialog.close();
      return;
    }
    const rows = [...results.querySelectorAll('a')];
    if (!rows.length) return;
    if (event.key === 'Enter' && event.target === field && !event.isComposing) {
      event.preventDefault();
      rows[0].click();
    }
    if (!['ArrowDown', 'ArrowUp'].includes(event.key)) return;
    event.preventDefault();
    const current = rows.indexOf(document.activeElement);
    const next = current < 0 ? (event.key === 'ArrowDown' ? 0 : rows.length - 1) : current + (event.key === 'ArrowDown' ? 1 : -1);
    (rows[next] || field).focus();
  });
  dialog.addEventListener('close', () => {
    dialog.remove();
    (opener?.isConnected && opener !== document.body ? opener : trigger).focus({preventScroll: true});
  }, {once: true});
  update();
}
