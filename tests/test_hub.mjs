import test from 'node:test';
import assert from 'node:assert/strict';
import { blankHub, calendarText, inspectHubStorage, loadHub, nextRenewal, parseCalendar, storeHub, toggleBookmark,
  validateHub, workspaceEvents, workspaceSpending } from '../public/js/hub-state.mjs';
import { readRoute } from '../public/js/routes.mjs';

test('monthly and yearly renewals retain the original calendar day', () => {
  assert.equal(nextRenewal({date: '2026-01-31', cycle: 'Monthly'}, '2026-02-01'), '2026-02-28');
  assert.equal(nextRenewal({date: '2026-01-31', cycle: 'Monthly'}, '2026-03-01'), '2026-03-31');
  assert.equal(nextRenewal({date: '2024-02-29', cycle: 'Yearly'}, '2027-03-01'), '2028-02-29');
  assert.equal(nextRenewal({date: '2026-11-29', cycle: 'Weekly'}, '2026-12-02'), '2026-12-06');
  assert.equal(nextRenewal({date: '2026-11-29', cycle: 'One-time'}, '2026-12-02'), null);
});

test('backups reject invalid dates and exclude fields outside the private schema', () => {
  const draft = blankHub();
  draft.subscriptions = [{id:'p', name:'Plan', cycle:'Monthly', currency:'INR', amount:49, date:'2026-02-30'}];
  assert.equal(validateHub(draft), null);
  draft.subscriptions[0].date = '2026-12-05';
  draft.subscriptions[0].extra = 'not part of the backup schema';
  assert.equal(Object.hasOwn(validateHub(draft).subscriptions[0], 'extra'), false);
  draft.subscriptions.push(draft.subscriptions[0]);
  assert.equal(validateHub(draft), null);
});

test('all-day export and import handle escaped values and folded UTF-8', () => {
  const name = 'योजना, नवीनीकरण; पथ \\ परीक्षण';
  const text = calendarText([{id:'test', name, date:'2026-12-05'}], new Date('2026-12-02T00:00:00Z'));
  assert.match(text, /DTSTART;VALUE=DATE:20261205/);
  assert.ok(text.split('\r\n').every(line => Buffer.byteLength(line, 'utf8') <= 75));
  assert.deepEqual(parseCalendar(text), [{name, date:'2026-12-05'}]);
  assert.equal(parseCalendar('invalid'), null);
});

test('the hub retains legacy saved IDs and clears them after a successful replacement', () => {
  const values = new Map([['aow-saved-offers', '["trial-one"]']]);
  Object.defineProperty(globalThis, 'localStorage', {configurable:true, value:{
    getItem: key => values.get(key) || null,
    setItem: (key, value) => values.set(key, value),
    removeItem: key => values.delete(key)
  }});
  assert.deepEqual(loadHub().saved.offers, ['trial-one']);
  assert.equal(toggleBookmark('tools', 'tool-one'), true);
  assert.deepEqual(loadHub().saved.offers, ['trial-one']);
  assert.equal(values.has('aow-saved-offers'), false);
  assert.equal(storeHub(blankHub()), true);
  assert.deepEqual(loadHub().saved.tools, []);
});

test('schema 1 migration preserves names and stable reminder IDs, and rejects invalid collection references', () => {
  const saved = {offers:['old-offer'],tools:[],news:[],models:[],developer:[]};
  const legacy = {schema:1,saved,watches:[{group:'provider',id:'OpenAI',name:'OpenAI'}],
    subscriptions:[{id:'s1',name:'Chat plan',cycle:'Monthly',currency:'USD',date:'2026-11-30',amount:21}],
    calendar:[{name:'Call',date:'2026-12-10'},{name:'call ',date:'2026-12-10'}]};
  const migrated=validateHub(legacy);
  assert.equal(migrated.schema,2);
  assert.deepEqual(migrated.saved.offers,['old-offer']);
  assert.deepEqual(migrated.saved.apis,[]);
  assert.equal(migrated.subscriptions[0].provider,'Chat plan');
  assert.equal(migrated.subscriptions[0].kind,'Plan');
  assert.deepEqual(validateHub(migrated).calendar,migrated.calendar);
  assert.equal(migrated.calendar.length,1);
  assert.equal(validateHub({...migrated, bookmarkDetails:[{group:'offers',id:'old-offer',collection:'absent'}]}),null);
  assert.equal(readRoute('#/my-hub').section,'overview');
  assert.equal(readRoute('#/my-hub/calendar').section,'reminders');
  assert.deepEqual(readRoute('#/my-hub/data'), {page:'settings',section:'privacy'});
});

test('actual spending and recurring estimates use separate minor-unit totals by currency', () => {
  const state=blankHub();
  state.subscriptions=[
    {id:'s1',name:'Plan',provider:'Vendor',cycle:'Weekly',currency:'USD',date:'2026-11-30',amount:2.03},
    {id:'s2',name:'Archived',provider:'Vendor',cycle:'Monthly',currency:'INR',date:'2026-12-02',amount:300,archived:true},
    {id:'s3',name:'Trial',provider:'Vendor',cycle:'One-time',currency:'INR',date:'2026-12-08',amount:0,kind:'Free trial'}
  ];
  state.payments=[
    {id:'p1',name:'November',provider:'Vendor',currency:'INR',date:'2026-11-25',amount:1},
    {id:'p2',name:'Today',provider:'Vendor',currency:'INR',date:'2026-12-02',amount:300.21}
  ];
  state.budgets=[{currency:'INR',amount:500}];
  const {totals,providers}=workspaceSpending(validateHub(state),'2026-12');
  assert.deepEqual(totals,[{currency:'INR',recorded:30021,yearly:null,budget:50000},
    {currency:'USD',recorded:null,yearly:10556,budget:null}]);
  assert.equal(providers[0].cents,30021);
  const events=workspaceEvents(validateHub(state),'2026-12-01','2026-12-31');
  assert.deepEqual(events.filter(row=>row.kind==='Renewal').map(row=>row.date),['2026-12-07','2026-12-14','2026-12-21','2026-12-28']);
  assert.equal(events.find(row=>row.kind==='Trial ends').date,'2026-12-08');
});

test('calendar import is all-day, bounded and rejects structural errors', () => {
  const fixture = ['BEGIN:VCALENDAR','VERSION:2.0',
    'BEGIN:VEVENT','DTSTART;VALUE=DATE:20261206','SUMMARY:Reminder','BEGIN:VALARM','SUMMARY:Nested','END:VALARM','END:VEVENT',
    'BEGIN:VEVENT','DTSTART;VALUE=DATE:20261206','SUMMARY:Reminder','END:VEVENT',
    'BEGIN:VEVENT','DTSTART:20261208T160000Z','SUMMARY:Timed','END:VEVENT',
    'BEGIN:VEVENT','DTSTART;VALUE=DATE:20261208','SUMMARY:Recurring','RRULE;X-TEST=YES:FREQ=DAILY','END:VEVENT','END:VCALENDAR'].join('\n');
  assert.deepEqual(parseCalendar(fixture),[{name:'Reminder',date:'2026-12-06'}]);
  assert.equal(parseCalendar(fixture.replace('END:VALARM','END:VTODO')),null);
  assert.equal(parseCalendar(fixture.replace('VERSION:2.0','VERSION:1.0')),null);
  const event={id:'some-reminder',name:'Record, receipt',date:'2026-12-02',note:'One line\nAnother; line'};
  const {id,...details}=event;
  assert.deepEqual(parseCalendar(calendarText([event])),[details]);
});

test('an invalid stored workspace requires deliberate recovery', () => {
  let stored='{"schema":9}';
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    getItem:()=>stored,setItem:(key,value)=>{stored=value;},removeItem:()=>{}
  }});
  assert.equal(inspectHubStorage().status,'invalid');
  assert.equal(storeHub(blankHub()),false);
  assert.equal(stored,'{"schema":9}');
  assert.equal(storeHub(blankHub(),{replaceInvalid:true}),true);
  assert.equal(inspectHubStorage().status,'available');
});
