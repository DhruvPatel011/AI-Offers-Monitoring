import { modelMark } from './brand.mjs';
import { catalogSearchText, catalogState } from './catalog.mjs';
import { calendarDate, fmt, formatDate } from './data.mjs';
import { openDrawer } from './drawer.mjs';
import { dropdown, popup } from './filter-controls.mjs';
import { loadHub, toggleBookmark, toggleWatch } from './hub-state.mjs';
import { openModelComparison } from './model-compare.mjs';
import { loadMonitoring, monitoringView } from './monitoring.mjs';
import { readPreference, writePreference } from './preferences.mjs';
import { recordHref, searchHref } from './routes.mjs';
import { accessChip, box, button, icon, iconButton as glyph, link, node, scrollableCode, search, table } from './ui.mjs';

const categories = [
  ['All models','layers'], ['Coding','git'], ['Reasoning','cpu'], ['Multimodal','image'],
  ['Downloadable weights','download'], ['Local inference','settings'], ['Free API','key']
];
const defaults = {query:'', category:'All models', provider:'All providers', variant:'All variants',
  modality:'All modalities', context:'Any context', calling:'Any tool support'};
const state = {...defaults,layout:readPreference('aow-model-layout','Table') === 'Grid' ? 'Grid' : 'Table',visible:16};
const selected = new Set();
let previousQuery = '';
let openedShare = false;
const recentDate = item => /^\d{4}-\d{2}-\d{2}$/.test(item.facts.Release || '') ? item.facts.Release : '';
const freeAPI = item => item.hosting?.some(host => host.free === true) || false;
const modelVariant = item => item.variant || item.facts.Variant || 'Unknown';
const capabilities = item => (item.tags || []).filter(tag => ['Coding','Reasoning','Tool calling'].includes(tag));
const modelMeta = item => [item.provider,modelVariant(item)].join(' · ');
const compact = value => new Intl.NumberFormat('en-IN').format(value);
const aliases = new Map([['tools','tool calling'],['vision','image'],['code','coding']]);
const threshold = {'32K+ tokens':32000,'128K+ tokens':128000,'256K+ tokens':256000,'1M+ tokens':1000000};
export const modelHref = id => recordHref('models', id);

export function modelScore(item, query) {
  const phrase = query.trim().toLowerCase();
  if (!phrase) return 0;
  const title = item.title.toLowerCase();
  const id = item.facts['Model ID']?.toLowerCase();
  if (title === phrase || id === phrase) return 0;
  if (title.startsWith(phrase) || id?.startsWith(phrase)) return 1;
  if (title.includes(phrase) || id?.includes(phrase)) return 2;
  const haystack = catalogSearchText(item);
  return phrase.split(/\s+/).every(term => haystack.includes(aliases.get(term) || term)) ? 3 : Infinity;
}

export function matchesModel(item, filter) {
  if (filter.provider !== 'All providers' && item.provider !== filter.provider) return false;
  if (filter.variant !== 'All variants' && modelVariant(item) !== filter.variant) return false;
  if (filter.modality !== 'All modalities' && !item.modalities?.includes(filter.modality)) return false;
  if (filter.context !== 'Any context' && !(item.contextTokens >= threshold[filter.context])) return false;
  if (filter.calling === 'Documented tool calling' && !item.tags?.includes('Tool calling')) return false;
  if (filter.category === 'All models') return true;
  if (filter.category === 'Multimodal') return (item.modalities?.length || 0) > 1;
  if (filter.category === 'Free API') return freeAPI(item);
  if (filter.category === 'Downloadable weights') return item.access === 'Downloadable weights';
  return item.tags?.includes(filter.category) || false;
}

function internal(label,href,cls='btn') {
  const a = node('a',cls,label);
  a.href=href;
  return a;
}

function emptyPanel(title,description,action) {
  const panel=box('tools-empty',icon('cpu'),box('',node('h2','',title),node('p','muted',description)));
  if (action) panel.append(action);
  return panel;
}

function section(title,content) {
  return box('tools-detail-section',node('h3','',title),content);
}

function publicAvailability(config) {
  const content=box('model-availability');
  const status=node('p','tools-meta','Loading published availability…');
  status.setAttribute('role','status');
  content.append(status);
  loadMonitoring('monitoring',config).then(({data,cached})=>{
    const feed=data.apiModels;
    if (!feed?.lastSuccess) {
      status.textContent=feed?.error?'Last public availability check failed.':'No scheduled availability update has been published yet.';
      return;
    }
    const stale=cached || feed.error || Date.now()-Date.parse(feed.lastSuccess)>48*3600000;
    status.textContent=(stale?'Last saved public sample · ':'Public sample checked ') + fmt(feed.lastSuccess);
    if (!feed.records.length) {
      content.append(node('p','muted','The public feed returned no free variants.'));
      return;
    }
    content.append(table(['OpenRouter routing ID','Advertised context'],feed.records.map(id=>[
      node('code','',id),feed.contexts?.[id] ? compact(feed.contexts[id])+' tokens' : 'Unknown'
    ]),'OpenRouter free variants'));
  }).catch(()=>{status.textContent='Published availability is unavailable.';});
  return content;
}

export function modelsView({config,query,hash,routeChanged,today}) {
  const data=catalogState('models',config);
  const params=new URLSearchParams(hash.includes('?')?hash.slice(hash.indexOf('?')+1):'');
  const page=['releases','saved','history','availability'].includes(params.get('view'))?params.get('view'):'';
  const shared=page?null:params.get('model');
  if (routeChanged) openedShare=false;
  if (!page && query!==previousQuery) {
    Object.assign(state,defaults,{query,visible:16});
    previousQuery=query;
  }

  const refresh=button('Refresh catalog',()=>load(true),'refresh');
  refresh.id='model-refresh';
  const notice=node('p','tools-meta');
  notice.setAttribute('role','status');
  const view=box('tools-module model-explorer',box('tools-heading',box('',node('h1','','AI Model Explorer'),
    node('p','sub','Compare documented model versions, capabilities and deployment options.')),refresh),notice);
  const tabs=node('nav','api-tabs model-tabs');
  tabs.setAttribute('aria-label','Models views');
  for (const [label,value] of [['Directory',''],['Latest releases','releases'],['Saved','saved'],['History','history'],['API availability','availability']]) {
    const a=internal(label,value?'#/models?view='+value:'#/models',page===value?'active':'');
    if (page===value) a.setAttribute('aria-current','page');
    tabs.append(a);
  }
  view.append(tabs);

  const stats=box('api-stats model-stats');
  const counts=['Models','Providers','Downloadable weights','With verified free API'].map((label,i)=>{
    const count=node('strong','','—');
    stats.append(box('api-stat',icon(['cpu','layers','download','key'][i]),node('span','',label),count));
    return count;
  });
  const toolbar=box('tools-toolbar');
  const searchBox=search(state.query,'Search model names, IDs or capabilities…',value=>{
    state.query=value;
    state.visible=16;
    update();
  },'catalog-search');
  const searchField=searchBox.querySelector('input');
  const controls=box('tools-actions');
  toolbar.append(searchBox,controls);
  const categoryBar=box('tools-collections model-categories');
  categoryBar.setAttribute('role','group');
  categoryBar.setAttribute('aria-label','Model categories');
  const categoryButtons=categories.map(([name,symbol])=>{
    const b=button(name,()=>{state.category=name;state.visible=16;update();},symbol);
    b.className='filter';
    categoryBar.append(b);
    return [name,b];
  });
  const results=box('tools-results');
  const count=node('p','tools-meta');
  count.setAttribute('role','status');
  const feedback=node('p','tools-meta');
  feedback.setAttribute('role','status');
  const compare=button('Compare models',()=>openModelComparison(chosen(),compare),'columns');
  compare.dataset.focusKey='model-compare';
  const summary=node('span','tools-meta');
  summary.setAttribute('role','status');
  const chips=box('model-selection');
  const tray=box('tools-compare model-tray',summary,chips,box('actions',compare,button('Clear',()=>{
    selected.clear();update();searchField.focus();
  })));
  const scrollTip=node('p','tools-meta model-scroll-tip','Scroll the table for access, pricing and lifecycle.');
  let saved=new Set(loadHub().saved.models);
  let advanced;
  let fields=[];
  const layouts=['Table','Grid'].map(value=>[value,glyph(value+' view',()=>{
    state.layout=value;writePreference('aow-model-layout',value);update();
  },value==='Table'?'list':'dashboard')]);
  const layoutToggle=box('tools-layout',...layouts.map(([,b])=>b));
  layoutToggle.setAttribute('role','group');
  layoutToggle.setAttribute('aria-label','Model layout');
  let secondary;
  if (page==='availability') {
    secondary=box('model-secondary',node('h2','','OpenRouter availability'),
      node('p','muted','Scheduled public metadata for up to 12 free routing variants. Router context is specific to the listed ID.'),
      internal('OpenRouter in APIs','#/apis?api=openrouter'), publicAvailability(config));
    view.append(secondary);
  } else if (page==='history') {
    secondary=box('model-secondary',node('h2','','Recorded model changes'), monitoringView('models',config));
    view.append(secondary);
  } else view.append(stats,categoryBar,toolbar,tray,count,feedback,scrollTip,results);

  function buildFilters() {
    const records=data.data?.records||[];
    const distinct=values=>[...new Set(values)].sort((a,b)=>a.localeCompare(b));
    fields=[
      ['Provider','provider',['All providers',...distinct(records.map(item=>item.provider))]],
      ['Variant','variant',['All variants',...distinct(records.map(modelVariant))]],
      ['Input','modality',['All modalities',...distinct(records.flatMap(item=>item.modalities||[]))]],
      ['Context','context',['Any context',...Object.keys(threshold)]],
      ['Tool calling','calling',['Any tool support','Documented tool calling']]
    ].map(([label,key,values])=>{
      if (!values.includes(state[key])) state[key]=defaults[key];
      const choice=dropdown(label,values,()=>state[key],value=>{state[key]=value;state.visible=16;update();});
      return {choice,row:box('tools-filter-row model-filter-row',node('span','',label),choice.element)};
    });
    advanced=popup('Filters','sliders',box('tools-filter-panel',...fields.map(field=>field.row),
      button('Clear filters',()=>reset(false))));
    controls.replaceChildren(advanced.element,layoutToggle);
  }

  function reset(clearSearch) {
    Object.assign(state,defaults,{query:clearSearch?'':state.query,visible:16});
    if (clearSearch) searchField.value='';
    update();
  }

  function syncBookmark(control,item) {
    const on=saved.has(item.id);
    const label=(on?'Remove saved model: ':'Save model: ')+item.title;
    control.setAttribute('aria-pressed',String(on));
    control.setAttribute('aria-label',label);
    control.title=label;
  }

  function bookmark(item,fromDrawer=false,report=feedback) {
    const control=glyph('',()=>{
      const result=toggleBookmark('models',item.id);
      if (result===null) {report.textContent='Could not update browser storage.';return;}
      saved=new Set(loadHub().saved.models);
      syncBookmark(control,item);
      report.textContent=result?'Saved to My Hub.':'Removed from My Hub.';
      if (page==='saved') {
        update();
        if (!fromDrawer) searchField.focus();
      } else for (const match of results.querySelectorAll('[data-model-bookmark]')) {
        if (match.dataset.modelBookmark===item.id) syncBookmark(match,item);
      }
    },'bookmark');
    control.dataset.modelBookmark=item.id;
    syncBookmark(control,item);
    return control;
  }

  function detailsButton(item) {
    const b=button('Details',()=>details(item,b),'arrow-right');
    b.setAttribute('aria-label','Details for '+item.title);
    b.dataset.focusKey='model:'+item.id;
    return b;
  }

  function check(item) {
    const input=node('input');
    input.type='checkbox';
    input.checked=selected.has(item.id);
    input.setAttribute('aria-label','Compare '+item.title);
    input.dataset.modelCheck=item.id;
    input.addEventListener('change',()=>{
      if (input.checked && selected.size>=4) {
        input.checked=false;
        feedback.textContent='Choose up to four models.';
        return;
      }
      if (input.checked) selected.add(item.id);
      else selected.delete(item.id);
      comparison();
    });
    const label=node('label','tools-compare-check');
    label.append(input,document.createTextNode('Compare'));
    return label;
  }

  function chosen() {
    return (data.data?.records||[]).filter(item=>selected.has(item.id));
  }

  function comparison() {
    const picked=chosen();
    tray.hidden=!picked.length;
    compare.disabled=picked.length<2;
    summary.textContent=picked.length+' selected · Compare two to four models';
    chips.replaceChildren(...picked.map(item=>{
      const remove=button(item.title,()=>{
        selected.delete(item.id);
        const match=[...results.querySelectorAll('[data-model-check]')].find(input=>input.dataset.modelCheck===item.id);
        if (match) match.checked=false;
        comparison();
        (picked.length>2?compare:match||searchField).focus();
      },'close');
      remove.setAttribute('aria-label','Remove '+item.title+' from comparison');
      remove.classList.add('model-selected-chip');
      return remove;
    }));
  }

  function identity(item) {
    return box('model-identity',modelMark(item),box('',node('strong','',item.title),node('p','tools-meta',modelMeta(item))));
  }

  function modelTable(items) {
    return table(['Model','Context / parameters','Capabilities','Access','Pricing','Lifecycle','Actions'],items.map(item=>[
      identity(item),box('',node('p','',item.facts.Context||'Unknown'),node('p','tools-meta',item.facts.Parameters||'Parameters unknown')),
      box('',node('p','',(item.modalities||[]).join(' · ')||item.facts.Modalities||'Unknown inputs'),
        node('p','tools-meta',capabilities(item).join(' · '))),
      box('',accessChip(item.access),...(freeAPI(item)?[node('p','tools-meta','Free plan documented')]:[])),
      item.facts['Hosted pricing']|| (item.access==='Downloadable weights'?'Deployment costs vary':'Check official rates'),
      box('',node('p','',item.facts.Lifecycle||'Unknown'),node('p','tools-meta',recentDate(item) ? formatDate(recentDate(item)) : '')),
      box('model-table-actions',check(item),box('actions',detailsButton(item),bookmark(item)))
    ]),'Model directory');
  }

  function modelGrid(items) {
    return box('tools-grid',...items.map(item=>{
      const card=node('article','tools-card model-card');
      card.append(box('tools-card-top',modelMark(item),node('p','tools-meta',modelMeta(item)),bookmark(item)),
        box('tools-card-copy',node('h2','',item.title),node('p','',item.summary),
          box('tools-card-tags',accessChip(item.access),node('span','tool-chip',item.facts.Context||'Context unknown'))),
        box('tools-card-foot',detailsButton(item),check(item)));
      return card;
    }));
  }

  function details(item,trigger) {
    const message=node('p','tools-meta');
    message.setAttribute('role','status');
    const manual=node('input','offers-share-url');
    manual.readOnly=true;
    manual.hidden=true;
    manual.setAttribute('aria-label','Copyable model text');
    const copy=async (value,label)=>{
      try {
        await navigator.clipboard.writeText(value);
        manual.hidden=true;
        message.textContent=label+' copied.';
      } catch {
        manual.value=value;manual.hidden=false;manual.focus();manual.select();
        message.textContent='Copy the selected '+label.toLowerCase()+'.';
      }
    };
    const actions=box('actions',bookmark(item,true,message));
    if(item.facts['Model ID']) actions.append(button('Copy model ID',()=>copy(item.facts['Model ID'],'Model ID'),'download'));
    actions.append(button('Copy share link',()=>{
      const url=new URL(location.href);url.hash=modelHref(item.id);copy(url.href,'Model link');
    },'share'));
    const following=()=>loadHub().watches.some(watch=>watch.group==='models'&&watch.id===item.id);
    const follow=button(following()?'Unfollow':'Follow',()=>{
      const value=toggleWatch('models',item.id,item.title);
      if(value===null){message.textContent='Could not update your watchlist.';return;}
      follow.lastChild.textContent=value?'Unfollow':'Follow';
      message.textContent=value?'Added to My Hub watchlist.':'Removed from My Hub watchlist.';
    });
    actions.append(follow);

    const facts=node('dl','detail-terms');
    const terms=[['Access',item.access],...Object.entries(item.facts),
      ...['Parameters','Context','License','Hosted pricing'].filter(key=>!item.facts[key]).map(key=>[key,'Unknown in this record'])];
    for (const [name,value] of terms) facts.append(node('dt','',name),node('dd','',calendarDate(value) ? formatDate(value) : value));
    const benchmarks=item.benchmarks.length ? table(['Evaluation','Method','Evaluator','Score'],item.benchmarks.map(row=>
      [row.name,row.method,row.evaluator,link(row.score,row.source)]),'Published benchmarks') :
      node('p','muted','No benchmark with recorded methodology for this variant.');
    const hosting=item.hosting?.length ? box('model-hosts',...item.hosting.map(host=>box('actions',
      link(host.label,host.url,'btn','arrow'),internal('View API terms','#/apis?api='+encodeURIComponent(host.apiId))))) :
      node('p','muted','No exact hosted variant is linked in this record.');
    const setup=item.access==='Downloadable weights'? box('model-local',node('p','muted',
      'Review the publisher’s license, runtime instructions and hardware requirements for this variant.'),
      link(item.setup?'Official local setup':'Model card and setup',item.setup?.url||item.source,'btn','arrow')) :
      node('p','muted','This record describes a hosted version.');
    if (item.setup?.command) {
      const code=scrollableCode('Setup command', node('code','',item.setup.command));
      setup.append(code,box('actions',button('Copy setup command',()=>copy(item.setup.command,'Setup command'))));
    }
    const official=box('actions',link('Official model source',item.source,'btn','arrow'),
      ...item.links.filter(row=>row.href!==item.source).map(row=>link(row.label,row.href,'btn','arrow')));
    if(item.announcement) official.append(link('Official release source',item.announcement,'btn','arrow'));
    if(['OpenAI','Google','Google Gemini'].includes(item.provider)&&item.family) {
      const news=catalogState('news',config);
      const label=item.family.toLowerCase();
      const match=()=>news.data?.records.find(row=>row.provider.toLowerCase()===(item.provider.startsWith('Google')?'google':'openai') &&
        row.title.toLowerCase().includes(label));
      const append=()=>{const post=match();if(post)official.append(internal('Related update in News',searchHref('news',post.title)));};
      if(news.pending) news.pending.then(append);else append();
    }
    const related=(data.data?.records||[]).filter(row=>row.id!==item.id&&item.family&&row.family===item.family).slice(0,3);
    const history=node('details','offers-change-history');
    history.append(node('summary','','Verified catalog change history'));
    history.addEventListener('toggle',()=>{
      if(history.open&&history.children.length===1)history.append(monitoringView('models',config,undefined,'models:'+item.id));
    });
    openDrawer(item.title,box('model-detail',identity(item),
      node('p','tools-meta',item.verified?'Sources reviewed '+fmt(item.verified):'Individual review date unavailable'),
      node('p','',item.summary),actions,manual,message,section('Specifications and pricing',facts),section('Published benchmarks',benchmarks),
      section('Hosting providers',hosting),section('Local setup',setup),section('Official links and announcements',official),
      ...(related.length?[section('Related models',box('actions',...related.map(row=>internal(row.title,modelHref(row.id)))))]:[]),history),trigger);
  }

  function update() {
    const records=data.data?.records||[];
    refresh.lastChild.textContent=data.pending?'Refreshing…':'Refresh catalog';
    refresh.setAttribute('aria-disabled',String(Boolean(data.pending)));
    notice.textContent=data.data?[
      data.error?'Refresh failed. Showing the last validated catalog.':'',
      Date.now()-Date.parse(data.data.checked)>30*86400000?'Source review overdue.':'',
      'Catalog sources reviewed '+fmt(data.data.checked)
    ].filter(Boolean).join(' '):data.pending?'Loading model catalog…':'Model catalog unavailable.';
    if(secondary)return;
    const totals=[records.length,new Set(records.map(item=>item.provider)).size,records.filter(item=>item.access==='Downloadable weights').length,records.filter(freeAPI).length];
    counts.forEach((element,i)=>{element.textContent=data.data?String(totals[i]):'—';});
    categoryButtons.forEach(([name,b])=>{
      const on=state.category===name;b.classList.toggle('active',on);b.setAttribute('aria-pressed',String(on));
    });
    layouts.forEach(([value,b])=>b.setAttribute('aria-pressed',String(state.layout===value)));
    fields.forEach(({choice})=>choice.sync());
    const filters=Object.keys(defaults).filter(key=>!['query','category'].includes(key)&&state[key]!==defaults[key]).length;
    advanced.trigger.disabled=!data.data;
    advanced.labelNode.textContent=filters?'Filters ('+filters+')':'Filters';
    if(data.data)for(const id of selected)if(!records.some(item=>item.id===id))selected.delete(id);
    comparison();
    scrollTip.hidden=true;
    if(!data.data) {
      count.textContent='';
      if(data.pending) {
        const placeholder=box('model-skeleton',box(''),box(''),box(''));
        placeholder.setAttribute('aria-hidden','true');
        results.replaceChildren(placeholder);
      } else results.replaceChildren(emptyPanel('Could not load models','Refresh to try the published catalog again.',button('Retry',()=>load(true),'refresh')));
      return;
    }
    const items=records.map(item=>[item,modelScore(item,state.query)]).filter(([item,score])=>
      Number.isFinite(score)&&matchesModel(item,state)&&(page!=='saved'||saved.has(item.id))&&
      (page!=='releases'||recentDate(item)&&recentDate(item)<=today));
    items.sort(([a,scoreA],[b,scoreB])=>scoreA-scoreB || (page==='releases'?recentDate(b).localeCompare(recentDate(a)):0));
    count.textContent=items.length+' of '+records.length+' models'+(page==='releases'?' · Documented release dates':'');
    if(!items.length) {
      const title=!records.length?'No models published':page==='saved'&&!saved.size?'No saved models':'No matching models';
      results.replaceChildren(emptyPanel(title,title==='No saved models'?'Save a model to find it here and in My Hub.':'Try another search or reset your filters.',
        title==='No saved models'?internal('Browse models','#/models'):records.length?button('Reset filters',()=>{reset(true);searchField.focus();}):null));
      return;
    }
    const visible=items.slice(0,state.visible).map(([item])=>item);
    scrollTip.hidden=state.layout!=='Table';
    results.replaceChildren(state.layout==='Table'?modelTable(visible):modelGrid(visible));
    if(items.length>state.visible)results.append(button('Show more models',()=>{
      const index=state.visible;state.visible+=16;update();
      results.querySelectorAll('[data-focus-key^="model:"]')[index]?.focus();
    }));
  }

  async function load(force=false) {
    if(force&&data.pending)return;
    catalogState('models',config,force);
    if(!advanced&&!secondary)buildFilters();
    if(force&&secondary) {
      secondary.lastElementChild.replaceWith(page==='history'?monitoringView('models',config):publicAvailability(config));
    }
    update();
    if(data.pending) {
      await data.pending;
      if(!view.isConnected)return;
      if(!secondary)buildFilters();
      update();
    }
    if(shared&&data.data&&!openedShare)queueMicrotask(()=>{
      if(!view.isConnected||openedShare||document.querySelector('dialog[open]'))return;
      const item=data.data.records.find(row=>row.id===shared);
      if(!item){feedback.textContent='This shared model is unavailable.';return;}
      openedShare=true;
      const trigger=[...results.querySelectorAll('[data-focus-key]')].find(b=>b.dataset.focusKey==='model:'+item.id)||searchField;
      details(item,trigger);
    });
  }

  load();
  return view;
}
