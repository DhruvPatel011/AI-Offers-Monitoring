import { modelMark, productMark, providerMark } from './brand.mjs';
import { fmt } from './data.mjs';
import { activeOffer, offerStatus } from './offer-lifecycle.mjs';
import { dropdown } from './filter-controls.mjs';
import { choiceField, compactEmpty, confirmDrawer, editDrawer, field, formatDay, internal } from './hub-controls.mjs';
import { bookmarkGroups, bookmarkKey, loadHub, toggleBookmark } from './hub-state.mjs';
import { newsDay, newsProvider } from './news-data.mjs';
import { recordHref } from './routes.mjs';
import { box, button, link, node, search } from './ui.mjs';

const labels={offers:'Offers',tools:'Tools',apis:'APIs',models:'Models',news:'News',developer:'Developer'};
const icons={offers:'gift',tools:'layers',apis:'key',models:'cpu',news:'globe',developer:'git'};
const keyName = value => value.trim().replace(/\s+/g,' ').toLowerCase();
export const providerKey = value => keyName(newsProvider(value));
const noCollection='__none';
const allCollections='__all';
export function savedRecords(state, catalog) {
  const meta=new Map(state.bookmarkDetails.map(entry=>[bookmarkKey(entry.group,entry.id),entry]));
  return bookmarkGroups.flatMap(group=>state.saved[group].slice().reverse().map(id=>{
    const item=catalog[group]?.find(entry=>entry.id===id);
    return {group,id,item,title:item?.title||id,meta:meta.get(bookmarkKey(group,id))};
  }));
}

function recordMark(group,item) {
  if (!item) return providerMark('',icons[group] || 'bookmark');
  return group==='models' ? modelMark(item) : productMark(item, icons[group]);
}

export function compactResource(row) {
  return box('hub-line',recordMark(row.group,row.item),box('hub-line-copy',
    internal(row.title,row.item?recordHref(row.group,row.id):'#/'+row.group,'hub-text-link'),
    node('p','tools-meta',labels[row.group]+(row.item?' · '+row.item.provider:' · Outside the current catalog'))));
}

function preference(label, values, get, set, show) {
  const choice=dropdown(label,values,get,value=>{set(value);choice.sync();},show);
  choice.sync();
  return choice.element;
}

export function followingUpdates(state, catalog, today) {
  const watched=new Set(state.watches.flatMap(watch=>{
    const label=watch.group==='provider'?watch.id:catalog[watch.group]?.find(item=>item.id===watch.id)?.provider;
    return label?[providerKey(label)]:[];
  }));
  const followed = item => watched.has(providerKey(item.provider));
  return [
    ...(catalog.news||[]).filter(followed).map(item=>({item,group:'news',label:'Official news',date:newsDay(item.published)})),
    ...(catalog.models||[]).filter(item=>followed(item) && /^\d{4}-\d{2}-\d{2}$/.test(item.facts.Release||'') && item.facts.Release<=today)
      .map(item=>({item,group:'models',label:'Model release',date:item.facts.Release})),
    ...(catalog.offers||[]).filter(item=>followed(item) && offerStatus(item, today)===activeOffer &&
      item.start!=='Unknown' && item.start<=today)
      .map(item=>({item,group:'offers',label:'Reviewed offer',date:item.start}))
  ].sort((a,b)=>b.date.localeCompare(a.date)).slice(0,8);
}

export function watchlistView(context, filters) {
  const {state,catalog,today,commit,display,loading,sourceProviders}=context;
  const followed=new Map(state.watches.filter(watch=>watch.group==='provider').map(watch=>[providerKey(watch.id),watch]));
  const names=new Map();
  for (const name of [...sourceProviders, ...Object.values(catalog).flatMap(rows=>rows.map(item=>item.provider)),
    ...[...followed.values()].map(watch=>watch.id)]) {
    if (name) names.set(providerKey(name), newsProvider(name));
  }
  const list=box('hub-watch-grid');
  const summary=node('p','tools-meta');
  summary.setAttribute('role','status');
  const searchBox=search(filters.watchQuery,'Search providers…',value=>{filters.watchQuery=value;update();},'hub-search');
  const mode=preference('Providers',['All providers','Following','Discover'],()=>filters.watchMode,value=>{filters.watchMode=value;update();});
  const feed=followingUpdates(state,catalog,today);
  function update() {
    const query=keyName(filters.watchQuery);
    const visible=[...names].filter(([key,name])=>key.includes(query)||keyName(name).includes(query))
      .filter(([key])=>filters.watchMode==='All providers'||followed.has(key)===(filters.watchMode==='Following'))
      .sort(([a],[b])=>Number(followed.has(b))-Number(followed.has(a))||a.localeCompare(b));
    summary.textContent=visible.length+' '+(visible.length===1?'provider':'providers');
    list.replaceChildren(...visible.map(([key,name])=>{
      const isFollowed=followed.has(key);
      const action=button(isFollowed?'Unfollow':'Follow',()=>commit(current=>{
        const matches=watch=>watch.group==='provider'&&providerKey(watch.id)===key;
        return {...current,watches:isFollowed?current.watches.filter(watch=>!matches(watch)):
          current.watches.some(matches)?current.watches:[...current.watches,{group:'provider',id:name,name}]};
      },isFollowed?'Provider unfollowed.':'Provider followed.'),isFollowed?'check':'plus');
      action.setAttribute('aria-pressed',String(isFollowed));
      action.setAttribute('aria-label',(isFollowed?'Unfollow ':'Follow ')+name);
      action.dataset.focusKey='hub-watch:'+key;
      const newest=(catalog.news||[]).find(item=>providerKey(item.provider)===key);
      const card=node('article','hub-provider-card');
      card.append(box('hub-provider-head',providerMark(name,'globe'),node('h3','',name),action));
      if (newest) card.append(internal(newest.title,recordHref('news',newest.id),'hub-text-link'),
        node('p','tools-meta',formatDay(newsDay(newest.published))));
      return card;
    }));
    if(!visible.length) list.append(compactEmpty(loading?'Loading providers':'No matching providers',
      loading?'Reading published catalogs.':'Change the provider filter or search.'));
  }
  update();
  const articleWatches=state.watches.filter(watch=>watch.group!=='provider');
  const entityRows=articleWatches.map(watch=>{
    const record=catalog[watch.group]?.find(item=>item.id===watch.id);
    const stop=button('Unfollow',()=>commit(current=>({...current,watches:current.watches.filter(row=>
      row.group!==watch.group||row.id!==watch.id)}),'Resource unfollowed.'));
    stop.setAttribute('aria-label','Unfollow '+watch.name);
    return box('hub-line',recordMark(watch.group,record),box('hub-line-copy',
      internal(watch.name,record?recordHref(watch.group,watch.id):'#/'+watch.group,'hub-text-link'),
      node('p','tools-meta',labels[watch.group])),stop);
  });
  const updates=feed.length?box('hub-lines',...feed.map(({item,group,label,date})=>
    box('hub-line',recordMark(group,item),box('hub-line-copy',internal(item.title,recordHref(group,item.id),'hub-text-link'),
      node('p','tools-meta',item.provider+' · '+label+' · '+formatDay(date)))))):
    compactEmpty('No matching updates',state.watches.length?'Updates appear when published records match your follows.':'Follow a provider to personalize this feed.');
  return box('hub-stack',box('hub-section-head',node('h2','','Watchlist'),node('p','tools-meta',followed.size+' providers followed')),
    display('Updates for your follows',updates),
    ...(entityRows.length?[display('Followed resources',box('hub-lines',...entityRows))]:[]),
    box('hub-toolbar',searchBox,mode),summary,list);
}

export function bookmarksView(context, filters) {
  const {state,catalog,commit,display,loading,onState}=context;
  const rows=box('hub-bookmark-rows hub-lines');
  const count=node('p','tools-meta');
  count.setAttribute('role','status');
  const searchBox=search(filters.savedQuery,'Search saved items or notes…',value=>{filters.savedQuery=value;update();},'hub-search');
  const collectionNames=new Map(state.collections.map(row=>[row.id,row.name]));
  const kind=preference('Resource type',['All resources',...bookmarkGroups],()=>filters.savedGroup,value=>{
    filters.savedGroup=value;update();
  }, key=>labels[key]||key);
  const collections=preference('Collection',[allCollections,noCollection,...collectionNames.keys()],()=>filters.collection,value=>{
    filters.collection=value;update();
  },key=>collectionNames.get(key)||(key===noCollection?'Unfiled':'All collections'));
  const sort=preference('Sort',['Recently saved','Title A–Z','Provider A–Z'],()=>filters.savedSort,value=>{
    filters.savedSort=value;update();
  });

  function collectionEditor(trigger, existing) {
    const name=field('Collection name','name',existing?.name);
    editDrawer(existing?'Rename collection':'New collection','Save collection',trigger,[name],values=>{
      const title=values.name.trim();
      if(!title) return 'Enter a collection name.';
      return commit(current=>{
        if(existing && !current.collections.some(row=>row.id===existing.id)) return 'This collection is no longer available.';
        if(current.collections.some(row=>row.id!==existing?.id && keyName(row.name)===keyName(title))) return 'A collection with this name already exists.';
        return {...current,collections:existing?current.collections.map(row=>row.id===existing.id?{...row,name:title}:row):
          [...current.collections,{id:crypto.randomUUID(),name:title}]};
      },existing?'Collection renamed.':'Collection created.');
    });
  }

  function bookmarkEditor(row, trigger) {
    const collection=choiceField('Collection','collection',[noCollection,...collectionNames.keys()],row.meta?.collection||noCollection,
      value=>collectionNames.get(value)||'Unfiled');
    const note=field('Private note','note',row.meta?.note,{required:false,multiline:true,maxLength:600});
    editDrawer('Edit bookmark','Save bookmark',trigger,[collection,note],values=>commit(current=>{
      if (!current.saved[row.group].includes(row.id)) return 'This item is no longer saved.';
      const details=current.bookmarkDetails.filter(entry=>entry.group!==row.group||entry.id!==row.id);
      const previous=current.bookmarkDetails.find(entry=>entry.group===row.group&&entry.id===row.id);
      return {...current,bookmarkDetails:[...details,{group:row.group,id:row.id,
        savedAt:previous?.savedAt||null,note:values.note.trim(),collection:values.collection===noCollection?null:values.collection}]};
    },'Bookmark updated.'));
  }

  function update() {
    const query=keyName(filters.savedQuery);
    const saved=savedRecords(state,catalog).filter(row=>
      (filters.savedGroup==='All resources'||row.group===filters.savedGroup) &&
      (filters.collection===allCollections||(row.meta?.collection||noCollection)===filters.collection) &&
      keyName([row.title,labels[row.group],row.item?.provider,row.meta?.note,collectionNames.get(row.meta?.collection)].filter(Boolean).join(' ')).includes(query));
    saved.sort((a,b)=>filters.savedSort==='Title A–Z'?a.title.localeCompare(b.title):
      filters.savedSort==='Provider A–Z'?(a.item?.provider||'').localeCompare(b.item?.provider||'')||a.title.localeCompare(b.title):
        (b.meta?.savedAt||'').localeCompare(a.meta?.savedAt||''));
    count.textContent=saved.length+' '+(saved.length===1?'bookmark':'bookmarks');
    rows.replaceChildren(...saved.map(row=>{
      const {group,id,item,title,meta}=row;
      const edit=button('Organize',()=>bookmarkEditor(row,edit),'pencil');
      edit.setAttribute('aria-label','Organize '+title);
      edit.dataset.focusKey='hub-bookmark:'+bookmarkKey(group,id);
      const remove=button('Remove',()=>{
        if(loadHub().saved[group].includes(id)&&toggleBookmark(group,id)===false) onState('Bookmark removed.');
        else onState('Could not remove the bookmark.');
      });
      remove.setAttribute('aria-label','Remove bookmark '+title);
      const details=[labels[group],item?.provider,collectionNames.get(meta?.collection),item?'':loading?'Looking up saved resource':'Outside the current catalog'].filter(Boolean);
      const copy=box('hub-line-copy',internal(title,item?recordHref(group,id):'#/'+group,'hub-text-link'),node('p','tools-meta',details.join(' · ')));
      if(meta?.note) copy.append(node('p','hub-note',meta.note));
      const actions=box('actions', edit, ...(item?[link('Official source',item.source,'btn','arrow')]:[]), remove);
      return box('hub-line',recordMark(group,item),copy,actions);
    }));
    if(!saved.length) rows.append(compactEmpty('No matching bookmarks','Save resources from the catalogs or adjust these filters.'));
  }
  update();

  const add=button('New collection',()=>collectionEditor(add),'plus');
  add.dataset.focusKey='hub-new-collection';
  const management=node('details','hub-archive');
  management.open=filters.bookmarkManage;
  management.addEventListener('toggle',()=>{filters.bookmarkManage=management.open;});
  management.append(node('summary','','Manage collections'));
  if(!state.collections.length) management.append(node('p','tools-meta','Create a collection to group saved resources.'));
  for (const entry of state.collections) {
    const rename=button('Rename',()=>collectionEditor(rename,entry));
    rename.setAttribute('aria-label','Rename '+entry.name);
    rename.dataset.focusKey='hub-collection:'+entry.id;
    const remove=button('Delete',()=>confirmDrawer('Delete '+entry.name+'?','Its bookmarks and notes will stay in My Hub as unfiled.',
      'Delete collection',remove,()=> {
        if(filters.collection===entry.id) filters.collection=allCollections;
        return commit(current=>({...current,collections:current.collections.filter(row=>row.id!==entry.id),
          bookmarkDetails:current.bookmarkDetails.map(row=>row.collection===entry.id?{...row,collection:null}:row)}),'Collection deleted.');
      }));
    remove.setAttribute('aria-label','Delete collection '+entry.name);
    management.append(box('hub-line',node('strong','hub-line-copy',entry.name),box('actions',rename,remove)));
  }
  return box('hub-stack',box('hub-section-head',node('h2','','Bookmarks'),add),
    box('hub-toolbar',searchBox,kind,collections,sort),count,display('Saved resources',rows),management);
}
