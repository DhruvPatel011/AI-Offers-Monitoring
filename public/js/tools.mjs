import { providerMark } from './brand.mjs';
import { catalogSearchText, catalogState } from './catalog.mjs';
import { fmt } from './data.mjs';
import { openDrawer } from './drawer.mjs';
import { dropdown, popup } from './filter-controls.mjs';
import { loadHub, toggleBookmark, toggleWatch } from './hub-state.mjs';
import { offerShareHash } from './offers.mjs';
import { readPreference, writePreference } from './preferences.mjs';
import { recordHref } from './routes.mjs';
import { box, button, icon, iconButton as glyphButton, link, node, search, table } from './ui.mjs';

const groups = [
  ['All categories', 'dashboard'], ['Research and writing', 'globe'], ['Coding', 'git'],
  ['Image', 'image'], ['Video', 'video'], ['Audio', 'audio'], ['Productivity', 'layers'],
  ['Education', 'student'], ['Automation', 'settings'], ['Local AI', 'cpu']
];
const groupIcon = new Map(groups);
const collections = [['Directory', 'layers'], ['Recently added', 'calendar'], ['Recently visited', 'clock'], ['Saved', 'bookmark']];
const defaults = {category:'All categories', access:'All access types', platform:'All platforms', collection:'Directory', query:''};
const state = {...defaults, layout: readPreference('aow-tools-layout', 'Grid') === 'List' ? 'List' : 'Grid', visible: 12};
const compared = new Set();
const visitsKey = 'aow-tools-recent';
const safeId = /^[a-z0-9-]{1,80}$/;
const renderDate = new Intl.DateTimeFormat('en-IN', {timeZone:'Asia/Kolkata', dateStyle:'medium'});
const synonyms = new Map([['transcribe', 'transcription'], ['programming', 'coding'], ['tts', 'text to speech'], ['photos', 'image']]);
let previousQuery = '';
let openedShare = false;

function visits() {
  const values = readPreference(visitsKey, []);
  return Array.isArray(values) ? [...new Set(values.filter(id => typeof id === 'string' && safeId.test(id)))].slice(0, 30) : [];
}

export function toolHref(id) {
  return recordHref('tools', id);
}

export function toolScore(item, query) {
  const phrase = query.trim().toLowerCase();
  if (!phrase) return 0;
  const terms = phrase.split(/\s+/).map(part => synonyms.get(part) || part);
  const title = item.title.toLowerCase();
  const searchable = catalogSearchText(item);
  if (!terms.every(term => searchable.includes(term)) && !title.includes(phrase)) return Infinity;
  if (title === phrase) return 0;
  if (title.startsWith(phrase)) return 1;
  if (title.includes(phrase)) return 2;
  return terms.every(term => [item.category, ...(item.tags || [])].join(' ').toLowerCase().includes(term)) ? 3 : 4;
}

export function relatedOffers(item, offers, active) {
  const normal = value => value.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  return offers.filter(offer => active(offer) && offer.india === 'Confirmed India' &&
    offer.provider.split('/').map(normal).some(provider => [normal(item.provider), normal(item.title)].includes(provider)) &&
    (' ' + normal(offer.title) + ' ').includes(' ' + normal(item.title) + ' '));
}

function internal(label, href, className = '') {
  const a = node('a', className, label);
  a.href = href;
  return a;
}

const pricing = item => item.facts.Pricing || 'See the official documentation for cost and licensing conditions.';
const free = item => item.facts['Free access'] || 'No free allowance is documented in this record.';

export function toolsView({config, latest, active, query, hash, routeChanged}) {
  const data = catalogState('tools', config);
  if (routeChanged) openedShare = false;
  if (query !== previousQuery) {
    Object.assign(state, defaults, {query, visible:12});
    previousQuery = query;
  }
  const parts = new URLSearchParams(hash.slice(hash.indexOf('?') + 1));
  const shared = hash.includes('?') ? parts.get('tool') : '';
  const notice = node('p', 'tools-meta');
  notice.setAttribute('role', 'status');
  const feedback = node('p', 'tools-meta');
  feedback.setAttribute('role', 'status');
  const refresh = button('Refresh catalog', () => load(true), 'refresh');
  refresh.id = 'tools-refresh';
  const shell = box('tools-module',
    box('tools-heading', box('', node('h1', '', 'AI Tools Directory'),
      node('p', 'sub', 'Find AI tools by task, platform and access.')), refresh),
    notice);
  const collectionBar = box('tools-collections');
  collectionBar.setAttribute('aria-label', 'Tool collections');
  collectionBar.setAttribute('role', 'group');
  const collectionButtons = collections.map(([label,glyph]) => {
    const b = button(label, () => { state.collection = label; state.visible = 12; update(); }, glyph);
    b.className = 'filter';
    collectionBar.append(b);
    return [label,b];
  });
  const searchBox = search(state.query, 'Search tools, capabilities or providers…', value => {
    state.query = value;
    state.visible = 12;
    update();
  }, 'catalog-search');
  const actions = box('tools-actions');
  const sidebar = box('tools-sidebar');
  sidebar.setAttribute('aria-label', 'Tool categories');
  sidebar.setAttribute('role', 'group');
  const filterRow = box('tools-toolbar', searchBox, actions);
  const counter = node('p', 'tools-meta');
  counter.setAttribute('role', 'status');
  const result = box('tools-results');
  const compareButton = button('Compare tools', () => comparison(compareButton), 'columns');
  const selected = node('span', 'tools-meta');
  selected.setAttribute('role','status');
  const tray = box('tools-compare', selected, compareButton, button('Clear', () => {
    compared.clear();
    update();
    searchBox.querySelector('input').focus();
  }));
  let saved = new Set(loadHub().saved.tools);
  const content = box('tools-content', tray, counter, feedback, result);
  shell.append(collectionBar, filterRow, box('tools-body', sidebar, content));
  let choices = [];
  let categoryButtons = [];
  let advanced;
  const layouts = ['Grid','List'].map(layout => [layout,glyphButton(layout + ' view', () => {
    state.layout = layout;
    writePreference('aow-tools-layout', layout);
    update();
  }, layout === 'Grid' ? 'dashboard' : 'list')]);
  const layoutToggle = box('tools-layout', ...layouts.map(([,b]) => b));
  layoutToggle.setAttribute('aria-label','Tool layout');
  layoutToggle.setAttribute('role','group');

  function controls() {
    const records = data.data?.records || [];
    const distinct = values => [...new Set(values)].sort((a,b) => a.localeCompare(b));
    const access = distinct(records.map(r => r.access));
    const platforms = distinct(records.flatMap(r => r.platforms));
    const categories = [...new Set([...groups.map(([label]) => label), ...records.map(item => item.category)])];
    categoryButtons = categories.map(label => {
      const b = button(label, () => { state.category = label; state.visible = 12; update(); }, groupIcon.get(label) || 'tag');
      b.className = 'tools-category';
      b.dataset.focusKey = 'tool-category:' + label;
      return [label, b];
    });
    sidebar.replaceChildren(node('h2', '', 'Categories'), ...categoryButtons.map(([,b]) => b));
    choices = [
      ['Access', 'access', access], ['Platform', 'platform', platforms]
    ].map(([label, key, values]) => {
      if (!values.includes(state[key])) state[key] = defaults[key];
      const choice = dropdown(label, [defaults[key], ...values], () => state[key], value => {
        state[key] = value;
        state.visible = 12;
        update();
      });
      return {choice, row:box('tools-filter-row', node('span', '', label), choice.element)};
    });
    advanced = popup('Filters','sliders',box('tools-filter-panel', ...choices.map(item => item.row),
      button('Clear filters', () => {
        Object.assign(state, {access:defaults.access, platform:defaults.platform, category:defaults.category, visible:12});
        update();
      })));
    advanced.trigger.disabled = !records.length;
    actions.replaceChildren(advanced.element, layoutToggle);
  }

  function external(item) {
    const a = link('Open Tool', item.openUrl || item.source, 'btn', 'arrow');
    a.setAttribute('aria-label', 'Open Tool: ' + item.title);
    const track = () => {
      if (safeId.test(item.id)) writePreference(visitsKey, [item.id,...visits().filter(id => id !== item.id)].slice(0,30));
    };
    a.addEventListener('click', track);
    a.addEventListener('auxclick', event => { if (event.button === 1) track(); });
    return a;
  }

  function bookmark(item, fromDrawer = false, message = feedback) {
    const button = glyphButton('', () => {
      const result = toggleBookmark('tools', item.id);
      if (result === null) { message.textContent = 'Could not update browser storage.'; return; }
      saved = new Set(loadHub().saved.tools);
      syncBookmark(button,item);
      message.textContent = result ? 'Saved to My Hub.' : 'Removed from My Hub.';
      if (state.collection === 'Saved') {
        update();
        if (!fromDrawer) searchBox.querySelector('input').focus();
      } else {
        for (const b of shell.querySelectorAll('[data-tool-bookmark]')) {
          if (b.dataset.toolBookmark === item.id) syncBookmark(b,item);
        }
      }
    }, 'bookmark');
    button.dataset.toolBookmark = item.id;
    button.dataset.focusKey = 'tool-save:' + item.id;
    syncBookmark(button,item);
    return button;
  }

  function syncBookmark(b,item) {
    const pressed = saved.has(item.id);
    const label = (pressed ? 'Remove saved tool: ' : 'Save tool: ') + item.title;
    b.setAttribute('aria-pressed', String(pressed));
    b.setAttribute('aria-label', label);
    b.title = label;
  }

  function card(item) {
    const details = button('Details', () => openTool(item,details), 'arrow-right');
    details.dataset.focusKey = 'tool:' + item.id;
    details.setAttribute('aria-label','Details for ' + item.title);
    const mark = providerMark(item.provider, groupIcon.get(item.category) || 'layers');
    const choose = node('input');
    choose.type = 'checkbox';
    choose.checked = compared.has(item.id);
    choose.setAttribute('aria-label','Compare ' + item.title);
    choose.addEventListener('change', () => {
      if (choose.checked && compared.size >= 3) {
        choose.checked = false;
        feedback.textContent = 'Compare up to three tools. Clear a selection to add another.';
        return;
      }
      if (choose.checked) compared.add(item.id);
      else compared.delete(item.id);
      syncComparison();
    });
    const tile = node('article', 'tools-card');
    tile.append(box('tools-card-top', mark, node('p', 'tools-meta', item.provider), bookmark(item)),
      box('tools-card-copy', node('h2', '', item.title), node('p', '', item.summary),
        box('tools-card-tags', node('span', 'tool-chip', item.category), node('span', 'tool-chip', item.access))),
      box('tools-card-foot', box('actions', external(item), details), node('label', 'tools-compare-check')));
    tile.lastElementChild.lastElementChild.append(choose, document.createTextNode('Compare'));
    return tile;
  }

  function comparison(trigger) {
    const records = (data.data?.records || []).filter(item => compared.has(item.id));
    if (records.length < 2) return;
    const rows = [
      ['Provider', item => item.provider], ['Category', item => item.category],
      ['Access', item => item.access], ['Platforms', item => item.platforms.join(', ')],
      ['Capabilities', item => item.tags?.join(', ') || 'Unavailable'],
      ['Pricing', pricing], ['Free limitations', free],
      ['Evidence', item => link('Official source', item.source, '', 'arrow')]
    ];
    openDrawer('Compare tools', box('tools-comparison-drawer', node('p','muted','Compare published capabilities and access terms.'),
      table(['Specification', ...records.map(item => item.title)], rows.map(([label, get]) =>
        [label, ...records.map(get)]), 'Tool comparison')), trigger);
  }

  function syncComparison() {
    tray.hidden = !compared.size;
    compareButton.disabled = compared.size < 2;
    selected.textContent = compared.size + ' selected · Select two or three tools';
  }

  function openTool(item, trigger) {
    const details = node('dl','detail-terms');
    const facts = {
      Category:item.category, Capabilities:item.tags?.join(', ') || 'Unavailable',
      Platforms:item.platforms.join(', '), Access:item.access, Pricing:pricing(item), 'Free-tier limitations':free(item),
      'India availability':item.facts['India availability'] || 'Unverified for this listing.',
      ...Object.fromEntries(Object.entries(item.facts).filter(([k]) => !['Pricing','Free access'].includes(k)))
    };
    for (const [label,value] of Object.entries(facts)) details.append(node('dt','',label),node('dd','',value));
    const message = node('p','tools-meta');
    message.setAttribute('role','status');
    const manual = node('input','offers-share-url');
    manual.readOnly = true;
    manual.hidden = true;
    manual.setAttribute('aria-label','Tool share link');
    const share = button('Copy share link', async () => {
      const url = new URL(location.href);
      url.hash = toolHref(item.id);
      try {
        await navigator.clipboard.writeText(url.href);
        manual.hidden = true;
        message.textContent = 'Tool link copied.';
      } catch {
        manual.value = url.href;
        manual.hidden = false;
        manual.focus();
        manual.select();
        message.textContent = 'Copy the selected tool link.';
      }
    }, 'share');
    const follows = () => loadHub().watches.some(watch => watch.group === 'tools' && watch.id === item.id);
    const follow = button(follows() ? 'Unfollow' : 'Follow', () => {
      const added = toggleWatch('tools',item.id,item.title);
      if (added === null) { message.textContent = 'Could not update your watchlist.'; return; }
      follow.lastChild.textContent = added ? 'Unfollow' : 'Follow';
      message.textContent = added ? 'Added to your watchlist.' : 'Removed from your watchlist.';
    });
    const docs = box('actions', external(item));
    if (item.source !== item.openUrl && item.source !== item.pricingUrl) docs.append(link('Official documentation', item.source, 'btn', 'arrow'));
    if (item.pricingUrl && item.pricingUrl !== item.openUrl) docs.append(link('Official pricing', item.pricingUrl, 'btn', 'arrow'));
    for (const entry of item.links) {
      if (![item.openUrl,item.source,item.pricingUrl].includes(entry.href)) docs.append(link(entry.label,entry.href,'btn','arrow'));
    }
    const candidates = data.data.records.filter(other => other.id !== item.id &&
      (other.category === item.category || (item.id === 'chatgpt' && other.id === 'ollama')));
    const overlap = other => other.id === 'ollama' && item.id === 'chatgpt' ? 100 :
      (other.tags || []).filter(tag => item.tags?.includes(tag)).length;
    candidates.sort((a,b) => overlap(b) - overlap(a) || a.title.localeCompare(b.title));
    const related = latest ? relatedOffers(item, latest.offers, active) : [];
    const alternates = box('tools-detail-section', node('h3','','Related alternatives'),
      candidates.length ? box('tools-detail-links', ...candidates.slice(0,3).map(other => internal(other.title,toolHref(other.id),'btn'))) :
        node('p','muted','No related tools in the directory.'));
    const offers = box('tools-detail-section', node('h3','','Related offers'),
      related.length ? box('tools-detail-links', ...related.map(offer => internal(offer.title,offerShareHash(offer.id),'btn'))) :
        node('p','muted',latest ? 'No active reviewed offers for this tool in the loaded snapshot.' : 'The offers snapshot is unavailable.'));
    if (related.length && latest.checked && Date.now() - Date.parse(latest.checked) > 3 * 3600000) {
      offers.append(node('p','tools-meta','Offer snapshot from ' + fmt(latest.checked)));
    }
    openDrawer(item.title, box('tools-detail', box('tools-detail-brand', providerMark(item.provider,groupIcon.get(item.category)),
      node('strong','',item.provider), node('span','tool-chip',item.access)),
      node('p','tools-meta',item.verified ? 'Sources reviewed ' + fmt(item.verified) : 'Individual review date unavailable'),
      node('p','',item.summary), details, box('tools-detail-section',node('h3','','Official links'),docs),
      box('actions',bookmark(item,true,message),follow,share),manual,message,alternates,offers),trigger);
  }

  function update() {
    const records = data.data?.records || [];
    if (data.data) for (const id of compared) if (!records.some(item => item.id === id)) compared.delete(id);
    syncComparison();
    const refreshLabel = data.pending ? 'Refreshing…' : 'Refresh catalog';
    refresh.lastChild.textContent = refreshLabel;
    refresh.setAttribute('aria-disabled', String(Boolean(data.pending)));
    notice.textContent = data.data ? [
      data.error ? 'Refresh failed. Showing the last validated catalog.' : '',
      Date.now() - Date.parse(data.data.checked) > 30 * 86400000 ? 'Review overdue.' : '',
      'Catalog sources reviewed ' + fmt(data.data.checked)
    ].filter(Boolean).join(' ') : data.pending ? 'Loading tool directory…' : 'Tools catalog unavailable.';
    for (const [value,b] of collectionButtons) {
      b.classList.toggle('active',state.collection === value);
      b.setAttribute('aria-pressed',String(state.collection === value));
    }
    for (const [value,b] of categoryButtons) b.setAttribute('aria-pressed',String(state.category === value));
    for (const [value,b] of layouts) b.setAttribute('aria-pressed',String(state.layout === value));
    choices.forEach(({choice}) => choice.sync());
    const filterCount = Number(state.access !== defaults.access) + Number(state.platform !== defaults.platform);
    if (advanced) advanced.labelNode.textContent = filterCount ? 'Filters (' + filterCount + ')' : 'Filters';

    if (!data.data) {
      counter.textContent = '';
      if (data.pending) {
        const skeleton = box('tools-grid tools-skeleton', box(''),box(''),box(''));
        skeleton.setAttribute('aria-hidden','true');
        result.replaceChildren(skeleton);
      } else result.replaceChildren(emptyPanel('Could not load tools','Refresh the published directory to try again.',button('Retry',() => load(true),'refresh')));
      return;
    }
    const recent = visits();
    const items = records.map(item => [item,toolScore(item,state.query)]).filter(([item,score]) =>
      Number.isFinite(score) && (state.category === defaults.category || item.category === state.category || item.tags?.includes(state.category)) &&
      (state.access === defaults.access || item.access === state.access) &&
      (state.platform === defaults.platform || item.platforms.includes(state.platform)) &&
      (state.collection !== 'Saved' || saved.has(item.id)) &&
      (state.collection !== 'Recently visited' || recent.includes(item.id)) &&
      (state.collection !== 'Recently added' || item.added));
    items.sort(([a,x],[b,y]) => x-y || (state.collection === 'Recently visited' ? recent.indexOf(a.id) - recent.indexOf(b.id) :
      state.collection === 'Recently added' ? b.added.localeCompare(a.added) : 0));
    counter.textContent = items.length + ' of ' + records.length + ' tools';
    if (!items.length) {
      const title = !records.length ? 'No tools published' : state.collection === 'Saved' && !saved.size ? 'No saved tools' :
        state.collection === 'Recently visited' && !recent.length ? 'No recent visits' : 'No matching tools';
      const description = title === 'No saved tools' ? 'Bookmark a tool to find it here and in My Hub.' :
        title === 'No recent visits' ? 'Use Open Tool to start a recent list in this browser.' :
        !records.length ? 'New tools appear when a catalog is published.' : 'Try another search or reset your filters.';
      result.replaceChildren(emptyPanel(title,description, records.length ? button('Reset directory',() => {
        Object.assign(state, defaults, {visible:12});
        searchBox.querySelector('input').value = '';
        update();
        searchBox.querySelector('input').focus();
      }) : null));
      return;
    }
    result.replaceChildren(box('tools-grid ' + (state.layout === 'List' ? 'tools-list' : ''), ...items.slice(0,state.visible).map(([item]) => card(item))));
    if (items.length > state.visible) result.append(button('Show more tools', () => {
      const next = state.visible;
      state.visible += 12;
      update();
      result.querySelectorAll('.tools-card')[next]?.querySelector('button')?.focus();
    }));
  }

  async function load(force = false) {
    if (force && data.pending) return;
    catalogState('tools',config,force);
    if (!advanced) controls();
    update();
    if (data.pending) {
      await data.pending;
      if (!shell.isConnected) return;
      controls();
      update();
    }
    if (shared && data.data && !openedShare) queueMicrotask(() => {
      if (!shell.isConnected || document.querySelector('dialog[open]') || openedShare) return;
      const item = data.data.records.find(record => record.id === shared);
      if (!item) { feedback.textContent = 'This shared tool is unavailable in the directory.'; return; }
      openedShare = true;
      const trigger = [...result.querySelectorAll('[data-focus-key]')].find(b => b.dataset.focusKey === 'tool:' + item.id)
        || searchBox.querySelector('input');
      openTool(item,trigger);
    });
  }
  load();
  return shell;
}

function emptyPanel(title, description, action) {
  const panel = box('tools-empty', icon('layers'),box('',node('h2','',title),node('p','muted',description)));
  if (action) panel.append(action);
  return panel;
}
