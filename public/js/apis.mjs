import { providerMark } from './brand.mjs';
import { catalogSearchText, catalogState } from './catalog.mjs';
import { fmt } from './data.mjs';
import { openDrawer } from './drawer.mjs';
import { dropdown, popup } from './filter-controls.mjs';
import { loadHub, toggleBookmark, toggleWatch } from './hub-state.mjs';
import { loadMonitoring, monitoringView } from './monitoring.mjs';
import { recordHref, searchHref } from './routes.mjs';
import { accessChip, box, button, icon, iconButton, link, node, scrollableCode, search, table } from './ui.mjs';

const groups = ['All providers', 'Hosted allowances', 'Local & self-hosted', 'Paid access'];
const state = {group:groups[0], query:'', access:'All access types', compatible:'All compatibility', visible:12};
const compared = new Set();
const paid = item => ['Paid API', 'Prepaid API'].includes(item.access);
const local = item => item.category === 'Local API';
const allowance = item => !paid(item) && !local(item);
const compatibility = item => item.facts['OpenAI compatibility'] || 'Unknown';
const quotaKeys = ['RPM','RPD','TPM','TPD'];
const dollars = new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:8});
let linkedQuery = '';
let opened = false;

export const apiHref = id => recordHref('apis', id);

export function estimateCost(rate,input,output) {
  const valid = value => Number.isSafeInteger(value) && value >= 0 && value <= 1e12;
  if (!valid(input) || !valid(output) || ![rate.input,rate.output].every(x => Number.isFinite(x) && x >= 0)) return null;
  const total = (input * rate.input + output * rate.output) / 1e6;
  return Number.isFinite(total) ? total : null;
}

export function metadataExamples(spec) {
  const url = JSON.stringify(spec.url);
  const key = {bearer:'Authorization',google:'x-goog-api-key',anthropic:'x-api-key'}[spec.auth];
  const prefix = spec.auth === 'bearer' ? 'Bearer ' : '';
  const version = spec.auth === 'anthropic';
  const pythonHeaders = key ? '"' + key + '": ' + (prefix ? '"Bearer " + ' : '') + 'os.environ["' + spec.env + '"]' : '';
  const jsHeaders = key ? '"' + key + '": ' + (prefix ? '"Bearer " + ' : '') + 'process.env.' + spec.env : '';
  const versionHeader = version ? ', "anthropic-version": "2023-06-01"' : '';
  const py = (key ? 'import os\n' : '') + 'from urllib.request import Request, urlopen\n\n' +
    'request = Request(' + url + ', headers={' + pythonHeaders + versionHeader + '})\n' +
    'with urlopen(request, timeout=15) as response:\n    print(response.read().decode())';
  const js = (key ? 'if (!process.env.' + spec.env + ') throw new Error("Set ' + spec.env + '");\n' : '') +
    'const response = await fetch(' + url + ', {\n  headers: {' + jsHeaders + versionHeader + '},\n  signal: AbortSignal.timeout(15000),\n});\n' +
    'if (!response.ok) throw new Error(String(response.status));\nconsole.log(await response.json());';
  const curl = 'curl --fail-with-body --max-time 15 ' + url +
    (key ? ' -H "' + key + ': ' + prefix + '$' + spec.env + '"' : '') +
    (version ? ' -H "anthropic-version: 2023-06-01"' : '');
  return [['cURL',curl],['Python',py],['JavaScript',js]];
}

function anchor(label, href, className = 'btn') {
  const a = node('a',className,label);
  a.href = href;
  return a;
}

function factsList(entries) {
  const dl = node('dl','detail-terms');
  for (const [label,value] of entries) dl.append(node('dt','',label),node('dd','',value || 'Unknown in reviewed docs'));
  return dl;
}

function smallEmpty(title, explanation, action) {
  const view = box('tools-empty',icon('key'),box('',node('h2','',title),node('p','muted',explanation)));
  if (action) view.append(action);
  return view;
}

function scripts(item) {
  if (!item.example && !item.snippet) return node('p','muted','Use the setup examples in the official documentation.');
  const output = node('code');
  const pre = scrollableCode('API setup example', output);
  const msg = node('p','tools-meta');
  msg.setAttribute('role','status');
  const entries = item.example ? metadataExamples(item.example) : [['cURL',item.snippet]];
  let current = entries[0][0];
  const choices = box('tools-collections');
  choices.setAttribute('role','group');
  choices.setAttribute('aria-label','Code language');
  const selectors = entries.map(([name,value]) => {
    const option = button(name, () => {current=name; output.textContent=value; msg.textContent=''; sync();});
    option.className = 'filter';
    choices.append(option);
    return [name,option];
  });
  function sync() {
    for (const [name,option] of selectors) {
      option.classList.toggle('active',name===current);
      option.setAttribute('aria-pressed',String(name===current));
    }
  }
  output.textContent = entries[0][1];
  sync();
  const copy = button('Copy example',async () => {
    try {
      await navigator.clipboard.writeText(output.textContent);
      msg.textContent = current + ' example copied.';
    } catch {
      const range = document.createRange();
      range.selectNodeContents(output);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      msg.textContent = 'Copy the selected example.';
    }
  });
  return box('api-setup',node('p','muted',item.example ?
    'Model discovery example. If prompted, set your key in your local environment.' : 'Setup example for your local environment.'),
    choices,pre,box('actions',copy,...(item.example?[link('Example reference',item.example.source,'btn','arrow')]:[])),msg);
}

function calculator(records, trigger) {
  const choices = new Map(records.flatMap(item => (item.rates || []).map((rate,index) =>
    [item.id + ':' + index,{...rate,provider:item.provider}])));
  if (!choices.size) return;
  let key = choices.keys().next().value;
  const cost = node('strong','api-estimate');
  cost.setAttribute('role','status');
  const reference = box('actions');
  const source = node('p','tools-meta');
  const fields = ['Input tokens','Output tokens'].map(label => {
    const input = node('input');
    input.type = 'number';
    input.min = '0';
    input.max = '1000000000000';
    input.step = '1';
    input.value = '0';
    input.addEventListener('input',update);
    const labelNode = node('label','api-token-field',label);
    labelNode.append(input);
    return {labelNode,input};
  });
  const select = dropdown('Published rate',[...choices.keys()],() => key,value => {key=value; update();},value => {
    const rate = choices.get(value);
    return rate.provider + ' · ' + rate.model + ' · ' + rate.label;
  });
  function update() {
    const rate = choices.get(key);
    const [input,output] = fields.map(field => field.input.valueAsNumber);
    const value = estimateCost(rate,input,output);
    cost.textContent = value === null ? 'Enter whole token counts between 0 and 1 trillion.' : dollars.format(value) + ' USD';
    source.textContent = dollars.format(rate.input) + ' input · ' + dollars.format(rate.output) + ' output per million tokens';
    reference.replaceChildren(link('Official rate source',rate.source,'btn','arrow'));
    select.sync();
  }
  update();
  openDrawer('Token cost calculator',box('api-calculator',
    node('p','muted','Estimates use the selected published USD rate. Free allowances, subscriptions, taxes and other charges are outside this estimate.'),
    select.element,source,box('api-calculator-fields',...fields.map(field => field.labelNode)),cost,reference),trigger);
}

export function apisView({config, hash, routeChanged, query}) {
  const data = catalogState('apis',config);
  const params = new URLSearchParams(hash.includes('?') ? hash.slice(hash.indexOf('?') + 1) : '');
  const page = params.get('view') || '';
  const share = page ? null : params.get('api');
  if (routeChanged) opened = false;
  if (!page && query !== linkedQuery) {
    Object.assign(state,{query, group:groups[0],access:'All access types',compatible:'All compatibility',visible:12});
    linkedQuery = query;
  }
  const refresh = button('Refresh catalog',() => load(true),'refresh');
  refresh.id = 'api-refresh';
  const calc = button('Cost calculator',() => calculator(data.data?.records || [],calc),'calculator');
  const header = box('tools-heading',box('',node('h1','','Free AI API Hub'),
    node('p','sub','Compare published limits, access terms and developer setup.')),box('actions',refresh,calc));
  const notice = node('p','tools-meta');
  notice.setAttribute('role','status');
  const nav = node('nav','api-tabs');
  nav.setAttribute('aria-label','API Hub views');
  for (const [label,value] of [['Directory',''],['Saved','saved'],['Pricing & quota history','history']]) {
    const a = anchor(label,value ? '#/apis?view=' + value : '#/apis',value===page?'active':'');
    if (value===page) a.setAttribute('aria-current','page');
    nav.append(a);
  }
  const stats = box('api-stats');
  stats.setAttribute('role','group');
  stats.setAttribute('aria-label','API access groups');
  const summaries = groups.map((label,index) => {
    const value = node('strong','','—');
    const choose = button(label,() => {state.group=label; state.visible=12; update();},['layers','gift','cpu','key'][index]);
    choose.className = 'api-stat';
    choose.setAttribute('aria-label',label);
    choose.append(value);
    stats.append(choose);
    return {choose,value};
  });
  const feedback = node('p','tools-meta');
  feedback.setAttribute('role','status');
  const counter = node('p','tools-meta');
  counter.setAttribute('role','status');
  const result = box('tools-results');
  const searchBox = search(state.query,'Search APIs, models or capabilities…',value => {state.query=value; state.visible=12; update();},'catalog-search');
  const options = box('tools-actions');
  const toolbar = box('tools-toolbar',searchBox,options);
  let saved = new Set(loadHub().saved.apis);
  let custom = [];
  let advanced;
  const compare = button('Compare providers',() => compareProviders(compare),'columns');
  const selected = node('span','tools-meta');
  selected.setAttribute('role','status');
  const tray = box('tools-compare',selected,compare,button('Clear',() => {
    compared.clear();
    update();
    searchBox.querySelector('input').focus();
  }));
  const view = box('tools-module api-hub',header,notice,nav);
  if (page === 'history') {
    const history = box('api-history',node('h2','','Recorded API changes'),monitoringView('apis',config));
    view.append(history);
    refresh.addEventListener('click',() => history.replaceChildren(node('h2','','Recorded API changes'),monitoringView('apis',config)));
  } else view.append(stats,toolbar,tray,counter,feedback,result);

  function controls() {
    const access = [...new Set((data.data?.records || []).map(item => item.access))].sort();
    if (!access.includes(state.access)) state.access = 'All access types';
    custom = [
      ['Access','access',['All access types',...access]],
      ['OpenAI compatibility','compatible',['All compatibility','Documented','Native API','Unknown']]
    ].map(([label,key,values]) => {
      const choice = dropdown(label,values,() => state[key],value => {state[key]=value; state.visible=12; update();});
      return {choice,row:box('api-filter-row',node('span','',label),choice.element)};
    });
    advanced = popup('Filters','sliders',box('tools-filter-panel',...custom.map(x => x.row),
      button('Clear filters',() => {state.access='All access types'; state.compatible='All compatibility'; state.group=groups[0]; state.visible=12; update();})));
    options.replaceChildren(advanced.element);
  }

  function bookmark(item, detail = false, message = feedback) {
    const b = iconButton('',() => {
      const changed = toggleBookmark('apis',item.id);
      if (changed === null) {message.textContent='Could not update browser storage.'; return;}
      saved = new Set(loadHub().saved.apis);
      message.textContent = changed ? 'Saved to My Hub.' : 'Removed from My Hub.';
      syncBookmark(b,item);
      if (page === 'saved') {
        update();
        if (!detail) searchBox.querySelector('input').focus();
      } else for (const match of result.querySelectorAll('[data-api-save]')) {
        if (match.dataset.apiSave === item.id) syncBookmark(match,item);
      }
    },'bookmark');
    b.dataset.apiSave = item.id;
    syncBookmark(b,item);
    return b;
  }

  function syncBookmark(b,item) {
    const included = saved.has(item.id);
    const label = (included ? 'Remove saved API: ' : 'Save API: ') + item.title;
    b.setAttribute('aria-pressed',String(included));
    b.setAttribute('aria-label',label);
    b.title = label;
  }

  function card(item) {
    const detail = button('Details',() => openApi(item,detail),'arrow-right');
    detail.dataset.focusKey = 'api:' + item.id;
    detail.setAttribute('aria-label','Details for ' + item.title);
    const choose = node('input');
    choose.type = 'checkbox';
    choose.checked = compared.has(item.id);
    choose.setAttribute('aria-label','Compare ' + item.title);
    choose.addEventListener('change',() => {
      if (choose.checked && compared.size >= 3) {
        choose.checked = false;
        feedback.textContent = 'Select up to three providers.';
        return;
      }
      if (choose.checked) compared.add(item.id);
      else compared.delete(item.id);
      syncCompare();
    });
    const compareLabel = node('label','tools-compare-check');
    compareLabel.append(choose,document.createTextNode('Compare'));
    const cap = quotaKeys.filter(key => item.facts[key]).map(key => box('api-quota',
      node('span','',key),node('strong','',item.facts[key])));
    const tile = node('article','tools-card api-card');
    tile.append(box('tools-card-top',providerMark(item.provider,local(item)?'cpu':'key'),
      node('p','tools-meta',item.provider),bookmark(item)),
      box('tools-card-copy',node('h2','',item.title),
        box('tools-card-tags',accessChip(item.access),
          ...(compatibility(item) === 'Documented' ? [node('span','tool-chip','OpenAI-compatible')] : [])),
        node('p','',item.facts['Free allowance'] || item.summary),
        ...(item.facts.Billing?[node('p','api-billing','Billing · ' + item.facts.Billing)]:[]),
        ...(cap.length?[box('api-quota-row',...cap),
          ...(item.facts['Quota scope']?[node('small','tools-meta',item.facts['Quota scope'])]:[])]:[])),
      box('tools-card-foot',box('actions',link('Docs',item.source,'btn','arrow'),detail),compareLabel));
    return tile;
  }

  function syncCompare() {
    tray.hidden = !compared.size;
    compare.disabled = compared.size < 2;
    selected.textContent = compared.size + ' selected · Compare two or three providers';
  }

  function compareProviders(trigger) {
    const items = data.data.records.filter(item => compared.has(item.id));
    if (items.length < 2) return;
    const fields = ['Free allowance','Billing','Quota scope',...quotaKeys,'India eligibility','OpenAI compatibility','Pricing'];
    const rows = [['Access',...items.map(item => item.access)],...fields.map(field => [field,
      ...items.map(item => item.facts[field] || 'Unknown')])];
    rows.push(['Source',...items.map(item => link('Official docs',item.source,'','arrow'))]);
    openDrawer('Compare providers',box('api-detail',node('p','muted','Published limits are model- and plan-specific.'),
      table(['Specification',...items.map(item => item.title)],rows,'API comparison')),trigger);
  }

  function models(item) {
    const display = box('api-models tools-detail-section',node('h3','','Available models and aliases'));
    if (item.models?.length) {
      const rows = item.models.map(model => box('api-model-row',link(model.id,model.href,'','arrow'),
        ...(model.alias ? [node('span','tool-chip','Routing alias')] : [])));
      display.append(...rows);
      if (item.models.some(model => model.catalogId)) {
        const catalog = catalogState('models',config);
        function annotate() {
          item.models.forEach((model,index) => {
            const record = catalog.data?.records.find(row => row.id === model.catalogId);
            if (record) rows[index].append(anchor('View in Models',searchHref('models',record.title)));
          });
        }
        if (catalog.pending) catalog.pending.then(annotate);
        else annotate();
      }
    } else display.append(node('p','muted','See the official documentation for supported models.'));
    if (item.id === 'openrouter') {
      const automated = box('api-model-feed');
      display.append(automated);
      loadMonitoring('monitoring',config).then(({data,cached}) => {
        const feed = data.apiModels;
        if (!feed?.lastSuccess) {
          automated.append(node('p','muted',feed?.error ? 'The public model list update failed.' : 'No public model list update has been published yet.'));
          return;
        }
        const stale = Date.now() - Date.parse(feed.lastSuccess) > 48 * 3600000;
        automated.append(node('p','tools-meta',
          (cached || feed.error || stale ? 'Last saved public sample · ' : 'Public free-variant sample checked ') + fmt(feed.lastSuccess)));
        if (!feed.records.length) automated.append(node('p','muted','No free model variants were returned by the source.'));
        else automated.append(box('api-model-feed-ids',...feed.records.map(id => node('code','',id))));
        automated.append(link('Public model source',feed.source,'','arrow'));
      }).catch(() => automated.append(node('p','muted','The public model list is unavailable.')));
    }
    return display;
  }

  function openApi(item, trigger) {
    const message = node('p','tools-meta');
    message.setAttribute('role','status');
    const manual = node('input','offers-share-url');
    manual.hidden = true;
    manual.readOnly = true;
    manual.setAttribute('aria-label','API share link');
    const shareButton = button('Copy share link',async () => {
      const url = new URL(location.href);
      url.hash = apiHref(item.id);
      try {
        await navigator.clipboard.writeText(url.href);
        manual.hidden = true;
        message.textContent = 'API link copied.';
      } catch {
        manual.hidden = false;
        manual.value = url.href;
        manual.focus();
        manual.select();
        message.textContent = 'Copy the selected API link.';
      }
    },'share');
    const follows = () => loadHub().watches.some(w => w.group === 'apis' && w.id === item.id);
    const follow = button(follows()?'Unfollow':'Follow',() => {
      const updated = toggleWatch('apis',item.id,item.title);
      if (updated === null) {message.textContent='Could not update your watchlist.'; return;}
      follow.lastChild.textContent = updated?'Unfollow':'Follow';
      message.textContent = updated?'Added to your watchlist.':'Removed from your watchlist.';
    });
    const docs = box('actions',link('Official documentation',item.source,'btn','arrow'),
      ...item.links.filter(entry => entry.href !== item.source).map(entry => link(entry.label,entry.href,'btn','arrow')));
    const terms = [['Access',item.access],...Object.entries(item.facts),
      ...(!item.facts.Pricing ? [['Pricing','Check the linked official terms for current model or plan rates.']] : []),
      ...quotaKeys.filter(key => !item.facts[key]).map(key => [key,'Unknown in reviewed docs'])];
    const history = node('details','offers-change-history');
    history.append(node('summary','','Provider pricing & quota history'));
    history.addEventListener('toggle',() => {
      if (history.open && history.children.length === 1) history.append(monitoringView('apis',config,undefined,'apis:' + item.id));
    });
    openDrawer(item.title,box('api-detail',
      box('tools-detail-brand',providerMark(item.provider,'key'),node('strong','',item.provider),accessChip(item.access)),
      node('p','tools-meta',item.verified ? 'Sources reviewed ' + fmt(item.verified) : 'Individual review date unavailable'),
      node('p','',item.summary),factsList(terms),box('tools-detail-section',node('h3','','Official links'),docs),
      box('actions',bookmark(item,true,message),follow,shareButton),manual,message,models(item),
      box('tools-detail-section',node('h3','','Setup examples'),scripts(item)),history),trigger);
  }

  function update() {
    const records = data.data?.records || [];
    refresh.lastChild.textContent = data.pending ? 'Refreshing…' : 'Refresh catalog';
    refresh.setAttribute('aria-disabled',String(Boolean(data.pending)));
    calc.disabled = !records.some(item => item.rates?.length);
    if (data.data) for (const id of compared) if (!records.some(item => item.id === id)) compared.delete(id);
    notice.textContent = data.data ? [
      data.error ? 'Refresh failed. Showing the last validated catalog.' : '',
      Date.now() - Date.parse(data.data.checked) > 30 * 86400000 ? 'Source review overdue.' : '',
      'Catalog sources reviewed ' + fmt(data.data.checked)
    ].filter(Boolean).join(' ') : data.pending ? 'Loading API catalog…' : 'API catalog unavailable.';
    if (page === 'history') return;
    const totals = [records.length,records.filter(allowance).length,records.filter(local).length,records.filter(paid).length];
    summaries.forEach(({choose,value},index) => {
      value.textContent = data.data ? String(totals[index]) : '—';
      choose.disabled = !data.data;
      choose.setAttribute('aria-pressed',String(state.group === groups[index]));
      choose.setAttribute('aria-description',data.data ? totals[index] + ' providers' : 'Count unavailable');
    });
    custom.forEach(({choice}) => choice.sync());
    const activeFilters = Number(state.access !== 'All access types') + Number(state.compatible !== 'All compatibility');
    advanced.labelNode.textContent = activeFilters ? 'Filters (' + activeFilters + ')' : 'Filters';
    advanced.trigger.disabled = !records.length;
    syncCompare();
    if (!data.data) {
      counter.textContent = '';
      result.replaceChildren(data.pending ? box('tools-grid tools-skeleton',box(''),box(''),box('')) :
        smallEmpty('Could not load APIs','Refresh the published catalog to try again.',button('Retry',() => load(true),'refresh')));
      return;
    }
    const q = state.query.trim().toLowerCase();
    const flags = [() => true,allowance,local,paid];
    const items = records.filter(item => flags[groups.indexOf(state.group)](item) &&
      (state.access === 'All access types' || item.access === state.access) &&
      (state.compatible === 'All compatibility' || compatibility(item) === state.compatible) &&
      (page !== 'saved' || saved.has(item.id)) && (!q || catalogSearchText(item).includes(q) ||
        (item.models || []).some(model => model.id.toLowerCase().includes(q))));
    counter.textContent = items.length + ' of ' + records.length + ' providers · Published limits, not remaining account usage';
    if (!items.length) {
      const emptyTitle = !records.length?'No APIs published':page==='saved'&&!saved.size?'No saved APIs':'No matching providers';
      result.replaceChildren(smallEmpty(emptyTitle,
        emptyTitle==='No saved APIs'?'Bookmark an API to find it here and in My Hub.':'Try another search or clear your filters.',
        emptyTitle==='No saved APIs'?anchor('Browse APIs','#/apis'):null));
      return;
    }
    result.replaceChildren(box('tools-grid',...items.slice(0,state.visible).map(card)));
    if (items.length > state.visible) result.append(button('Show more providers',() => {
      const index = state.visible;
      state.visible += 12;
      update();
      result.querySelectorAll('.api-card')[index]?.querySelector('button')?.focus();
    }));
  }

  async function load(force = false) {
    if (force && data.pending) return;
    catalogState('apis',config,force);
    if (!advanced && page !== 'history') controls();
    update();
    if (data.pending) {
      await data.pending;
      if (!view.isConnected) return;
      if (page !== 'history') controls();
      update();
    }
    if (share && data.data && !opened) queueMicrotask(() => {
      if (!view.isConnected || opened || document.querySelector('dialog[open]')) return;
      const item = data.data.records.find(row => row.id === share);
      if (!item) {feedback.textContent='This shared API is unavailable.';return;}
      opened = true;
      const trigger = [...result.querySelectorAll('[data-focus-key]')].find(b => b.dataset.focusKey === 'api:' + item.id) || searchBox.querySelector('input');
      openApi(item,trigger);
    });
  }

  load();
  return view;
}
