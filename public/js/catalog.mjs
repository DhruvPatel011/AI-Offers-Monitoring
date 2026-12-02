import { fmt, getJSON, httpsUrl, readPublished, scanTimestamp } from './data.mjs';
import { openDrawer } from './drawer.mjs';
import { downloadText } from './download.mjs';
import { openModelComparison } from './model-compare.mjs';
import { loadHub, toggleBookmark, toggleWatch } from './hub-state.mjs';
import { box, button, empty, link, node, search, select } from './ui.mjs';
import { openReleaseCalendar } from './monitoring.mjs';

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

export function validCatalog(data, key) {
  if (data?.schema !== 1 || !scanTimestamp(data.checked) || !Array.isArray(data.records) || data.records.length > 250) return false;
  const ids = new Set();
  for (const item of data.records) {
    if (!item || ![item.id, item.title, item.provider, item.category].every(text) || ids.has(item.id) || !httpsUrl(item.source)) return false;
    ids.add(item.id);
    if (item.tags != null && !strings(item.tags)) return false;
    if (key === 'news') {
      if (!text(item.feed) || !scanTimestamp(item.published)) return false;
    } else if (!text(item.summary) || !text(item.access) || !strings(item.platforms) ||
      !item.facts || typeof item.facts !== 'object' || Array.isArray(item.facts) || !Object.values(item.facts).every(text) ||
      !Array.isArray(item.links) || !item.links.every(entry => entry && text(entry.label) && httpsUrl(entry.href)) ||
      (item.snippet != null && !text(item.snippet)) ||
      (item.sourceLabel != null && !text(item.sourceLabel)) ||
      (item.download != null && (!text(item.snippet) || !/^[A-Za-z0-9][A-Za-z0-9.-]{0,79}\.md$/.test(item.download)))) return false;
    if (key === 'models' && (!Array.isArray(item.benchmarks) || !item.benchmarks.every(result => result &&
      [result.name, result.method, result.evaluator, result.score].every(text) && httpsUrl(result.source)))) return false;
  }
  return key !== 'news' || (Array.isArray(data.feeds) && data.feeds.every(feed => feed &&
    text(feed.id) && text(feed.provider) && httpsUrl(feed.url) && scanTimestamp(feed.checked) &&
    (feed.lastSuccess == null || scanTimestamp(feed.lastSuccess)) && (feed.error == null || text(feed.error))));
}

export async function readCatalog(key, config) {
  const path = `data/${key}.json`;
  return key === 'news' ? readPublished(path, config) : getJSON(path);
}

export function catalogView(key, { config, header, provider, latest, today }) {
  if (!states.has(key)) states.set(key, { query: '', selections: {}, data: null, error: '', pending: null, fetched: 0 });
  const state = states.get(key);
  const definition = catalogs[key];
  const isNews = key === 'news';
  const modelSelections = state.compare ??= new Set();
  const toolbar = box('toolbar catalog-toolbar');
  const result = box('catalog-results');
  const summary = node('p', 'muted result-count');
  summary.setAttribute('role', 'status');
  const notice = node('p', 'catalog-status');
  notice.setAttribute('role', 'status');
  const refresh = button('Refresh data', () => load(true), 'refresh');
  const comparison = box('comparison-controls');
  const selectedCount = node('p', 'muted');
  selectedCount.setAttribute('role', 'status');
  const compareButton = button('Compare models', () => {
    const items = state.data.records.filter(record => modelSelections.has(record.id));
    if (items.length >= 2 && items.length <= 4) openModelComparison(items, compareButton);
  }, 'layers');
  updateComparison();
  if (key === 'models') comparison.append(compareButton, selectedCount);
  const actions = [refresh];
  if (isNews) {
    const calendar = button('Release calendar', () => openReleaseCalendar(calendar, latest, today, async () => {
      const models = await readCatalog('models');
      if (!validCatalog(models, 'models')) throw Error('Invalid model catalog');
      return models.records;
    }), 'clock');
    calendar.dataset.focusKey = 'release-calendar';
    actions.push(calendar);
  }
  const view = box('', header(definition.title, definition.description, ...actions), notice, toolbar, comparison, summary, result);
  const saved = () => new Set(loadHub().saved[key] || []);

  function details(item, trigger) {
    const parts = [provider(item.provider)];
    if (item.summary) parts.push(node('p', '', item.summary));
    if (item.facts) {
      const facts = node('dl', 'detail-terms');
      for (const [label, value] of Object.entries(item.facts)) facts.append(node('dt', '', label), node('dd', '', value));
      parts.push(facts);
    }
    if (isNews) parts.push(node('p', 'muted', fmt(item.published)));
    if (item.benchmarks?.length) {
      const rows = item.benchmarks.map(benchmark => box('info-line',
        node('span', '', `${benchmark.name} · ${benchmark.method} · ${benchmark.evaluator}`), link(benchmark.score, benchmark.source)));
      parts.push(node('h3', '', 'Published benchmarks'), ...rows);
    }
    const actions = box('actions', link(item.sourceLabel || 'Official source', item.source, 'btn', 'arrow'));
    for (const entry of item.links || []) actions.append(link(entry.label, entry.href, 'btn', 'arrow'));
    const feedback = node('p', 'muted');
    feedback.setAttribute('role', 'status');
    if (key !== 'apis') {
      const save = button(saved().has(item.id) ? 'Remove saved item' : 'Save item', () => {
        const added = toggleBookmark(key, item.id);
        if (added === null) {
          feedback.textContent = 'Browser storage is unavailable.';
          return;
        }
        save.lastChild.textContent = added ? 'Remove saved item' : 'Save item';
        feedback.textContent = added ? 'Item saved.' : 'Item removed from saved.';
        if (state.selections.saved === 'Saved') renderResults();
      });
      actions.append(save);
    }
    if (['tools', 'apis', 'models'].includes(key)) {
      const followed = loadHub().watches.some(watch => watch.group === key && watch.id === item.id);
      const follow = button(followed ? 'Unfollow' : 'Follow', () => {
        const added = toggleWatch(key, item.id, item.title);
        if (added === null) { feedback.textContent = 'Could not save the watch.'; return; }
        follow.lastChild.textContent = added ? 'Unfollow' : 'Follow';
        feedback.textContent = added ? 'Item followed.' : 'Watch removed.';
      });
      actions.append(follow);
    }
    parts.push(actions, feedback);
    if (item.snippet) {
      const message = node('p', 'muted');
      message.setAttribute('role', 'status');
      const code = node('pre');
      code.append(node('code', '', item.snippet));
      const isResource = key === 'developer';
      const copy = button(isResource ? 'Copy resource' : 'Copy setup command', async () => {
        try {
          await navigator.clipboard.writeText(item.snippet);
          message.textContent = isResource ? 'Resource copied.' : 'Setup command copied.';
        } catch {
          message.textContent = 'Select and copy the text from the code block.';
        }
      });
      const controls = box('actions', copy);
      if (item.download) controls.append(button('Download Markdown', () => downloadText(item.download, item.snippet, 'text/markdown'), 'download'));
      parts.push(code, controls, message);
    }
    openDrawer(item.title, box('catalog-detail', ...parts), trigger);
  }

  function updateComparison() {
    compareButton.disabled = modelSelections.size < 2;
    selectedCount.textContent = `${modelSelections.size} selected. Choose two to four models.`;
  }

  function renderResults() {
    result.replaceChildren();
    if (!state.data) {
      result.append(empty(state.error && !state.pending ? 'Published data unavailable' : 'Loading published data…',
        state.error && !state.pending ? 'Use Refresh data to try again.' : 'Fetching the catalog.', state.error ? 'alert' : 'refresh'));
      return;
    }
    const query = state.query.trim().toLowerCase();
    const filters = state.selections;
    const ids = saved();
    const records = state.data.records.filter(item => {
      const text = [item.title, item.provider, item.summary, item.category, item.access,
        ...(item.tags || []), ...(item.platforms || []), ...Object.values(item.facts || {})].join(' ').toLowerCase();
      return (!query || text.includes(query)) && (!filters.provider || item.provider === filters.provider) &&
        (!filters.category || [item.category, ...(item.tags || [])].includes(filters.category)) &&
        (!filters.access || item.access === filters.access) &&
        (!filters.platform || item.platforms?.includes(filters.platform)) &&
        (filters.saved !== 'Saved' || ids.has(item.id)) &&
        (!filters.period || Date.now() - Date.parse(item.published) <= Number(filters.period.split(' ')[1]) * 86400000);
    });
    summary.textContent = `${records.length} of ${state.data.records.length} results`;
    if (!records.length) {
      result.append(box('panel', empty(state.data.records.length ? 'No matching records' : 'No records published',
        state.data.records.length ? 'Change the search or filters to see more results.' : 'Check back after the catalog has been updated.')));
      return;
    }
    const grid = box('platform-grid');
    for (const item of records) {
      const show = button('Details', () => details(item, show), 'layers');
      show.dataset.focusKey = `catalog:${key}:${item.id}`;
      show.setAttribute('aria-label', `Details for ${item.title}`);
      const article = node('article', 'platform-card');
      article.append(provider(item.provider), node('h2', 'platform-title', item.title),
        node('p', 'muted', [item.category, isNews ? fmt(item.published) : item.access].filter(Boolean).join(' · ')));
      if (item.summary) article.append(node('p', 'platform-description', item.summary));
      if (key === 'models') {
        const choose = node('input');
        choose.type = 'checkbox';
        choose.checked = modelSelections.has(item.id);
        choose.setAttribute('aria-label', `Select ${item.title} for comparison`);
        choose.addEventListener('change', () => {
          if (choose.checked && modelSelections.size >= 4) {
            choose.checked = false;
            selectedCount.textContent = 'Choose up to four models.';
            return;
          }
          if (choose.checked) modelSelections.add(item.id);
          else modelSelections.delete(item.id);
          updateComparison();
        });
        const label = node('label', 'compare-select');
        label.append(choose, document.createTextNode('Select to compare'));
        article.append(label);
      }
      article.append(box('platform-actions', show, link(item.sourceLabel || 'Official source', item.source, 'btn', 'arrow')));
      grid.append(article);
    }
    result.append(grid);
  }

  function renderControls() {
    toolbar.replaceChildren();
    if (!state.data) return;
    const records = state.data.records;
    const unique = values => [...new Set(values.filter(text))].sort((a, b) => a.localeCompare(b));
    toolbar.append(search(state.query, `Search ${definition.title.toLowerCase()}…`, value => {
      state.query = value;
      renderResults();
    }, 'catalog-search'));
    const list = [
      ['provider', 'All providers', unique(records.map(item => item.provider))],
      ['category', 'All categories', unique(records.flatMap(item => [item.category, ...(item.tags || [])]))],
      ['access', 'All access types', unique(records.map(item => item.access))],
      ['platform', 'All platforms', unique(records.flatMap(item => item.platforms || []))],
      ['period', 'All dates', isNews ? ['Last 7 days', 'Last 30 days'] : []],
      ['saved', 'All items', key === 'apis' ? [] : ['Saved']]
    ];
    for (const [field, label, values] of list) {
      if (!values.length) continue;
      if (!values.includes(state.selections[field])) delete state.selections[field];
      toolbar.append(select(label.replace(/^All /, 'Filter by '), [label, ...values], state.selections[field] || label,
        value => {
          state.selections[field] = value === label ? '' : value;
          renderResults();
        }, `catalog-${field}`));
    }
  }

  function update() {
    if (state.data && key === 'models') {
      const available = new Set(state.data.records.map(record => record.id));
      for (const id of modelSelections) if (!available.has(id)) modelSelections.delete(id);
      updateComparison();
    }
    const stale = state.data && Date.now() - Date.parse(state.data.checked) > (isNews ? 6 : 30 * 24) * 3600000;
    const failed = state.data?.feeds?.filter(feed => feed.error).map(feed => feed.provider) || [];
    notice.textContent = [state.error ? 'Refresh failed.' : '', state.data ?
      `${stale ? 'Stale snapshot · ' : ''}${state.error ? 'Cached data from' : isNews ? 'Feeds checked' : 'Catalog verified'} ${fmt(state.data.checked)}` : '',
    failed.length ? `Feed errors: ${failed.join(', ')}` : ''].filter(Boolean).join(' · ');
    refresh.setAttribute('aria-disabled', String(Boolean(state.pending)));
    refresh.lastChild.textContent = state.pending ? 'Refreshing…' : 'Refresh data';
    const active = document.activeElement;
    const focus = toolbar.contains(active) ? active.id : '';
    const selection = focus && active instanceof HTMLInputElement ? [active.selectionStart, active.selectionEnd] : null;
    renderControls();
    renderResults();
    const replacement = focus ? document.getElementById(focus) : null;
    replacement?.focus({preventScroll: true});
    if (selection && replacement instanceof HTMLInputElement) replacement.setSelectionRange(...selection);
  }

  async function load(force = false) {
    if (!state.pending && (force || Date.now() - state.fetched > 300000)) {
      state.pending = readCatalog(key, config).then(data => {
        if (!validCatalog(data, key)) throw Error('Invalid catalog');
        state.data = data;
        state.error = '';
      }).catch(() => {
        state.error = 'Unavailable';
      }).finally(() => {
        state.pending = null;
        state.fetched = Date.now();
      });
    }
    update();
    if (state.pending) {
      await state.pending;
      update();
    }
  }
  load();
  return view;
}
