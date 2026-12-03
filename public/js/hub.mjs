import { catalogState } from './catalog.mjs';
import { downloadText } from './download.mjs';
import { compactResource, savedRecords, bookmarksView, watchlistView } from './hub-library.mjs';
import { financeView, paymentEditor, planEditor, spendRows } from './hub-finance.mjs';
import { compactEmpty, confirmDrawer, dateField, dayISO, editDrawer, field, fileChooser, firstOf, formatDay,
  internal, monthView, shiftMonth } from './hub-controls.mjs';
import { bookmarkGroups, calendarText, dayNumber, eventKey, inspectHubStorage, loadHub,
  parseCalendar, storeHub, workspaceEvents } from './hub-state.mjs';
import { hubSections, routeHref } from './routes.mjs';
import { box, button, icon, node } from './ui.mjs';

const sectionIcons={overview:'dashboard',watchlist:'users',bookmarks:'bookmark',subscriptions:'tag',reminders:'calendar',data:'settings'};
const filters=()=>({watchQuery:'',watchMode:'All providers',savedQuery:'',savedGroup:'All resources',
  savedSort:'Recently saved',collection:'__all',bookmarkManage:false});
const countSaved=state=>bookmarkGroups.reduce((total, group)=>total+state.saved[group].length,0);
const path=section=>routeHref('my-hub',section === 'overview' ? null : section);

function panel(title, content, action) {
  const pane=node('section','hub-pane');
  pane.append(box('hub-section-head',node('h2','',title),...(action?[action]:[])),content);
  return pane;
}

export function hubView(section, {getLatest,getConfig,getToday}) {
  let today=getToday();
  let state=loadHub();
  let loading=false;
  let request=0;
  const catalog={offers:getLatest()?.offers||[]};
  const options=filters();
  let selectedDate=today;
  const tabs=node('nav','api-tabs hub-tabs');
  tabs.setAttribute('aria-label','My Hub sections');
  for (const [key,title] of Object.entries(hubSections)) {
    const tab=internal(title,path(key),key===section?'active':'',sectionIcons[key]);
    if (key===section) tab.setAttribute('aria-current','page');
    tabs.append(tab);
  }
  const notice=node('p','tools-meta hub-status');
  notice.setAttribute('role','status');
  const results=box('hub-content');
  const workspace=box('tools-module hub-workspace',box('tools-heading hub-heading',
    box('',node('h1','','My Hub'),node('p','sub','Your personal AI workspace')),
    box('hub-privacy',icon('shield'),node('span','','Stored in this browser'))),tabs,notice,results);

  function onState(message) {
    notice.textContent=message;
    refresh();
  }

  function commit(change, message, replaceInvalid=false) {
    const next=change(loadHub());
    const error=typeof next==='string'?next:storeHub(next,{replaceInvalid})?'':'Could not save. Check browser storage or the workspace size.';
    if (error) {notice.textContent=error;return error;}
    onState(message);
    return '';
  }

  function context() {
    return {state,catalog,today,commit,loading,display:panel,onState,
      sourceProviders:(getLatest()?.sources||[]).map(row=>row.provider)};
  }

  function reminderEditor(trigger, existing, date=selectedDate) {
    const name=field('Reminder name','name',existing?.name);
    const dateInput=dateField('Reminder date','date',existing?.date||date,today);
    const note=field('Note','note',existing?.note,{required:false,multiline:true,maxLength:600});
    editDrawer(existing?'Edit reminder':'Add reminder',existing?'Save reminder':'Add reminder',trigger,[name,dateInput,note],values=>{
      const row={id:existing?.id||crypto.randomUUID(),name:values.name.trim(),date:values.date,note:values.note.trim()};
      if (!row.name || dayNumber(row.date)===null) return 'Enter a name and a valid date in YYYY-MM-DD format.';
      return commit(current=>{
        if(existing && !current.calendar.some(item=>item.id===existing.id)) return 'This reminder is no longer available.';
        if(current.calendar.some(item=>item.id!==row.id && eventKey(item)===eventKey(row))) return 'This reminder already exists on that date.';
        if(section==='reminders') selectedDate=row.date;
        return {...current,calendar:existing?current.calendar.map(item=>item.id===row.id?row:item):[...current.calendar,row]};
      },existing?'Reminder updated.':'Reminder added.');
    });
  }

  function quick(label, action, glyph, key, primary=false) {
    const result=button(label,()=>action(result),glyph,primary);
    result.dataset.focusKey=key;
    return result;
  }

  function agendaRow(event, editable=false) {
    const copy=box('hub-line-copy',node('strong','',event.title||event.name),node('p','tools-meta',formatDay(event.date)+' · '+event.kind));
    if(event.note) copy.append(node('p','hub-note',event.note));
    const row=box('hub-line',icon(event.kind==='Reminder'?'bell':'calendar'),copy);
    if(event.subscriptionId) row.append(internal('Subscriptions',path('subscriptions')));
    if(editable && event.kind==='Reminder') {
      const edit=quick('Edit',trigger=>reminderEditor(trigger,event),'pencil','hub-reminder:'+event.id);
      edit.setAttribute('aria-label','Edit reminder '+event.name);
      const remove=button('Delete',()=>confirmDrawer('Delete this reminder?',event.name+' · '+formatDay(event.date),'Delete reminder',
        remove,()=>commit(current=>({...current,calendar:current.calendar.filter(item=>item.id!==event.id)}),'Reminder deleted.')));
      remove.setAttribute('aria-label','Delete reminder '+event.name);
      row.append(box('actions',edit,remove));
    }
    return row;
  }

  function overview() {
    const events=workspaceEvents(state,today).filter(event=>event.date>=today&&dayNumber(event.date)-dayNumber(today)<=30);
    const renewing=events.filter(event=>event.subscriptionId);
    const reminders=events.filter(event=>!event.subscriptionId);
    const stats=[
      ['Following',state.watches.length,'watchlist'],
      ['Saved resources',countSaved(state),'bookmarks'],
      ['Renewals and trials · 30 days',renewing.length,'subscriptions'],
      ['Reminders · 30 days',reminders.length,'reminders']
    ];
    const summaries=box('hub-stats',...stats.map(([label,count,target])=>{
      const anchor=internal('',path(target),'hub-stat');
      anchor.append(icon(sectionIcons[target]),node('span','',label),node('strong','',count));
      return anchor;
    }));
    const actions=box('actions',quick('Add subscription',trigger=>planEditor(context(),trigger),'plus','hub-add-plan',true),
      quick('Record payment',trigger=>paymentEditor(context(),trigger),'pencil','hub-add-payment'),
      quick('Add reminder',trigger=>reminderEditor(trigger),'calendar','hub-add-reminder'));
    const saved=savedRecords(state,catalog).sort((a,b)=>(b.meta?.savedAt||'').localeCompare(a.meta?.savedAt||'')).slice(0,4);
    const followNames=state.watches.slice(0,6).map(watch=>internal(watch.name,path('watchlist'),'tool-chip'));
    return box('hub-stack',summaries,box('hub-section-head',node('h2','','Overview'),actions),
      box('hub-overview-grid',
        panel('Upcoming · 30 days',events.length?box('hub-lines',...events.slice(0,5).map(event=>agendaRow(event))):
          compactEmpty('No upcoming deadlines','Add a renewal, trial end, or reminder.'),internal('Calendar',path('reminders'))),
        panel('Recorded spending · this month',spendRows(state,today.slice(0,7),true),internal('Subscriptions',path('subscriptions'))),
        panel('Saved resources',saved.length?box('hub-lines',...saved.map(compactResource)):
          compactEmpty('Nothing saved yet','Bookmark an item from any discovery module.'),internal('Bookmarks',path('bookmarks'))),
        panel('Following',followNames.length?box('hub-follow-pills',...followNames):
          compactEmpty('No follows yet','Follow a provider, tool, API, or model for relevant updates.'),internal('Watchlist',path('watchlist')))));
  }

  function calendarPage() {
    const add=quick('Add reminder',trigger=>reminderEditor(trigger),'plus','hub-add-reminder',true);
    const upcoming=workspaceEvents(state,today).filter(event=>event.date>=today);
    const agenda=box('hub-lines');
    const dayHeading=node('span','','');
    function inMonth(month) {
      const last=dayISO(Date.parse(shiftMonth(month,1)) / 86400000 - 1);
      return workspaceEvents(state,month,last).filter(row=>row.date>=month&&row.date<=last);
    }
    function updateAgenda() {
      dayHeading.textContent=formatDay(selectedDate);
      const items=inMonth(firstOf(selectedDate)).filter(item=>item.date===selectedDate);
      agenda.replaceChildren(...(items.length?items.map(item=>agendaRow(item,true)):[
        compactEmpty('No events on this date','Choose another day or add a reminder.')
      ]));
    }
    const month=monthView({today,value:selectedDate,events:inMonth,onPick(date){selectedDate=date;updateAgenda();}});
    updateAgenda();
    const exportDates=button('Export upcoming dates',()=>{
      const unique=new Map(upcoming.map(row=>[eventKey(row),row]));
      downloadText('ai-hub-reminders.ics',calendarText([...unique.values()]),'text/calendar');
    },'download');
    exportDates.disabled=!upcoming.length;
    const importDates=fileChooser('Import calendar (.ics)','.ics,text/calendar',text=>{
      const dates=parseCalendar(text);
      if (!dates?.length) {notice.textContent='No supported all-day calendar events found.';return;}
      commit(current=>{
        const existing=new Set(workspaceEvents(current,today).map(eventKey));
        const additions=dates.filter(row=>!existing.has(eventKey(row))).map(row=>({note:'',...row,id:crypto.randomUUID()}));
        if(!additions.length) return 'All imported dates are already in My Hub.';
        if(additions.length+current.calendar.length>100) return 'The workspace supports up to 100 custom reminders.';
        return {...current,calendar:[...current.calendar,...additions]};
      },'Calendar dates imported.');
    },message=>{notice.textContent=message;});
    const near=upcoming.filter(event=>dayNumber(event.date)-dayNumber(today)<=30);
    return box('hub-stack',box('hub-section-head',node('h2','','Calendar'),box('actions',add,importDates,exportDates)),
      box('hub-calendar-layout', box('hub-pane hub-calendar-pane',month.element),
        panel('Selected day',box('hub-stack',dayHeading,agenda))),
      panel('Upcoming deadlines',near.length?box('hub-lines',...near.map(event=>agendaRow(event,true))):
        compactEmpty('No deadlines in the next 30 days','Scheduled renewals, trials and reminders appear here.')),
      node('p','tools-meta','My Hub shows reminders while open. Calendar files contain all-day dates.'));
  }

  function render() {
    const focus=document.activeElement;
    const focusKey=focus?.dataset.focusKey;
    const focusId=focus?.id;
    const focused=results.contains(focus);
    const views={overview,watchlist:()=>watchlistView(context(),options),bookmarks:()=>bookmarksView(context(),options),
      subscriptions:()=>financeView(context()),reminders:calendarPage};
    results.replaceChildren(views[section]());
    if(focused) {
      const next=focusKey?[...results.querySelectorAll('[data-focus-key]')].find(el=>el.dataset.focusKey===focusKey):
        focusId?document.getElementById(focusId):null;
      (next||results.querySelector('input[type=search]'))?.focus({preventScroll:true});
    }
  }

  function refresh() {
    const generation=++request;
    today=getToday();
    state=loadHub();
    const storage=inspectHubStorage().status;
    if (!notice.textContent && (storage==='invalid'||storage==='blocked'))
      notice.textContent=storage==='invalid'?'Workspace data needs recovery. Open Privacy & Data in Settings.':'Browser storage is unavailable.';
    catalog.offers=getLatest()?.offers||[];
    const groups=section==='watchlist'?['news','models','apis','tools','developer']:
      ['overview','bookmarks'].includes(section)?bookmarkGroups.filter(group=>group!=='offers'&&state.saved[group].length):[];
    const sources = groups.map(group=>[group,catalogState(group,getConfig())]);
    loading=sources.some(([,source])=>source.pending);
    const collect=()=>{for(const [group,source] of sources) if(source.data) catalog[group]=source.data.records;};
    collect();
    if(!state.collections.some(row=>row.id===options.collection)&&!['__all','__none'].includes(options.collection)) options.collection='__all';
    render();
    if(loading) Promise.all(sources.map(([,source])=>source.pending)).then(()=>{
      if(!workspace.isConnected||request!==generation) return;
      loading=false;
      collect();
      render();
    });
  }

  workspace.addEventListener('hub-refresh',refresh);
  refresh();
  requestAnimationFrame(()=>{
    if(!tabs.isConnected||tabs.scrollWidth<=tabs.clientWidth) return;
    const current=tabs.querySelector('[aria-current="page"]').getBoundingClientRect();
    const limit=tabs.getBoundingClientRect();
    if (current.right>limit.right) tabs.scrollLeft+=current.right-limit.right;
  });
  return workspace;
}
