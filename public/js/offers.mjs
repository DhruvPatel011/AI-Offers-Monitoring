import { offerMark } from './brand.mjs';
import { fmt, lastSuccessfulCheck, offerSnapshotStale } from './data.mjs';
import { activeOffer as active, claimDeadline, deadlineTime, offerDate, offerLifecycle, offerVerification } from './offer-lifecycle.mjs';
import { dropdown, popup } from './filter-controls.mjs';
import { openDrawer } from './drawer.mjs';
import { downloadText } from './download.mjs';
import { loadHub, toggleBookmark } from './hub-state.mjs';
import { monitoringView } from './monitoring.mjs';
import { readPreference, writePreference } from './preferences.mjs';
import { recordHref, routeQuery } from './routes.mjs';
import { box, button, icon, iconButton as sharedIconButton, link, node, search } from './ui.mjs';

const all = 'All offers';
const categories = [all, 'Free premium', 'Trial', 'Student/partner', 'Discount', 'Saved', 'Credits', 'Referral', 'Other', 'India'];
const regions = ['All regions', 'Confirmed India', 'Global (supported markets)', 'Selected markets', 'Outside India', 'Region varies'];
const labels = {'Student/partner': 'Student / partner', Trial: 'Trials', Discount: 'Discounts'};
const categoryLabel = value => labels[value] || value;
const sorts = ['Free premium first', 'Soonest expiry', 'Title'];
const summaries = [
  ['Active', 'check'], ['Upcoming', 'calendar'], ['Expiring soon', 'clock'], ['Expired', 'ban']
];
const lifecycles = ['All statuses', ...summaries.map(([name]) => name), 'Account-specific', 'Existing users only', 'Ongoing benefit', 'Needs recheck', 'Unknown'];
const accessTypes = {'All access types': '', 'No purchase required': 'free', 'Purchase-linked benefit': 'purchase',
  'Payment method required': 'payment-trial', 'Paid discount': 'discount'};
const defaults = { category: all, lifecycle: 'All statuses', provider: 'All providers', region: 'All regions',
  access: 'All access types', query: '' };
const state = {...defaults, sort: sorts[0], layout: readPreference('aow-offer-layout', 'Cards') === 'Table' ? 'List' : 'Grid'};
let linkedQuery = '';
let shareOpened = false;
function matchesLifecycle(item, filter, status, expiring) {
  if (filter === 'All statuses') return true;
  if (filter === 'Expiring soon') return expiring(item);
  return status(item) === ({Active: active, Expired: 'Ended'}[filter] || filter);
}

export function selectOffers(records, filters, saved, status, expiring) {
  const terms = filters.query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  return records.filter(item => {
    const searchable = [item.title, item.provider, item.plan, item.benefit, item.eligibility, item.region, item.india,
      item.kind, item.price, item.payment, item.renewal, item.cancellation, claimDeadline(item),
      accessLabel(item), status(item)].join(' ').toLowerCase();
    if (!terms.every(term => searchable.includes(term))) return false;
    if (filters.provider !== 'All providers' && filters.provider !== item.provider) return false;
    if (filters.region && filters.region !== defaults.region && filters.region !== item.india) return false;
    if (accessTypes[filters.access] && accessTypes[filters.access] !== item.access) return false;
    if (!matchesLifecycle(item, filters.lifecycle, status, expiring)) return false;
    if (filters.category === all) return true;
    if (filters.category === 'Saved') return saved.has(item.id);
    if (filters.category === 'India') return item.india === 'Confirmed India';
    return filters.category === item.kind;
  }).sort((a, b) => {
    if (filters.sort === 'Soonest expiry') {
      return deadlineTime(claimDeadline(a)) - deadlineTime(claimDeadline(b)) || a.title.localeCompare(b.title);
    }
    if (filters.sort === sorts[0]) {
      const rank = item => Number(status(item) !== active) * 4 + Number(item.kind !== 'Free premium') * 2 +
        Number(item.india !== 'Confirmed India');
      return rank(a) - rank(b) || a.title.localeCompare(b.title);
    }
    return a.title.localeCompare(b.title);
  });
}

export function offerShareHash(id) {
  return recordHref('offers', id);
}

function iconButton(label, action, glyph) {
  return sharedIconButton(label, action, glyph, 'offers-icon');
}

export function accessLabel(item) {
  if (item.access === 'purchase') return 'Purchase-linked benefit';
  if (item.access === 'payment-trial') return 'Payment method required';
  if (item.access === 'discount' || item.kind === 'Discount') return 'Paid discount';
  if (item.access === 'free') return 'No purchase required';
  if (item.kind === 'Trial' && /^(?:(?:a |credit |debit )*card (?:is )?required\b|requires (?:a )?(?:credit |debit )?card\b)/i.test(item.payment)) {
    return 'Card-required trial';
  }
  if (item.kind === 'Free premium' &&
      /^(?:free|₹\s*0|0\s*(?:inr|usd))\.?$/i.test(item.price?.trim())) {
    if (/^no payment(?: method)? required\.?$/i.test(item.payment?.trim())) return 'Free premium · No payment required';
    if (/^no (?:credit |debit )?card required\.?$/i.test(item.payment?.trim())) return 'Free premium · No card required';
  }
  return item.kind === 'Student/partner' ? 'Student / partner benefit' : item.kind;
}

function offerFacts(className, rows) {
  const list = node('dl', className);
  for (const [label, glyph, value, badge] of rows) {
    if (value == null) continue;
    const term = node('dt');
    term.append(box('offers-fact-icon', icon(glyph)), node('span', '', label));
    const description = node('dd');
    if (badge) description.append(badge);
    if (value !== '') description.append(badge ? node('span', 'offers-fact-note', value) : document.createTextNode(value));
    list.append(box('offers-fact', term, description));
  }
  return list;
}

function detailSection(title, glyph, ...content) {
  const section = node('section', 'offers-detail-section');
  const heading = node('h3');
  heading.append(icon(glyph), document.createTextNode(title));
  section.append(heading, box('offers-section-body', ...content));
  return section;
}

function detailBadge(label, tone, glyph) {
  const badge = node('span', 'pill ' + tone);
  if (glyph) badge.append(icon(glyph));
  badge.append(document.createTextNode(label));
  return badge;
}

export function offersView({latest, config, busy, loadError, origin, hash, routeChanged, today, refreshButton, status, expiry, expiring, provider, statusPill}) {
  const params = new URLSearchParams(hash.includes('?') ? hash.slice(hash.indexOf('?') + 1) : '');
  const history = params.get('view') === 'history';
  const shareId = history ? '' : params.get('offer');
  if (routeChanged) shareOpened = false;
  if (!history) {
    const query = routeQuery(hash);
    if (linkedQuery !== query) {
      Object.assign(state, defaults, {query});
      linkedQuery = query;
    }
  }
  const scanned = Boolean(latest?.checked);
  const stale = scanned && offerSnapshotStale(latest);
  const lastSuccess = lastSuccessfulCheck(latest);
  const freshnessText = scanned ? [
    stale ? 'Stale snapshot' : origin || 'Published snapshot',
    loadError && !busy ? 'Cloud refresh failed' : null,
    'Last scan attempt ' + fmt(latest.checked),
    'Last successful source check ' + fmt(lastSuccess)
  ].filter(Boolean).join(' · ') : '';
  const records = latest?.offers || [];
  const view = box('offers-module');
  const actions = box('actions', refreshButton());
  view.append(box('offers-heading',
    box('', node('h1', '', 'Offers'), node('p', 'sub', 'Find reviewed AI promotions and check the terms before you claim.')), actions));
  if (freshnessText) {
    const freshness = box('offers-freshness', icon(stale || loadError ? 'clock' : 'check'), node('span', '', freshnessText));
    freshness.setAttribute('role', 'status');
    view.append(freshness);
  }
  if (scanned && latest.failed > 0) {
    view.append(box('offers-freshness', icon('info'), node('span', '',
      `Incomplete source coverage · ${latest.failed} of ${latest.sources.length} checks failed`)));
  }

  const tabs = node('nav', 'offers-page-tabs');
  tabs.setAttribute('aria-label', 'Offers views');
  for (const [name, href, selected] of [['Discover', '#/offers', !history], ['History', '#/offers?view=history', history]]) {
    const tab = node('a', selected ? 'active' : '', name);
    tab.href = href;
    if (selected) tab.setAttribute('aria-current', 'page');
    tabs.append(tab);
  }

  view.append(tabs);
  if (history) {
    const panel = box('offers-history', node('h2', '', 'Recorded offer changes'), monitoringView('offers', config));
    view.append(panel);
    return view;
  }

  const feedback = node('p', 'offers-feedback');
  feedback.setAttribute('role', 'status');
  const summary = box('offers-summary');
  summary.setAttribute('role', 'group');
  summary.setAttribute('aria-label', 'Filter by offer lifecycle');
  const summaryItems = summaries.map(([name, glyph]) => {
    const control = button(name, () => {
      state.lifecycle = state.lifecycle === name ? defaults.lifecycle : name;
      update();
    }, glyph);
    control.className = 'offers-summary-item';
    const count = scanned && (!stale || name === 'Expired')
      ? records.filter(item => matchesLifecycle(item, name, status, expiring)).length : '—';
    control.append(node('strong', '', count), icon('arrow-right'));
    control.disabled = !scanned;
    summary.append(control);
    return [name, control];
  });

  let saved = new Set(loadHub().saved.offers);
  const exportChoice = button('Export filtered JSON', () => {
    downloadText('ai-offers-' + today + '.json', JSON.stringify(results(), null, 2), 'application/json');
    more.panel.hidePopover();
    more.trigger.focus();
  }, 'download');
  const more = popup('More options', 'more', exportChoice);
  more.trigger.disabled = !scanned;
  actions.append(more.element);

  const categoryBar = box('offers-category-bar');
  categoryBar.setAttribute('role', 'group');
  categoryBar.setAttribute('aria-label', 'Offer categories');
  const categoryItems = categories.slice(0, 6).map(value => {
    const control = button(categoryLabel(value), () => { state.category = value; update(); }, value === 'Saved' ? 'bookmark' : undefined);
    control.className = 'filter';
    categoryBar.append(control);
    return [value, control];
  });

  const field = search(state.query, 'Search offers, providers or terms…', value => { state.query = value; update(); }, 'offer-search');
  const providers = [...new Set(records.map(item => item.provider))].sort((a, b) => a.localeCompare(b));
  if (latest && !providers.includes(state.provider)) state.provider = defaults.provider;
  const change = key => value => { state[key] = value; update(); };
  const list = [
    ['Category', categories, 'category'],
    ['Provider', [defaults.provider, ...providers], 'provider'],
    ['Region', regions, 'region'],
    ['Status', lifecycles, 'lifecycle'],
    ['Access', Object.keys(accessTypes), 'access']
  ].map(([label, values, key]) => {
    const choice = dropdown(label, values, () => state[key], change(key), categoryLabel);
    return {choice, row: box('offers-advanced-row', node('span', '', label), choice.element)};
  });
  const reset = button('Clear filters', () => {
    Object.assign(state, defaults);
    field.querySelector('input').value = '';
    update();
  });
  const advanced = popup('Filters', 'sliders', box('offers-advanced', ...list.map(item => item.row), reset));
  const sort = dropdown('Sort offers', sorts, () => state.sort, change('sort'));
  const layouts = ['Grid', 'List'].map(value => {
    const control = iconButton(value + ' view', () => {
      state.layout = value;
      writePreference('aow-offer-layout', value === 'Grid' ? 'Cards' : 'Table');
      update();
    }, value === 'Grid' ? 'dashboard' : 'list');
    return [value, control];
  });
  const viewControls = box('offers-layout-toggle', ...layouts.map(([, control]) => control));
  viewControls.setAttribute('role', 'group');
  viewControls.setAttribute('aria-label', 'Offer layout');
  const tools = box('offers-toolbar', field, box('offers-toolbar-actions', advanced.element, sort.element, viewControls));
  const output = box('');
  output.id = 'offer-results';
  const count = node('p', 'offers-count');
  count.setAttribute('role', 'status');
  const shared = node('p', 'offers-feedback');
  shared.setAttribute('role', 'status');
  view.append(summary, categoryBar, tools, count, shared, feedback, output);

  function results() {
    return selectOffers(records, state, saved, status, expiring);
  }

  function bookmark(item, inDrawer = false, report = feedback) {
    const control = iconButton('', () => {
      const result = toggleBookmark('offers', item.id);
      if (result === null) {
        report.textContent = 'Browser storage is unavailable.';
        return;
      }
      saved = new Set(loadHub().saved.offers);
      sync();
      report.textContent = result ? 'Offer saved in this browser.' : 'Offer removed from saved.';
      if (state.category === 'Saved') {
        update();
        if (!inDrawer) field.querySelector('input').focus();
      } else {
        for (const other of output.querySelectorAll('[data-bookmark]')) {
          if (other.dataset.bookmark === item.id) updateBookmark(other, item);
        }
      }
    }, 'bookmark');
    if (inDrawer) {
      control.classList.remove('offers-icon');
      control.append(node('span', 'offers-save-label'));
    }
    control.dataset.bookmark = item.id;
    const sync = () => updateBookmark(control, item);
    sync();
    return control;
  }

  function updateBookmark(control, item) {
    const isSaved = saved.has(item.id);
    const label = (isSaved ? 'Remove saved offer: ' : 'Save offer: ') + item.title;
    control.setAttribute('aria-pressed', String(isSaved));
    control.setAttribute('aria-label', label);
    control.title = label;
    const visible = control.querySelector('.offers-save-label');
    if (visible) visible.textContent = isSaved ? 'Saved' : 'Save';
  }

  function openDetails(item, trigger) {
    const lifecycle = status(item);
    const current = lifecycle === active;
    const reviewedLifecycle = offerLifecycle(item, today);
    const verification = offerVerification(item);
    const noCard = /(?:^|\.\s+)(?:[\w -]+ says )?no (credit|debit) card (?:is )?required\.?$/i.exec(item.payment?.trim());
    const price = item.price || 'Unknown';
    const priceBadge = /^(free\b|no (?:extra subscription|charge)\b)/i.test(price) ? detailBadge(price, 'good') : null;
    const deadline = expiry(item);
    const deadlineBadge = current && claimDeadline(item) && claimDeadline(item) !== 'Unknown'
      ? detailBadge(deadline, expiring(item) ? 'warn' : 'good') : null;
    const summary = detailSection('Offer summary', 'layers', offerFacts('offers-detail-facts', [
      ['Offer type', 'tag', accessLabel(item)], ['Plan', 'crown', item.plan || 'Unknown'],
      ['Benefit', 'gift', item.benefit || 'Unknown'], ['Price', 'credit-card', priceBadge ? '' : price, priceBadge],
      ['Currency', 'database', item.currency === 'None' ? null : item.currency || 'Unknown'],
      ['Region', 'map', item.region || item.india || 'Unknown']
    ]));
    const eligibility = detailSection('Eligibility & payment', 'users', offerFacts('offers-detail-facts', [
      ['Eligibility', 'users', item.eligibility || 'Unknown'],
      ['Payment', 'credit-card', item.payment || 'Unknown',
        noCard ? detailBadge('No ' + noCard[1].toLowerCase() + ' card required', 'good', 'check') : null],
      ['Renewal', 'refresh', item.renewal || 'Unknown'],
      ['Cancellation', 'circle-x', item.cancellation || 'Unknown']
    ]));
    const dates = detailSection('Dates & duration', 'calendar', offerFacts('offers-detail-facts', [
      ['Starts', 'calendar', offerDate(item.start)],
      ['Lifecycle', 'activity', reviewedLifecycle === active ? 'Active under last reviewed terms' : reviewedLifecycle],
      ['Verification', 'shield', '', detailBadge(verification, verification === 'Verified' ? 'good' : 'warn',
        verification === 'Verified' ? 'check' : 'info')],
      ['Claim deadline', 'calendar', deadlineBadge ? '' : deadline, deadlineBadge],
      ['Benefit duration', 'hourglass', item.benefitDuration || 'Unknown'],
      ['Benefit expiry', 'info', offerDate(item.benefitExpiry)]
    ]));

    const notice = node('p', 'offers-feedback');
    notice.setAttribute('role', 'status');
    const share = button('Copy share link', async () => {
      const url = new URL(location.href);
      url.hash = offerShareHash(item.id);
      try {
        await navigator.clipboard.writeText(url.href);
        notice.textContent = 'Offer link copied.';
        manual.hidden = true;
      } catch {
        manual.hidden = false;
        manual.value = url.href;
        manual.focus();
        manual.select();
        notice.textContent = 'Copy the selected link to share this offer.';
      }
    }, 'link');
    const manual = node('input', 'offers-share-url');
    manual.readOnly = true;
    manual.hidden = true;
    manual.setAttribute('aria-label', 'Offer share link');

    const instructions = node('ol', 'offers-redemption');
    instructions.setAttribute('role', 'list');
    const read = node('li');
    read.append(link('Read the official terms', item.source, 'offers-official'), document.createTextNode(' and check eligibility and payment requirements.'));
    instructions.append(read);
    const claim = node('li');
    claim.append(link('Open the official claim page', item.claim, 'offers-official'), document.createTextNode(' and follow the provider’s instructions.'));
    instructions.append(claim);
    const recorded = node('details', 'offers-change-history');
    const disclosure = node('summary');
    disclosure.append(icon('chevron-down'), document.createTextNode('Offer change history'));
    recorded.append(disclosure);
    recorded.addEventListener('toggle', () => {
      if (recorded.open && recorded.children.length === 1) recorded.append(monitoringView('offers', config, undefined, item.id));
    });
    const restricted = ['Existing users only', 'Account-specific', 'Ongoing benefit'].includes(lifecycle);
    const evidenceSources = item.evidenceSources?.length ? item.evidenceSources : [item.source];
    const evidence = detailSection('Official evidence', 'file-text',
      ...(item.evidenceExcerpt ? [node('blockquote', 'offers-evidence-quote', '“' + item.evidenceExcerpt + '”')] : []),
      ...evidenceSources.map(url => {
        const text = (item.evidenceSources?.length ? 'Supporting terms' : 'Official terms') + ' · ' + new URL(url).hostname;
        const source = link(text, url, 'offers-evidence-link offers-official');
        source.replaceChildren(icon('external-link'), node('span', '', text), icon('arrow'));
        return source;
      }));
    const redemption = detailSection('How to redeem', 'zap', current ? instructions :
      box('offers-claim-info',
        node('p', '', lifecycle === 'Ended' ? 'Claims have closed.' : 'Check the official terms for current access.'),
        link('Official terms', item.source, 'offers-official', 'arrow'),
        ...(restricted && item.claim !== item.source ? [link('Check official access', item.claim, 'offers-official', 'arrow')] : [])));
    openDrawer(item.title, box('offer-details',
      box('offers-detail-meta', box('offers-detail-intro', provider(item.provider, offerMark(item)), statusPill(item)),
        node('p', 'offers-detail-stamp', item.verifiedAt ? 'Last verified: ' + fmt(item.verifiedAt) : 'Record verification time unavailable')),
      box('offers-detail-grid', summary, eligibility, dates, box('offers-detail-stack', evidence, redemption)),
      recorded, box('offers-detail-footer', box('actions', bookmark(item, true, notice), share), manual, notice)),
    trigger, {className: 'offer-drawer'});
  }

  function card(item) {
    const article = node('article', 'offers-card');
    const detail = button('View offer', () => openDetails(item, detail), 'arrow-right', true);
    detail.setAttribute('aria-label', 'View offer: ' + item.title);
    detail.dataset.focusKey = 'offer:' + item.id;
    const deadline = claimDeadline(item);
    const hasBenefitEnd = item.benefitExpiry && item.benefitExpiry !== 'Unknown';
    const lifecycleDate = status(item) === 'Ended' ?
      (item.availability === 'benefit' && hasBenefitEnd ? 'Benefit ended · ' + offerDate(item.benefitExpiry) :
        !deadline || deadline === 'Unknown' ? 'Claims closed' : 'Closed · ' + offerDate(deadline)) :
      deadline && deadline !== 'Unknown' ? 'Claim by ' + expiry(item) :
        hasBenefitEnd ? 'Benefit until ' + offerDate(item.benefitExpiry) : 'Claim deadline unknown';
    const dates = box('offers-card-dates', icon('calendar'), node('span', '', lifecycleDate));
    if (expiring(item)) dates.classList.add('offers-expiring');
    const facts = offerFacts('offers-card-facts', [
      ['Region', 'map', item.region || item.india || 'Unknown'],
      ['Eligibility', 'users', item.eligibility || 'Unknown'],
      ['Payment', 'credit-card', item.payment || 'Unknown']
    ]);
    article.append(box('offers-card-top', provider(item.provider, offerMark(item)), bookmark(item)),
      box('offers-card-main', box('offers-card-tags', node('span', 'offers-kind', accessLabel(item)), statusPill(item)),
        node('h2', '', item.title), node('p', 'offers-price', item.price), facts),
      box('offers-card-foot', dates, detail));
    return article;
  }

  function update() {
    summaryItems.forEach(([name, control]) => control.setAttribute('aria-pressed', String(state.lifecycle === name)));
    categoryItems.forEach(([name, control]) => {
      const selected = state.category === name;
      control.setAttribute('aria-pressed', String(selected));
      control.classList.toggle('active', selected);
    });
    layouts.forEach(([value, control]) => control.setAttribute('aria-pressed', String(state.layout === value)));
    list.forEach(({choice}) => choice.sync());
    sort.sync();
    const activeFilters = Object.keys(defaults).filter(key => key !== 'query' && state[key] !== defaults[key]).length;
    advanced.labelNode.textContent = activeFilters ? 'Filters (' + activeFilters + ')' : 'Filters';

    if (!scanned) {
      const loading = busy && !loadError;
      count.textContent = loading ? 'Loading published offers…' : loadError ? 'Offer data unavailable' : 'No published scan yet';
      const skeleton = box('offers-skeleton', box(''), box(''), box(''), box(''));
      skeleton.setAttribute('aria-hidden', 'true');
      output.replaceChildren(loading ? skeleton : loadError ?
        emptyState('Could not load offers', 'Refresh the published snapshot to try again.', button('Retry', () => actions.querySelector('#refresh-data').click(), 'refresh')) :
        emptyState('Waiting for the first published offer scan', 'Reviewed offers appear after a scan has been published.'));
      return;
    }
    const items = results();
    count.textContent = items.length + ' of ' + records.length + ' reviewed offers';
    if (items.length) output.replaceChildren(box('offers-results ' + (state.layout === 'List' ? 'offers-list' : 'offers-grid'), ...items.map(card)));
    else if (state.category === 'Saved' && !saved.size) output.replaceChildren(emptyState('No saved offers', 'Bookmark an offer to find it here later.',
      button('Browse offers', () => { state.category = all; update(); categoryItems[0][1].focus(); }, 'arrow-right')));
    else if (!records.length) output.replaceChildren(emptyState('No reviewed offers published', 'Offers appear here once their official terms have been reviewed.'));
    else if (state.lifecycle === 'Active' && !records.some(item => status(item) === active)) output.replaceChildren(
      emptyState(stale ? 'Current availability is unknown' : 'No verified active offers',
        'Browse the other lifecycle statuses or refresh the published snapshot.',
        button('Show all statuses', () => { state.lifecycle = defaults.lifecycle; update(); }, 'arrow-right')));
    else output.replaceChildren(emptyState('No matching offers', 'Try a different search or clear your filters.',
      button('Clear filters', () => { reset.click(); field.querySelector('input').focus(); })));
  }

  update();
  if (shareId && scanned && !shareOpened) {
    const item = records.find(record => record.id === shareId);
    if (item) queueMicrotask(() => {
      if (!view.isConnected || document.querySelector('dialog[open]')) return;
      shareOpened = true;
      const trigger = [...output.querySelectorAll('[data-focus-key]')].find(control => control.dataset.focusKey === 'offer:' + item.id);
      openDetails(item, trigger || field.querySelector('input'));
    });
    else shared.textContent = 'This shared offer is unavailable in the published snapshot.';
  }
  return view;
}

function emptyState(title, message, action) {
  const body = box('offers-empty', icon('tag'), box('', node('h2', '', title), node('p', 'muted', message)));
  if (action) body.append(action);
  return body;
}
