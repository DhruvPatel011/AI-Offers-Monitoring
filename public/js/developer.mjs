import { providerMark } from './brand.mjs';
import { catalogState } from './catalog.mjs';
import { fmt } from './data.mjs';
import { developerHref, developerRank, developerSections, developerSystems } from './developer-data.mjs';
import { downloadText } from './download.mjs';
import { openDrawer } from './drawer.mjs';
import { dropdown, popup } from './filter-controls.mjs';
import { loadHub, toggleBookmark } from './hub-state.mjs';
import { searchHref } from './routes.mjs';
import { box, button, empty, icon, link, node, search, table } from './ui.mjs';

const defaults = {type:'All types', platform:'Any platform', access:'Any access'};
const endpoints = {apis:'api', models:'model', offers:'offer'};
const groups = {tools:'Tool', apis:'API', models:'Model', offers:'Offer'};
const selected = new Set();
const assets = 'downloads/developer/';
const examples = {agents:'Compare terminal and editor workflows.', prompts:'Copy prompts for everyday coding work.',
  skills:'Find installation scope, compatibility and guidance.', templates:'Start with reusable Markdown or a complete ZIP.',
  setup:'Find OS, UI library and MCP documentation.', students:'Check official education terms and eligibility.'};

function anchor(label, href, cls = 'btn', glyph) {
  const a = node('a', cls, label);
  a.href = href;
  if (glyph) a.append(icon(glyph));
  return a;
}

function section(title, ...children) {
  const item = node('section', 'tools-detail-section');
  item.append(node('h3', '', title), ...children);
  return item;
}

function download(item, label = 'Download') {
  if (item.asset) {
    const a = anchor(label, assets + encodeURIComponent(item.asset), 'btn', 'download');
    a.download = item.asset;
    return a;
  }
  if (item.download && item.snippet) return button(label, () => downloadText(item.download, item.snippet, 'text/markdown'), 'download');
  return null;
}

function intro(item) {
  return box('dev-identity', providerMark(item.provider, developerSections[item.section]?.[1] || 'git'),
    box('', node('p', 'tools-meta', item.provider + ' · ' + item.category), node('h2', '', item.title)));
}

export function developerView({config, query, hash, getOffers}) {
  const params = new URLSearchParams(hash.split('?')[1]);
  const area = Object.hasOwn(developerSections, params.get('view')) ? params.get('view') : 'overview';
  const shared = params.get('resource');
  let sharedOnce = false;
  let saveOnly = params.get('saved') === '1';
  let input = query;
  let os = 'All systems';
  const filters = {...defaults};
  const state = catalogState('developer', config);
  const badge = node('p', 'tools-meta');
  badge.setAttribute('role', 'status');
  const message = node('p', 'tools-meta dev-feedback');
  message.setAttribute('role', 'status');
  const refresh = button('Refresh resources', () => load(true), 'refresh');
  const nav = node('nav', 'api-tabs dev-tabs');
  nav.setAttribute('aria-label', 'Developer sections');
  for (const [key,[label,glyph]] of Object.entries(developerSections)) {
    const tab = anchor(label, key === 'overview' ? '#/developer' : '#/developer?view=' + key, area === key ? 'active' : '', glyph);
    if (area === key) tab.setAttribute('aria-current', 'page');
    nav.append(tab);
  }

  const searchBox = search(query, 'Search tools, prompts or guides…', value => {
    input = value;
    update();
  }, 'catalog-search');
  const searchField = searchBox.querySelector('input');
  const controls = box('actions');
  const saved = button('Saved', () => {saveOnly = !saveOnly; update();}, 'bookmark');
  const toolbar = box('tools-toolbar dev-toolbar', searchBox, box('actions', saved, controls));
  const systemOptions = box('tools-collections dev-systems');
  systemOptions.setAttribute('role', 'group');
  systemOptions.setAttribute('aria-label', 'Setup operating system');
  const systemButtons = ['All systems', ...developerSystems].map(name => {
    const option = button(name, () => {os = name; update();});
    option.className = 'filter';
    systemOptions.append(option);
    return [name, option];
  });

  const selection = node('p', 'tools-meta');
  selection.setAttribute('role', 'status');
  const chips = box('model-selection');
  const compare = button('Compare agents', () => comparisonDrawer(), 'columns');
  compare.dataset.focusKey = 'developer-compare';
  const tray = box('tools-compare model-tray', selection, chips, box('actions', compare,
    button('Clear', () => {selected.clear(); update(); searchField.focus();})));
  const results = box('dev-results');
  const count = node('p', 'tools-meta');
  count.setAttribute('role', 'status');
  const page = box('tools-module developer-module', box('tools-heading', box('', node('h1', '', 'Developer Hub'),
    node('p', 'sub', 'Coding agents, reusable prompts and practical setup guides.')), refresh), badge,
    nav, toolbar, systemOptions, tray, count, message, results);
  let choices = [];
  let filterTrigger;

  function reset() {
    Object.assign(filters, defaults);
    input = '';
    searchField.value = '';
    os = 'All systems';
    update();
  }

  function buildFilters() {
    const scope = (state.data?.records || []).filter(item => area === 'overview' || item.section === area);
    const unique = values => [...new Set(values)].sort((a,b) => a.localeCompare(b));
    const layout = box('tools-filter-panel');
    const advanced = popup('Filters', 'sliders', layout);
    filterTrigger = advanced.trigger;
    filterTrigger.disabled = !state.data;
    choices = [
      ['type','Type', unique(scope.map(item => item.category))],
      ['platform','Platform', unique(scope.flatMap(item => item.platforms))],
      ['access','Access', unique(scope.map(item => item.access))]
    ].map(([key,label,values]) => {
      if (!values.includes(filters[key])) filters[key] = defaults[key];
      const choice = dropdown(label, [defaults[key], ...values], () => filters[key], value => {
        filters[key] = value;
        update();
      });
      layout.append(box('tools-filter-row', node('span', '', label), choice.element));
      return choice;
    });
    layout.append(button('Clear filters', reset));
    choices.push({sync() {
      const active = Object.keys(defaults).filter(key => filters[key] !== defaults[key]).length;
      advanced.labelNode.textContent = active ? 'Filters (' + active + ')' : 'Filters';
    }});
    controls.replaceChildren(advanced.element);
  }

  function bookmark(item, status = message) {
    const control = button('', () => {
      const value = toggleBookmark('developer', item.id);
      if (value === null) {status.textContent = 'Could not update My Hub bookmarks.'; return;}
      status.textContent = value ? 'Resource saved in My Hub.' : 'Bookmark removed.';
      sync(value);
      restoreFocus();
    }, 'bookmark');
    control.classList.add('tool-icon-button');
    control.dataset.focusKey = 'developer-save:' + item.id;
    function sync(value) {
      const label = (value ? 'Remove bookmark: ' : 'Save resource: ') + item.title;
      control.setAttribute('aria-label', label);
      control.title = label;
      control.setAttribute('aria-pressed', String(value));
    }
    sync(loadHub().saved.developer.includes(item.id));
    return control;
  }

  function copyControls() {
    const feedback = node('p', 'tools-meta');
    feedback.setAttribute('role', 'status');
    const fallback = node('textarea', 'dev-copy');
    fallback.readOnly = true;
    fallback.hidden = true;
    fallback.setAttribute('aria-label', 'Copyable resource text');
    async function copy(text, label) {
      try {
        await navigator.clipboard.writeText(text);
        fallback.hidden = true;
        feedback.textContent = label + ' copied.';
      } catch {
        fallback.value = text;
        fallback.hidden = false;
        fallback.focus();
        fallback.select();
        feedback.textContent = 'Copy the selected text.';
      }
    }
    return {fallback, feedback, copy};
  }

  function codeBlock(label, text, copy) {
    const pre = node('pre', 'api-code');
    pre.append(node('code', '', text));
    return box('dev-code', node('p', 'tools-meta', label), pre, box('actions',
      button('Copy ' + label.toLowerCase(), () => copy(text, label))));
  }

  function details(item, trigger) {
    const {feedback, fallback, copy} = copyControls();
    const official = link(item.sourceLabel || 'Official documentation', item.source, 'btn', 'arrow');
    const actions = box('actions', official, bookmark(item, feedback), button('Copy share link', () => {
      const url = new URL(location.href);
      url.hash = developerHref(item.id);
      copy(url.href, 'Resource link');
    }, 'share'));
    const file = download(item);
    if (file) actions.append(file);
    if (item.asset?.endsWith('.md')) actions.append(button('Copy Markdown', async () => {
      try {
        const response = await fetch(assets + encodeURIComponent(item.asset), {signal: AbortSignal.timeout(5000)});
        if (!response.ok) throw Error('File unavailable');
        const text = await response.text();
        if (!text.trim() || text.length > 10000) throw Error('Invalid Markdown');
        await copy(text, 'Markdown');
      } catch {
        feedback.textContent = 'Could not load this Markdown file for copying.';
      }
    }));
    const body = box('dev-detail', node('p', 'tools-meta', item.provider + ' · ' + item.category),
      node('p', '', item.summary), node('p', 'tools-meta', item.verified ? 'Source reviewed ' + fmt(item.verified) : 'Source review date unavailable.'),
      actions, fallback, feedback);
    const factList = node('dl', 'detail-terms');
    for (const [name,value] of Object.entries({Compatibility:item.platforms.join(' · '), Access:item.access, ...item.facts}))
      factList.append(node('dt', '', name), node('dd', '', value));
    body.append(section('Requirements and compatibility', factList));
    if (item.snippet) body.append(section('Prompt', codeBlock('Prompt', item.snippet, copy)));
    if (item.commands?.length || item.guides?.length) {
      const install = box('dev-install');
      const systems = [...new Set([...(item.commands || []).flatMap(c => c.os || []), ...(item.guides || []).map(g => g.os)])];
      let current = systems.includes(os) ? os : systems[0];
      const osButtons = box('actions');
      osButtons.setAttribute('role', 'group');
      osButtons.setAttribute('aria-label', 'Installation operating system');
      const output = box('dev-install-content');
      const buttons = systems.map(name => {
        const option = button(name, () => {current = name; show();});
        osButtons.append(option);
        return [name,option];
      });
      function show() {
        buttons.forEach(([name,option]) => option.setAttribute('aria-pressed', String(name === current)));
        const commands = (item.commands || []).filter(command => !command.os || command.os.includes(current))
          .map(command => codeBlock(command.label, command.text, copy));
        const guides = (item.guides || []).filter(guide => guide.os === current)
          .map(guide => link(guide.os + ' setup documentation', guide.url, 'btn', 'arrow'));
        output.replaceChildren(...commands, ...guides);
      }
      if (systems.length) install.append(osButtons);
      install.append(output);
      show();
      body.append(section('Install and use', install));
    }
    const resources = box('actions', ...item.links.map(entry => link(entry.label, entry.href, 'btn', 'arrow')));
    if (item.section === 'students') resources.append(anchor('Browse verified offers', '#/offers'));
    const addResources = () => {
      if (resources.childElementCount && !resources.parentElement) body.append(section('Related resources', resources));
    };
    for (const [group, ids] of Object.entries(item.related || {})) {
      const catalog = group === 'offers' ? {data:{records:getOffers()?.offers || []}} : catalogState(group, config);
      function append() {
        for (const id of ids) {
          const record = catalog.data?.records.find(entry => entry.id === id);
          if (!record) continue;
          const href = endpoints[group] ? '#/' + group + '?' + new URLSearchParams({[endpoints[group]]:id}) :
            searchHref(group, record.title);
          resources.append(anchor(groups[group] + ' · ' + record.title, href));
        }
        addResources();
      }
      if (catalog.pending) catalog.pending.then(append);
      else append();
    }
    addResources();
    openDrawer(item.title, body, trigger);
  }

  function agentCheck(item) {
    const field = node('input');
    field.type = 'checkbox';
    field.checked = selected.has(item.id);
    field.setAttribute('aria-label', 'Compare ' + item.title);
    field.dataset.focusKey = 'developer-check:' + item.id;
    field.addEventListener('change', () => {
      if (field.checked && selected.size >= 3) {
        field.checked = false;
        message.textContent = 'Choose up to three coding agents.';
        return;
      }
      if (field.checked) selected.add(item.id);
      else selected.delete(item.id);
      renderTray();
    });
    const label = node('label', 'tools-compare-check');
    label.append(field, document.createTextNode('Compare'));
    return label;
  }

  function resourceCard(item) {
    const row = node('article', 'tools-card dev-card dev-' + (item.section || 'setup'));
    const show = button(item.section === 'prompts' ? 'Preview prompt' : 'Details', () => details(item, show), 'arrow-right');
    show.dataset.focusKey = 'developer-details:' + item.id;
    show.setAttribute('aria-label', show.textContent + ': ' + item.title);
    const file = download(item);
    const official = item.asset || item.section === 'prompts' ? file : link('Official docs', item.source, 'btn', 'arrow');
    const footer = box('tools-card-foot', ...(item.section === 'agents' ? [agentCheck(item)] : []),
      box('actions', show, ...(official ? [official] : [])));
    row.append(box('dev-card-header', intro(item), bookmark(item)), node('p', 'dev-summary', item.summary),
      box('tools-card-tags', node('span', 'tool-chip', item.access), ...item.platforms.map(platform => node('span', 'tool-chip', platform))),
      footer);
    return row;
  }

  function picked() {
    return (state.data?.records || []).filter(item => selected.has(item.id));
  }

  function renderTray() {
    const items = picked();
    tray.hidden = !items.length;
    selection.textContent = items.length + ' selected · Compare up to three';
    compare.disabled = items.length < 2;
    chips.replaceChildren(...items.map(item => {
      const remove = button(item.title, () => {
        selected.delete(item.id);
        update();
        (compare.disabled ? searchField : compare).focus();
      }, 'close');
      remove.classList.add('model-selected-chip');
      remove.setAttribute('aria-label', 'Remove from comparison: ' + item.title);
      return remove;
    }));
  }

  function comparisonDrawer() {
    const items = picked();
    if (items.length < 2) return;
    const fields = [['Access',item => item.access], ['Platforms',item => item.platforms.join(' · ')],
      ...['Requirements','Account','License','Billing'].map(key => [key,item => item.facts[key] || 'See official docs'])];
    const rows = fields.map(([label,get]) => [label, ...items.map(get)]);
    rows.push(['Documentation', ...items.map(item => link('Official docs', item.source, '', 'arrow'))]);
    const headings = items.map(item => item.title);
    openDrawer('Compare coding agents', box('dev-detail dev-comparison', table(['Specification', ...headings], rows, 'Coding agents comparison')), compare);
  }

  function overview(records) {
    const shortcuts = box('dev-overview-list');
    for (const [key, description] of Object.entries(examples)) {
      const [label,glyph] = developerSections[key];
      const count = records.filter(item => item.section === key).length;
      const row = anchor('', '#/developer?view=' + key, 'dev-overview-link');
      row.append(icon(glyph), box('', node('strong', '', label), node('p', 'tools-meta', description)),
        node('span', 'tools-meta', String(count)), icon('arrow-right'));
      shortcuts.append(row);
    }
    const pack = records.find(item => item.id === 'static-starter');
    const intro = box('dev-overview-main', node('h2', '', 'Start with a reusable project'),
      node('p', '', 'Download a runnable static starter with project instructions, design notes and test guidance.'),
      ...(pack ? [box('actions', download(pack,'Download static starter'), anchor('Browse templates', '#/developer?view=templates'))] : []));
    if (!pack) intro.hidden = true;
    return box('dev-overview', intro, shortcuts);
  }

  function restoreFocus() {
    const active = document.activeElement;
    const key = active?.dataset.focusKey;
    const restore = key && results.contains(active);
    update();
    if (restore) ([...results.querySelectorAll('[data-focus-key]')].find(el => el.dataset.focusKey === key) || searchField)
      .focus({preventScroll:true});
  }

  function update() {
    const data = state.data;
    const isStale = data && Date.now() - Date.parse(data.checked) > 30 * 86400000;
    refresh.lastChild.textContent = state.pending ? 'Refreshing…' : 'Refresh resources';
    refresh.setAttribute('aria-disabled', String(Boolean(state.pending)));
    badge.textContent = [state.error && data ? 'Refresh failed. Showing the last valid resources.' : '',
      data ? (isStale ? 'Source review overdue · ' : '') + 'Sources reviewed ' + fmt(data.checked) :
        state.pending ? 'Loading curated resources…' : 'Resources unavailable.'].filter(Boolean).join(' ');
    saved.setAttribute('aria-pressed', String(saveOnly));
    toolbar.hidden = Boolean(shared);
    systemOptions.hidden = area !== 'setup' || Boolean(shared);
    systemButtons.forEach(([name,b]) => {
      b.setAttribute('aria-pressed', String(name === os));
      b.classList.toggle('active', name === os);
    });
    for (const choice of choices) choice.sync();
    if (filterTrigger) filterTrigger.disabled = !data;
    if (data) for (const id of selected) if (!data.records.some(item => item.id === id)) selected.delete(id);
    renderTray();
    results.replaceChildren();
    count.textContent = '';
    if (!data) {
      if (state.pending) {
        const skeleton = box('dev-skeleton', box(''), box(''), box(''));
        skeleton.setAttribute('aria-hidden', 'true');
        results.append(skeleton);
      }
      else results.append(box('panel', empty('Could not load resources','Try reloading the published catalog.','alert'),
        button('Retry', () => load(true), 'refresh')));
      return;
    }
    const filtered = Object.keys(defaults).some(key => filters[key] !== defaults[key]);
    if (area === 'overview' && !input && !saveOnly && !shared && !filtered) {
      results.append(overview(data.records));
      return;
    }
    const ids = new Set(loadHub().saved.developer);
    const matches = data.records.map(item => [item,developerRank(item,input)]).filter(([item, rank]) => shared ? item.id === shared :
      Number.isFinite(rank) && (area === 'overview' || item.section === area) && (!saveOnly || ids.has(item.id)) &&
      (filters.type === defaults.type || item.category === filters.type) &&
      (filters.platform === defaults.platform || item.platforms.includes(filters.platform)) &&
      (filters.access === defaults.access || item.access === filters.access) && (os === 'All systems' || item.platforms.includes(os)))
      .sort((a,b) => a[1] - b[1]).map(([item]) => item);
    if (shared) results.append(anchor('Back to Developer', '#/developer', 'btn'));
    count.textContent = matches.length + (matches.length === 1 ? ' resource' : ' resources');
    if (!matches.length) {
      const heading = shared ? 'Resource unavailable' : saveOnly ? 'No matching saved resources' : 'No matching resources';
      results.append(box('panel', empty(heading, shared ? 'Browse the latest Developer directory.' :
        saveOnly ? 'Find more resources by turning off Saved.' : 'Try a different term or reset the filters.'),
        ...(!shared ? [button(saveOnly ? 'Show all resources' : 'Reset filters', () => {
          saveOnly = false;
          reset();
          searchField.focus();
        })] : [])));
      return;
    }
    const layout = ['prompts','templates','skills'].includes(area) ? 'dev-list' : 'tools-grid';
    results.append(box(layout, ...matches.map(resourceCard)));
    if (shared && !sharedOnce) {
      sharedOnce = true;
      queueMicrotask(() => {
        if (page.isConnected && !document.querySelector('dialog[open]'))
          details(matches[0], results.querySelector('[data-focus-key^="developer-details:"]') || refresh);
      });
    }
  }

  async function load(force = false) {
    if (force && state.pending) return;
    catalogState('developer', config, force);
    if (!choices.length) buildFilters();
    update();
    if (state.pending) {
      await state.pending;
      if (!page.isConnected) return;
      buildFilters();
      update();
    }
  }
  load();
  requestAnimationFrame(() => {
    if (!nav.isConnected || nav.scrollWidth <= nav.clientWidth) return;
    const current = nav.querySelector('[aria-current="page"]').getBoundingClientRect();
    const frame = nav.getBoundingClientRect();
    if (current.right > frame.right) nav.scrollLeft += current.right - frame.right;
  });
  return page;
}
