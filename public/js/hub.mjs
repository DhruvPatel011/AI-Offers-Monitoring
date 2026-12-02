import { readCatalog, validCatalog } from './catalog.mjs';
import { downloadText } from './download.mjs';
import { openDrawer } from './drawer.mjs';
import { blankHub, bookmarkGroups, calendarText, currencies, cycles, dayNumber, loadHub,
  nextRenewal, parseCalendar, storeHub, toggleBookmark, toggleWatch, validateHub } from './hub-state.mjs';
import { hubSections, routeHref } from './routes.mjs';
import { box, button, empty, link, node, search, select } from './ui.mjs';

const labels = {provider: 'Providers', offers: 'Offers', tools: 'Tools', apis: 'APIs', models: 'Models', news: 'News', developer: 'Developer'};
const importLimit = 256 * 1024;
const money = (amount, currency) => new Intl.NumberFormat('en-IN', {style: 'currency', currency}).format(amount);

export function hubView(section, {header, latest, config, today}) {
  let state = loadHub();
  let editing = null;
  let query = '';
  let group = 'All kinds';
  const publicData = {offers: latest?.offers || []};
  const tabs = box('section-links');
  tabs.setAttribute('role', 'navigation');
  tabs.setAttribute('aria-label', 'My Hub sections');
  for (const [name, title] of Object.entries(hubSections)) {
    const anchor = node('a', 'filter', title);
    anchor.href = routeHref('my-hub', name);
    if (section === name) {
      anchor.classList.add('active');
      anchor.setAttribute('aria-current', 'page');
    }
    tabs.append(anchor);
  }
  const notice = node('p', 'catalog-status');
  notice.setAttribute('role', 'status');
  const results = box('hub-content');
  const context = box('', header('My Hub', 'Your saved items and reminders stay in this browser.'), tabs, notice, results);

  function replace(data, message) {
    if (!storeHub(data)) {
      notice.textContent = 'Could not save. Check browser storage or the size of your data.';
      return false;
    }
    state = loadHub();
    notice.textContent = message;
    render();
    return true;
  }

  function route(label, module) {
    const a = node('a', 'btn', label);
    a.href = routeHref(module);
    return a;
  }

  function record(kind, id) {
    return publicData[kind]?.find(item => item.id === id);
  }

  function listRow(title, note, ...actions) {
    return box('list-row', box('', node('strong', '', title), node('p', 'muted', note)), box('actions', ...actions));
  }

  function watchlist() {
    const providers = [...new Set((latest?.sources || []).map(item => item.provider))].sort();
    const choice = select('Provider to follow', ['Select a provider', ...providers], 'Select a provider', value => {
      follow.disabled = value === 'Select a provider' || state.watches.some(watch => watch.group === 'provider' && watch.id === value);
    });
    const follow = button('Follow provider', () => {
      if (toggleWatch('provider', choice.value, choice.value)) {
        state = loadHub();
        notice.textContent = 'Provider followed.';
        render();
      } else notice.textContent = 'Could not save the watch.';
    });
    follow.disabled = true;
    const rows = box('rows');
    for (const watch of state.watches) {
      const provider = watch.group === 'provider' ? watch.id : record(watch.group, watch.id)?.provider;
      const providerKey = provider?.split(' ')[0].toLowerCase();
      const updates = providerKey ? (publicData.news || []).filter(item => item.provider.toLowerCase().startsWith(providerKey)).slice(0, 2) : [];
      const sourceChanges = providerKey ? (latest?.sources || []).filter(item => item.changed &&
        item.provider.toLowerCase().startsWith(providerKey)).sort((a, b) => b.changed.localeCompare(a.changed)).slice(0, 1) : [];
      rows.append(listRow(watch.name, labels[watch.group],
        button('Unfollow', () => replace({...state, watches: state.watches.filter(item => item !== watch)}, 'Watch removed.'))));
      if (updates.length || sourceChanges.length) {
        const entries = node('ul', 'watch-updates');
        for (const item of updates) {
          const entry = node('li');
          entry.append(link(item.title, item.source));
          entries.append(entry);
        }
        for (const source of sourceChanges) {
          const entry = node('li');
          entry.append(link(`Monitored page changed · ${source.changed.slice(0, 10)}`, source.url));
          entries.append(entry);
        }
        rows.append(entries);
      }
    }
    return box('', node('h2', '', 'Watchlist'), providers.length ? box('toolbar', choice, follow) :
      node('p', 'muted', 'Provider choices appear when the source snapshot loads.'),
    state.watches.length ? box('panel panel-body', rows) : box('panel', empty('Nothing followed yet', 'Follow a provider here or open a tool, API or model to follow it.')));
  }

  function bookmarks() {
    const rows = box('rows');
    function update() {
      rows.replaceChildren();
      let shown = 0;
      for (const kind of bookmarkGroups) for (const id of state.saved[kind]) {
        const item = record(kind, id);
        const title = item?.title || id;
        if ((group !== 'All kinds' && group !== labels[kind]) || !title.toLowerCase().includes(query.trim().toLowerCase())) continue;
        shown++;
        rows.append(listRow(title, item ? labels[kind] : `${labels[kind]} · unavailable in this snapshot`,
          item ? link('Official source', item.source, 'btn', 'arrow') : route(labels[kind], kind),
          button('Remove bookmark', () => {
            if (toggleBookmark(kind, id) === false) {state = loadHub(); notice.textContent = 'Bookmark removed.'; update();}
            else notice.textContent = 'Could not remove the bookmark.';
          })));
      }
      if (!shown) rows.append(empty('No matching bookmarks', 'Save items from Offers or the discovery catalogs.'));
    }
    update();
    return box('', node('h2', '', 'Bookmarks'), box('toolbar',
      search(query, 'Search bookmarks…', value => {query = value; update();}, 'hub-search'),
      select('Bookmark kind', ['All kinds', ...bookmarkGroups.map(kind => labels[kind])], group, value => {group = value; update();})),
    box('panel panel-body', rows));
  }

  function subscriptions() {
    const form = node('form', 'panel panel-body hub-form');
    const existing = state.subscriptions.find(item => item.id === editing);
    function field(label, fieldName, type, value = '') {
      const input = node('input');
      input.name = fieldName;
      input.type = type;
      input.value = value;
      input.required = true;
      input.maxLength = 120;
      if (type === 'number') {input.min = 0; input.max = 1e9; input.step = '0.01';}
      if (type === 'date') {input.min = '1900-01-01'; input.max = '2199-12-31';}
      const wrapper = node('label');
      wrapper.append(node('span', '', label), input);
      form.append(wrapper);
    }
    function chooser(label, name, values, value) {
      const input = select(label, values, value, () => {});
      input.name = name;
      const wrapper = node('label');
      wrapper.append(node('span', '', label), input);
      form.append(wrapper);
    }
    field('Plan name', 'name', 'text', existing?.name);
    field('Cost per period', 'amount', 'number', existing?.amount);
    chooser('Currency', 'currency', currencies, existing?.currency || 'INR');
    chooser('Billing cycle', 'cycle', cycles, existing?.cycle || 'Monthly');
    field('Renewal date', 'date', 'date', existing?.date);
    const submit = node('button', 'btn primary', existing ? 'Save changes' : 'Add subscription');
    submit.type = 'submit';
    const controls = box('actions', submit);
    if (editing) controls.append(button('Cancel edit', () => {editing = null; render();}));
    form.append(controls);
    form.addEventListener('submit', event => {
      event.preventDefault();
      const values = new FormData(form);
      const entry = {id: existing?.id || crypto.randomUUID(), name: values.get('name').trim(), amount: Number(values.get('amount')),
        currency: values.get('currency'), cycle: values.get('cycle'), date: values.get('date')};
      const next = {...state, subscriptions: [...state.subscriptions.filter(item => item.id !== entry.id), entry]};
      const beforeEdit = editing;
      editing = null;
      if (!replace(next, existing ? 'Subscription updated.' : 'Subscription added.')) editing = beforeEdit;
    });

    const totals = new Map();
    const rows = box('rows');
    for (const item of state.subscriptions) {
      const factor = {Weekly: 52 / 12, Monthly: 1, Yearly: 1 / 12}[item.cycle];
      if (factor) totals.set(item.currency, (totals.get(item.currency) || 0) + factor * item.amount);
      const next = nextRenewal(item, today);
      const remove = button('Remove', () => confirmAction(`Remove ${item.name}?`, 'Remove subscription', remove, () => {
        editing = null;
        replace({...state, subscriptions: state.subscriptions.filter(row => row.id !== item.id)}, 'Subscription removed.');
      }));
      rows.append(listRow(item.name, `${money(item.amount, item.currency)} · ${item.cycle} · ${next ? `Next ${next}` : 'No future renewal'}`,
        button('Edit', () => {editing = item.id; render(); results.querySelector('form input')?.focus();}), remove));
    }
    const amounts = [...totals].map(([currency, value]) => `${money(value, currency)} ${currency}`);
    if (!state.subscriptions.length) rows.append(empty('No subscriptions added', 'Add a plan and its next confirmed renewal date.'));
    return box('', node('h2', '', 'Subscriptions'), form,
      box('panel panel-body', node('p', 'muted', amounts.length ? `Estimated monthly totals · ${amounts.join(' · ')}` : 'Recurring totals appear when you add a plan.'), rows));
  }

  function confirmAction(title, label, trigger, action) {
    const confirm = button(label, () => {
      document.querySelector('dialog[open]')?.close();
      action();
    }, 'alert', true);
    openDrawer(title, confirm, trigger);
  }

  function fileInput(label, extension, callback) {
    const wrap = node('label', 'hub-upload');
    const input = node('input');
    input.type = 'file';
    input.accept = extension;
    input.addEventListener('change', async () => {
      const file = input.files[0];
      input.value = '';
      if (!file) return;
      if (file.size > importLimit) {notice.textContent = 'File exceeds the 256 KB limit.'; return;}
      try {callback(await file.text(), input);} catch {notice.textContent = 'The file could not be read or validated.';}
    });
    wrap.append(node('span', '', label), input);
    return wrap;
  }

  function reminders() {
    const upcoming = state.subscriptions.flatMap(item => {
      const date = nextRenewal(item, today);
      return date ? [{id: `${item.id}-${date}`, name: `${item.name.slice(0, 110)} renewal`, date}] : [];
    });
    const imported = state.calendar.filter(item => item.date >= today).map((item, i) => ({...item, id: `calendar-${i}-${item.date}`}));
    const events = [...upcoming, ...imported].sort((a, b) => a.date.localeCompare(b.date));
    const near = events.filter(item => dayNumber(item.date) - dayNumber(today) <= 30);
    const exportButton = button('Export calendar', () => downloadText('ai-hub-reminders.ics', calendarText(events), 'text/calendar'), 'download');
    exportButton.disabled = !events.length;
    const calendarImport = fileInput('Import all-day dates (.ics)', '.ics,text/calendar', text => {
      const dates = parseCalendar(text);
      if (!dates?.length) {notice.textContent = 'No valid all-day event dates were found.'; return;}
      const merged = new Map([...state.calendar, ...dates].map(item => [`${item.date}/${item.name}`, item]));
      replace({...state, calendar: [...merged.values()]}, 'Calendar dates imported.');
    });
    const rows = box('rows', ...near.map(item => listRow(item.name, item.date)));
    if (!near.length) rows.append(empty('No reminders in the next 30 days', 'Add a subscription or import all-day dates.'));
    return box('', node('h2', '', 'Reminders'), node('p', 'muted', 'Reminders appear during visits. Export dates to use your calendar alerts.'),
      box('toolbar', exportButton, calendarImport), box('panel panel-body', rows));
  }

  function dataControls() {
    const clear = button('Clear personal data', () => confirmAction('Clear all local My Hub data?', 'Clear data', clear,
      () => replace(blankHub(), 'Personal data cleared.')), 'alert');
    return box('', node('h2', '', 'Data controls'), node('p', 'muted', 'Backups contain your saved IDs, watches, subscriptions and calendar dates.'),
      box('toolbar', button('Export JSON backup', () => downloadText('ai-hub-backup.json', JSON.stringify(state, null, 2), 'application/json'), 'download'),
        fileInput('Import JSON backup', '.json,application/json', (text, input) => {
          const data = validateHub(JSON.parse(text));
          if (!data) {notice.textContent = 'Invalid My Hub backup.'; return;}
          confirmAction('Replace local My Hub data with this backup?', 'Replace local data', input,
            () => replace(data, 'Backup restored.'));
        }), clear));
  }

  const views = {watchlist, bookmarks, subscriptions, reminders, data: dataControls};
  function render() {
    results.replaceChildren(views[section]());
  }
  render();
  if (section === 'watchlist' || section === 'bookmarks') {
    const keys = section === 'watchlist' ? ['news', 'tools', 'apis', 'models'] : bookmarkGroups.filter(kind => kind !== 'offers' && state.saved[kind].length);
    Promise.allSettled(keys.map(async key => {
      const data = await readCatalog(key, config);
      if (validCatalog(data, key)) publicData[key] = data.records;
    })).then(() => {if (results.isConnected) render();});
  }
  return context;
}
