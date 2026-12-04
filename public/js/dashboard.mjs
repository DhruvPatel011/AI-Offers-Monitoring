import { modelMark, productMark, providerMark } from './brand.mjs';
import { catalogState } from './catalog.mjs';
import { moduleIcons } from './command.mjs';
import { calendarDate, fmt, offerSnapshotStale } from './data.mjs';
import { loadHub } from './hub-state.mjs';
import { loadMonitoring } from './monitoring.mjs';
import { recordHref, routeHref } from './routes.mjs';
import { box, icon, link, node } from './ui.mjs';

const date = new Intl.DateTimeFormat('en-IN', {dateStyle: 'medium', timeZone: 'Asia/Kolkata'});
const dayLabel = new Intl.DateTimeFormat('en-IN', {
  weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Asia/Kolkata'
});
const week = 7 * 86400000;

function routeLink(label, page, section, className = 'dash-link') {
  const a = node('a', className, label);
  a.href = routeHref(page, section);
  a.append(icon('arrow-right'));
  return a;
}

function section(title, more, content, className = '') {
  const next = node('section', className);
  next.append(box('dash-section-head', node('h2', '', title), more), content);
  return next;
}

function skeleton() {
  const visual = box('dash-skeleton', box(''), box(''), box(''));
  visual.setAttribute('aria-hidden', 'true');
  const label = node('p', 'sr-only', 'Loading published records');
  label.setAttribute('role', 'status');
  return box('', label, visual);
}

function catalogContent(container, state, key, render, emptyMessage) {
  function update() {
    if (!state.data) {
      container.replaceChildren(state.pending ? skeleton() : node('p', 'dash-empty', 'Published records are unavailable.'));
      return;
    }
    const stale = Date.now() - Date.parse(state.data.checked) > (key === 'news' ? 6 : 720) * 3600000;
    const failedFeeds = state.data.feeds?.some(feed => feed.error);
    const warning = state.error || failedFeeds || stale;
    const records = render(state.data.records);
    container.replaceChildren(records || node('p', 'dash-empty', emptyMessage));
    if (warning) container.append(node('p', 'dash-status', `${state.error ? 'Refresh failed. Saved snapshot' :
      failedFeeds ? 'Some feeds could not refresh. Snapshot' : 'Older snapshot'} from ${fmt(state.data.checked)}.`));
  }
  update();
  state.pending?.then(update);
}

function recordRow(item, group, description, external = false) {
  const a = external ? link('', item.source, 'dash-row') : node('a', 'dash-row');
  if (!external) a.href = recordHref(group, item.id);
  const mark = group === 'models' ? modelMark(item) : productMark(item, moduleIcons[group]);
  a.append(mark, box('dash-row-copy', node('span', 'dash-row-title', item.title),
    node('span', 'dash-row-meta', description)), icon(external ? 'arrow' : 'arrow-right'));
  return a;
}

export function dashboardView({config, latest, busy, loadError, active, expiry, today, refreshButton}) {
  const {saved} = loadHub();
  const groups = ['news', 'tools', 'apis', 'models', ...(saved.developer.length ? ['developer'] : [])];
  const states = Object.fromEntries(groups.map(key => [key, catalogState(key, config)]));
  const dashboard = box('daily-dashboard');
  const refresh = refreshButton();
  const dateStamp = node('time', '', dayLabel.format(Date.now()));
  dateStamp.dateTime = today;
  const intro = box('dash-intro',
    box('dash-intro-copy', node('h1', '', 'Your AI briefing'),
      node('p', 'sub', 'Official updates, free access and resources worth revisiting.')),
    box('dash-date', icon('calendar'), dateStamp, refresh));

  const headlines = box('dash-headlines');
  catalogContent(headlines, states.news, 'news', records => {
    const [lead, ...updates] = [...records].sort((a, b) => Date.parse(b.published) - Date.parse(a.published)).slice(0, 4);
    if (!lead) return null;
    const count = records.filter(item => Date.parse(item.published) >= Date.now() - week && Date.parse(item.published) <= Date.now()).length;
    const leadLink = link('', lead.source, 'dash-lead');
    leadLink.append(box('dash-lead-meta', providerMark(lead.provider, 'globe'), node('span', '', lead.provider),
      node('span', '', date.format(new Date(lead.published)))), node('h3', '', lead.title), icon('arrow'));
    return box('', node('p', 'dash-news-count', `${count} official ${count === 1 ? 'update' : 'updates'} from the past 7 days in this feed`),
      leadLink, ...updates.map(item => recordRow(item, 'news', `${item.provider} · ${date.format(new Date(item.published))}`, true)));
  }, 'There are no official updates in the published feed.');

  const shortcuts = box('dash-shortcuts');
  for (const [page, title, description, glyph] of [
    ['tools', 'Explore tools', 'Find tools for your workflow', 'layers'],
    ['apis', 'Find free APIs', 'Check free limits and billing', 'key'],
    ['models', 'Compare models', 'Review specs and benchmarks', 'cpu'],
    ['developer', 'Developer resources', 'Browse guides and examples', 'git']
  ]) {
    const a = routeLink('', page, null, 'dash-row');
    a.prepend(box('dash-shortcut-icon', icon(glyph)),
      box('dash-row-copy', node('span', 'dash-row-title', title), node('span', 'dash-row-meta', description)));
    shortcuts.append(a);
  }

  const offerUpdate = box('dash-offer-update');
  loadMonitoring('monitoring', config).then(({data, cached}) => {
    if (cached) return;
    const timestamp = Date.parse(data.checked);
    if (Date.now() - timestamp > 3 * 3600000) return;
    const recent = data.changes.filter(row => row.kind === 'offer' &&
      Date.parse(row.observed) >= Date.now() - week && Date.parse(row.observed) <= Date.now())
      .sort((a, b) => Date.parse(b.observed) - Date.parse(a.observed))[0];
    if (recent) offerUpdate.append(node('p', 'dash-row-meta', `Offer terms updated · ${date.format(new Date(recent.observed))}`),
      link(recent.title, recent.source, 'dash-link', 'arrow'));
  }).catch(() => {});

  const discovery = box('dash-discovery');
  for (const [key, title] of [['tools', 'AI tools'], ['apis', 'Free API access'], ['models', 'Models by release']]) {
    const list = box('dash-discovery-list');
    catalogContent(list, states[key], key, records => {
      const release = item => calendarDate(item.facts.Release) && item.facts.Release <= today ? item.facts.Release : '';
      const items = key === 'models' ? [...records].sort((a, b) => release(b).localeCompare(release(a))) :
        key === 'apis' ? records.filter(item => /^free\b/i.test(item.access) && item.facts['Free allowance']) : records;
      return items.length ? box('', ...items.slice(0, 3).map(item => recordRow(item, key,
        key === 'models' ? `${item.provider} · ${release(item) ? date.format(new Date(release(item))) : 'Release date unavailable'}` :
        key === 'apis' ? item.facts['Free allowance'] : `${item.provider} · ${item.access}`))) : null;
    }, 'No matching records are published.');
    discovery.append(section(title, routeLink('Browse', key), list));
    discovery.lastElementChild.querySelector('a').setAttribute('aria-label', `Browse ${title.toLowerCase()}`);
  }

  const activeOffers = latest?.offers.filter(active).sort((a, b) =>
    Number(b.kind === 'Free premium') - Number(a.kind === 'Free premium')) || [];
  const staleOffers = latest?.checked && offerSnapshotStale(latest);
  const offerContent = box('');
  if (!latest && !loadError && busy) offerContent.append(skeleton());
  else if (activeOffers.length) offerContent.append(...activeOffers.slice(0, 3).map(item => recordRow(item, 'offers',
    `${item.price} · ${item.eligibility} · ${expiry(item)}`)));
  else offerContent.append(node('p', 'dash-empty', staleOffers ? 'Current offer availability needs a fresh scan.' : latest?.checked ?
    'No active reviewed offers in the latest loaded snapshot.' : loadError ?
      'Offer data is unavailable. Use Refresh data to retry.' : 'Waiting for the first published offer scan.'));
  if (latest && (staleOffers || loadError)) offerContent.append(node('p', 'dash-status', `Showing an older offer snapshot from ${fmt(latest.checked)}.`));
  offerContent.append(offerUpdate);

  const savedList = box('');
  function renderSaved() {
    const records = Object.entries(saved).flatMap(([group, ids]) => {
      const items = group === 'offers' ? latest?.offers : states[group]?.data?.records;
      const savedIds = new Set(ids);
      return (items || []).filter(item => savedIds.has(item.id)).map(item => [group, item]);
    });
    if (records.length) savedList.replaceChildren(...records.slice(0, 3).map(([group, item]) => recordRow(item, group, item.provider)));
    else if (Object.values(saved).some(ids => ids.length) && Object.values(states).some(state => state.pending)) savedList.replaceChildren(skeleton());
    else savedList.replaceChildren(node('p', 'dash-empty', Object.values(saved).some(ids => ids.length) ?
      'Open My Hub to see saved items outside the loaded catalogs.' : 'Save an item from its details to find it here later.'));
  }
  renderSaved();
  Promise.all(Object.values(states).map(state => state.pending)).then(renderSaved);

  dashboard.append(intro,
    box('dash-top',
      section('Latest AI news', routeLink('All news', 'news'), headlines, 'dash-news'),
      box('dash-rail',
        section('Quick access', routeLink('My Hub', 'my-hub'), shortcuts),
        section('Saved resources', routeLink('Bookmarks', 'my-hub', 'bookmarks'), savedList, 'dash-saved'))),
    discovery, section('Verified offers', routeLink('All offers', 'offers'), offerContent, 'dash-offers'));
  return dashboard;
}
