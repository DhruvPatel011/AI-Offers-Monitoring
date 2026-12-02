import { fmt, getJSON, validSnapshot } from './js/data.mjs';
import { hubSections, readRoute, routeHref, settingsSections } from './js/routes.mjs';
import { box, button, empty, icon, link, node, search, select, svg, table } from './js/ui.mjs';
import { openDrawer } from './js/drawer.mjs';
import { catalogs, catalogView } from './js/catalog.mjs';
import { readPreference, writePreference } from './js/preferences.mjs';
import { hubView } from './js/hub.mjs';
import { loadHub, toggleBookmark } from './js/hub-state.mjs';
import { monitoringView } from './js/monitoring.mjs';

const $ = id => document.getElementById(id);

/* ========================================
   REAL PROVIDER LOGOS
======================================== */

const brandIcons = new Map([
  ['github copilot', 'github-copilot'],
  ['elevenlabs', 'elevenlabs']
]);

const navIcons = {
  dashboard: 'dashboard',
  offers: 'gift',
  tools: 'layers',
  apis: 'key',
  models: 'layers',
  news: 'globe',
  developer: 'git',
  settings: 'settings'
};

const categoryIcons = {
  'All offers': 'dashboard',
  'Free premium': 'gift',
  India: 'map',
  Trial: 'flask',
  'Student / partner': 'student',
  'Student/partner': 'student',
  Credits: 'key',
  Discount: 'tag',
  Referral: 'users',
  Upcoming: 'spark',
  'Expiring soon': 'clock'
};

function providerMark(name) {
  const mark = node('span', 'provider-mark');
  mark.setAttribute('aria-hidden', 'true');

  const names = String(name ?? '').toLowerCase()
    .split('/').map(part => part.trim().replace(/\s+/g, ' ')).filter(Boolean).slice(0, 2);
  if (names.length > 1) mark.classList.add('partner-mark');

  for (const name of names.length ? names : ['']) {
    const slot = node('span', 'brand-slot');
    slot.append(icon('bot'));
    mark.append(slot);

    const asset = brandIcons.get(name);
    if (!asset) continue;

    const img = node('img', 'brand-logo');
    img.alt = '';
    img.width = 24;
    img.height = 24;
    img.decoding = 'async';
    img.addEventListener('load', () => slot.classList.add('loaded'));
    img.addEventListener('error', () => img.remove());
    slot.append(img);
    img.src = `assets/logos/${asset}.svg`;
  }
  return mark;
}

function labeledIcon(label, i) {
  const x = node('span', 'icon-label');

  if (i) x.append(icon(i));

  x.append(document.createTextNode(label));

  return x;
}

function pillIcon(label) {
  if (categoryIcons[label]) {
    return categoryIcons[label];
  }

  if (
    label === 'Reviewed · Active' ||
    label === 'Reached'
  ) return 'check';

  if (label === 'Ended') return 'ban';

  if (
    label === 'Error' ||
    label === 'Needs recheck'
  ) return 'alert';

  if (
    label === 'Unchecked' ||
    label === 'Unknown'
  ) return 'help';

  return null;
}

function decorateNav() {
  for (const a of $('nav').querySelectorAll('a')) {
    const name = navIcons[readRoute(a.hash).page];

    if (name) a.prepend(icon(name));
  }

  const f = $('repo-footer');

  f.replaceChildren(
    icon('github'),
    document.createTextNode('GitHub'),
    icon('arrow')
  );
}

/* ========================================
   APPLICATION STATE
======================================== */

let latest = null;
let config = null;
let loadError = '';
let busy = false;
let theme = 'light';
let themeMode = 'light';
const preferredTheme = matchMedia('(prefers-color-scheme: dark)');
let focusOfferSearch = false;
let renderedPage;
const expandedSourceGroups = new Set();

const filters = {
  query: '',
  category: 'All offers',
  provider: 'All platforms',
  status: 'All statuses',
  sourceQuery: '',
  sourceStatus: 'All sources'
};
let offerLayout = readPreference('aow-offer-layout', 'Table') === 'Cards' ? 'Cards' : 'Table';
let offerOrder = 'Free premium first';

function navLink(label, page, cls = '') {
  const a = node('a', cls);

  a.href = routeHref(page);

  a.append(
    document.createTextNode(
      label.replace(/ →$/, '')
    )
  );

  a.append(icon('arrow'));
  a.classList.add('nav-inline');

  return a;
}

function repoUrl(path = '') {
  return config &&
    /^[\w.-]+\/[\w.-]+$/.test(config.repository)
    ? `https://github.com/${config.repository}${path}`
    : 'https://github.com/DhruvPatel011/AI-Offers-Monitoring' + path;
}

/* ========================================
   DATE AND STATUS UTILITIES
======================================== */

function day() {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).formatToParts(new Date())
      .map(x => [x.type, x.value])
  );

  return `${p.year}-${p.month}-${p.day}`;
}

function daysLeft(x) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(x || '')) {
    return null;
  }

  const n =
    (Date.parse(x) - Date.parse(day())) / 86400000;

  return Number.isFinite(n) ? n : null;
}

function status(o) {
  if (o.status === 'Needs recheck') {
    return o.status;
  }

  const d = daysLeft(o.expiry);

  if (d !== null && d < 0) {
    return 'Ended';
  }

  const s = daysLeft(o.start);

  if (s !== null && s > 0) {
    return 'Upcoming';
  }

  if (s !== null && o.status === 'Upcoming') return 'Active (reviewed terms)';

  return o.status || 'Unknown';
}

function active(o) {
  return status(o) === 'Active (reviewed terms)';
}

function expiring(o) {
  const d = daysLeft(o.expiry);

  return active(o) &&
    d !== null &&
    d >= 0 &&
    d <= 7;
}

function expiry(o) {
  const n = daysLeft(o.expiry);

  return n === null
    ? (o.expiry || 'Unknown')
    : o.expiry + (
      n < 0
        ? ' · Ended'
        : n === 0
          ? ' · Today'
          : ` · ${n}d`
    );
}

function sourceState(s) {
  return s.error
    ? 'Error'
    : s.last_success
      ? 'Reached'
      : 'Unchecked';
}

function pill(label, type = '') {
  const p = node('span', `pill ${type}`);
  const i = pillIcon(label);

  if (i) p.append(icon(i));

  p.append(document.createTextNode(label));

  return p;
}

function statusPill(o) {
  const s = status(o);

  return pill(
    s === 'Active (reviewed terms)'
      ? 'Reviewed · Active'
      : s,
    active(o)
      ? 'good'
      : s === 'Ended'
        ? 'bad'
        : s === 'Upcoming'
          ? 'blue'
          : 'warn'
  );
}

function provider(name) {
  return box(
    'provider',
    providerMark(name),
    node('span', '', name || 'Unknown')
  );
}

function sourceHost(s) {
  try {
    return new URL(s.url).hostname;
  } catch {
    return 'Unknown domain';
  }
}

/* ========================================
   REUSABLE UI COMPONENTS
======================================== */

function waitingForData() {
  if (loadError && !busy) {
    return empty('Published data unavailable', 'Use Refresh data to try again.', 'alert');
  }
  return empty('Loading published data…', 'Fetching the latest scan snapshot.', 'refresh');
}

function heading(tag, title, subtitle, ...actions) {
  const h = node(tag, '', title);

  if (title === 'AI Offers Watch.') {
    h.replaceChildren(
      document.createTextNode('AI Offers '),
      node('em', '', 'Watch.')
    );
  }

  return box(
    'page-head',
    box(
      '',
      h,
      node('p', 'sub', subtitle)
    ),
    box('actions', ...actions)
  );
}

const header = (title, subtitle, ...actions) => heading('h1', title, subtitle, ...actions);
const subsection = (title, subtitle, ...actions) => heading('h2', title, subtitle, ...actions);

function stat(label, value, note, i, type = '') {
  return box(
    'stat',
    box(
      'stat-top',
      node('span', '', label),
      box(`stat-icon ${type}`, icon(i))
    ),
    node('strong', 'stat-value', value),
    node('p', 'stat-note', note)
  );
}

function section(title, content, more) {
  const h = box(
    'section-head',
    node('h2', '', title)
  );

  if (more) h.append(more);

  return box('section', h, content);
}

function panel(title, content) {
  return box(
    'panel',
    box(
      'panel-head',
      node('h2', '', title)
    ),
    box('panel-body', content)
  );
}

function sourceCounts(s = latest?.sources || []) {
  return {
    total: s.length,
    ok: s.filter(
      x => sourceState(x) === 'Reached'
    ).length,
    bad: s.filter(
      x => sourceState(x) === 'Error'
    ).length,
    unknown: s.filter(
      x => sourceState(x) === 'Unchecked'
    ).length
  };
}

function percent(a, b) {
  return b
    ? `${(a / b * 100).toFixed(1)}%`
    : '—';
}

function meter(value, max, red = false) {
  const p = node(
    'progress',
    red ? 'red' : ''
  );

  p.max = Math.max(max, 1);
  p.value = Math.max(value, 0);

  p.setAttribute(
    'aria-label',
    `${value} of ${max}`
  );

  return p;
}

function changes() {
  return (latest?.sources || [])
    .filter(s => s.changed)
    .sort((a, b) =>
      String(b.changed)
        .localeCompare(String(a.changed))
    );
}

function changeList(list) {
  if (!list.length) {
    return empty(
      'No recorded changes',
      'The scanner will record changes after it has a baseline.'
    );
  }

  const rows = box('rows');

  for (const s of list) {
    rows.append(
      box(
        'list-row',
        box(
          'change-provider',
          providerMark(s.provider),
          box(
            '',
            link(s.provider, s.url),
            node('p', 'muted', sourceHost(s))
          )
        ),
        node('span', 'muted', fmt(s.changed))
      )
    );
  }

  return rows;
}

function refreshButton() {
  const control = button(
    busy ? 'Refreshing…' : 'Refresh data',
    refresh,
    'refresh'
  );
  control.id = 'refresh-data';
  control.setAttribute('aria-disabled', String(busy));
  return control;
}

function runLink() {
  return link(
    'Run scan on GitHub',
    repoUrl('/actions/workflows/scan.yml'),
    'btn primary',
    'arrow'
  );
}

/* ========================================
   OFFER CARDS
======================================== */

function offerCard(o) {
  return box(
    'offer-card',
    provider(o.provider),
    node('h3', '', o.title),
    node(
      'p',
      'muted',
      o.eligibility || 'Eligibility unknown'
    ),
    box(
      'tags',
      pill(o.kind || 'Other', 'blue'),
      pill(
        o.india === 'Confirmed India'
          ? 'India'
          : o.india || 'India eligibility unknown'
      ),
      statusPill(o)
    ),
    node(
      'p',
      '',
      o.price || 'Price unknown'
    ),
    node(
      'p',
      'muted',
      `Expiry: ${expiry(o)}`
    ),
    details(o)
  );
}

/* ========================================
   DASHBOARD PAGE
======================================== */

function dashboard() {
  const s = sourceCounts();
  const o = latest?.offers || [];
  const act = o.filter(active);
  const changed = changes();

  const v = box(
    '',
    header(
      'AI Offers Watch.',
      'Discover free premium access, trials, API credits, student benefits and partner offers.',
      refreshButton(),
      runLink()
    ),
    box(
      'stats',
      stat(
        'Tracked sources',
        latest ? s.total : '—',
        'Official source registry',
        'layers'
      ),
      stat(
        'Active reviewed offers',
        latest ? act.length : '—',
        latest ? `${o.length} total reviewed records` : 'Published snapshot unavailable',
        'check',
        'good'
      ),
      stat(
        'Expiring within 7 days',
        latest ? o.filter(expiring).length : '—',
        'Based on recorded expiry',
        'clock',
        'warn'
      ),
      stat(
        'Source errors',
        latest ? s.bad : '—',
        'Latest recorded scan',
        'alert',
        'bad'
      )
    )
  );

  const incidents = () => section('Provider incident reports', box('panel', box('panel-body', monitoringView('incidents', config))));
  if (!latest) {
    v.append(box('panel', waitingForData()), incidents());
    return v;
  }

  const cards = box('offer-grid');

  for (
    const item of [...act]
      .sort((a, b) =>
        Number(b.kind === 'Free premium') -
        Number(a.kind === 'Free premium')
      )
      .slice(0, 3)
  ) {
    cards.append(offerCard(item));
  }

  v.append(
    section(
      'Active opportunities',
      act.length
        ? cards
        : box('panel', empty('No active reviewed offers', 'Reviewed offers appear here when active.')),
      navLink('View all offers →', 'offers')
    )
  );

  const health = box(
    '',
    box(
      'info-line',
      node('span', '', 'Sources reached'),
      node('strong', '', `${s.ok} / ${s.total}`)
    ),
    meter(s.ok, s.total),
    box(
      'info-line',
      node('span', '', 'Reachability'),
      node('strong', '', percent(s.ok, s.total))
    ),
    box(
      'info-line',
      node('span', '', 'Last scan'),
      node('span', 'muted', fmt(latest?.checked))
    ),
    navLink(
      'View all sources →',
      'sources',
      'btn'
    )
  );

  v.append(
    box(
      'two',
      panel(
        'Recent source changes',
        changeList(changed.slice(0, 5))
      ),
      panel('Source health', health)
    )
  );
  v.append(incidents());

  return v;
}

/* ========================================
   OFFERS EXPLORER
======================================== */

const categories = [
  'All offers',
  'Free premium',
  'India',
  'Trial',
  'Student / partner',
  'Credits',
  'Discount',
  'Referral',
  'Upcoming',
  'Expiring soon',
  'Expired',
  'Saved'
];

function filteredOffers() {
  const savedOffers = filters.category === 'Saved' ? new Set(loadHub().saved.offers) : null;
  const q = filters.query.trim().toLowerCase();
  const filtered = (latest?.offers || []).filter(o => {

    if (
      q &&
      !Object.values(o)
        .join(' ')
        .toLowerCase()
        .includes(q)
    ) return false;

    if (
      filters.provider !== 'All platforms' &&
      o.provider !== filters.provider
    ) return false;

    if (
      filters.status !== 'All statuses' &&
      status(o) !== filters.status
    ) return false;

    const c = filters.category;

    if (c === 'All offers') return true;

    if (c === 'India') {
      return o.india === 'Confirmed India';
    }

    if (c === 'Upcoming') {
      return status(o) === 'Upcoming';
    }

    if (c === 'Expiring soon') {
      return expiring(o);
    }

    if (c === 'Expired') return status(o) === 'Ended';
    if (c === 'Saved') return savedOffers.has(o.id);

    return o.kind === (
      c === 'Student / partner'
        ? 'Student/partner'
        : c
    );
  });
  return filtered.sort((a, b) => {
    if (offerOrder === 'Soonest expiry') {
      const expiryOrder = (a.expiry === 'Unknown' ? '9999-99-99' : a.expiry)
        .localeCompare(b.expiry === 'Unknown' ? '9999-99-99' : b.expiry);
      if (expiryOrder) return expiryOrder;
    } else if (offerOrder === 'Free premium first') {
      const rank = offer => Number(!active(offer)) * 2 + Number(offer.kind !== 'Free premium');
      const order = rank(a) - rank(b);
      if (order) return order;
    }
    return a.title.localeCompare(b.title);
  });
}

function details(o) {
  const trigger = button('Offer details', () => {
    const terms = node('dl', 'detail-terms');
    for (const [label, value] of Object.entries({
      Category: o.kind, Price: o.price, India: o.india, Eligibility: o.eligibility,
      Payment: o.payment, Renewal: o.renewal, Start: o.start, Expiry: o.expiry
    })) terms.append(node('dt', '', label), node('dd', '', value || 'Unknown'));

    const feedback = node('p', 'muted');
    feedback.setAttribute('role', 'status');
    const saveLabel = added => added ? 'Remove saved offer' : 'Save offer';
    const save = button(saveLabel(loadHub().saved.offers.includes(o.id)), () => {
      const added = toggleBookmark('offers', o.id);
      if (added === null) {
        feedback.textContent = 'Browser storage is unavailable.';
        return;
      }
      save.lastChild.textContent = saveLabel(added);
      feedback.textContent = added ? 'Offer saved.' : 'Offer removed from saved.';
      if (filters.category === 'Saved') offersResults();
    });
    openDrawer(o.title, box('', box('actions', provider(o.provider), statusPill(o)),
      terms,
      box('actions', link('Official terms', o.source, 'btn', 'arrow'),
        link('Open claim page', o.claim, 'btn', 'arrow'), save), feedback), trigger);
  });
  trigger.dataset.focusKey = `offer:${o.id}`;
  trigger.setAttribute('aria-label', `Offer details for ${o.title}`);
  return trigger;
}

function offersResults() {
  const r = $('offer-results');

  if (!r) return;

  if (!latest) {
    r.classList.add('panel');
    r.replaceChildren(waitingForData());
    return;
  }

  const items = filteredOffers();
  r.classList.toggle('panel', offerLayout !== 'Cards' || !items.length);
  $('offer-count').textContent = `${items.length} of ${latest.offers.length} reviewed offers`;

  r.replaceChildren();

  if (!items.length) {
    r.append(
      empty(
        latest.offers.length ? 'No matching reviewed offers' : 'No reviewed offers published',
        latest.offers.length ? 'Try another search or filter.' : 'Reviewed offers will appear after publication.'
      )
    );

    return;
  }

  if (offerLayout === 'Cards') {
    r.append(box('offer-grid', ...items.map(offerCard)));
    return;
  }

  r.append(
    table(
      [
        'Platform',
        'Offer',
        'Eligibility',
        'Expiry',
        'Payment',
        'Status',
        'Official links'
      ],
      items.map(o => [
        provider(o.provider),
        box(
          '',
          node('strong', '', o.title),
          pill(o.kind || 'Other'),
          details(o)
        ),
        o.eligibility || 'Unknown',
        expiry(o),
        o.payment || 'Unknown',
        statusPill(o),
        box(
          'tags',
          link('Terms', o.source, 'btn', 'arrow'),
          link('Claim', o.claim, 'btn', 'arrow')
        )
      ])
    )
  );
}

function exportOffers() {
  const data = filteredOffers();

  const blob = new Blob(
    [JSON.stringify(data, null, 2)],
    { type: 'application/json' }
  );

  const u = URL.createObjectURL(blob);
  const a = node('a');

  a.href = u;
  a.download = `ai-offers-${day()}.json`;

  document.body.append(a);

  a.click();
  a.remove();

  setTimeout(
    () => URL.revokeObjectURL(u),
    1000
  );
}

function offers() {
  const history = button('Offer history', () => openDrawer('Offer history', monitoringView('offers', config), history), 'clock');
  history.dataset.focusKey = 'offer-history';
  const v = box(
    '',
    header(
      'Offers',
      'Browse promotions reviewed against official terms.',
      latest ? button(
        'Export JSON',
        exportOffers,
        'download'
      ) : refreshButton(),
      history
    )
  );

  if (latest) {
    const records = latest.offers;
    v.append(box('stats',
      stat('Active', records.filter(active).length, 'Reviewed terms', 'check'),
      stat('Upcoming', records.filter(o => status(o) === 'Upcoming').length, 'Known start date', 'clock'),
      stat('Expiring soon', records.filter(expiring).length, 'Within 7 days', 'alert'),
      stat('Expired', records.filter(o => status(o) === 'Ended').length, 'Past expiry', 'ban')));
  }

  const f = box('filters');

  for (const c of categories) {
    const b = node(
      'button',
      'filter' + (
        c === filters.category ? ' active' : ''
      )
    );

    b.append(
      labeledIcon(c, categoryIcons[c])
    );

    b.type = 'button';

    b.setAttribute(
      'aria-pressed',
      String(c === filters.category)
    );

    b.addEventListener('click', () => {
      filters.category = c;

      for (const n of f.children) {
        const on = n === b;

        n.classList.toggle('active', on);

        n.setAttribute(
          'aria-pressed',
          String(on)
        );
      }

      offersResults();
    });

    f.append(b);
  }

  const ps = [
    ...new Set(
      (latest?.offers || []).map(o => o.provider)
    )
  ].filter(Boolean).sort();

  if (
    filters.provider !== 'All platforms' &&
    !ps.includes(filters.provider)
  ) {
    filters.provider = 'All platforms';
  }

  const toolbar = box(
    'toolbar offers-toolbar',
    search(
      filters.query,
      'Search offers, platforms or keywords…',
      v => {
        filters.query = v;
        offersResults();
      },
      'offer-search'
    ),
    select(
      'Filter by platform',
      ['All platforms', ...ps],
      filters.provider,
      v => {
        filters.provider = v;
        offersResults();
      },
      'offer-provider'
    ),
    select(
      'Filter by status',
      [
        'All statuses',
        'Active (reviewed terms)',
        'Upcoming',
        'Ended',
        'Needs recheck',
        'Unknown'
      ],
      filters.status,
      v => {
        filters.status = v;
        offersResults();
      },
      'offer-status'
    ),
    select('Sort offers', ['Free premium first', 'Soonest expiry', 'Title'], offerOrder, value => {
      offerOrder = value;
      offersResults();
    }, 'offer-sort'),
    select('Offer layout', ['Table', 'Cards'], offerLayout, value => {
      offerLayout = value;
      writePreference('aow-offer-layout', value);
      offersResults();
    }, 'offer-layout')
  );

  toolbar.append(button('Clear filters', () => {
    Object.assign(filters, {query: '', category: 'All offers', provider: 'All platforms', status: 'All statuses'});
    render();
    $('offer-search').focus();
  }));

  const r = box('panel');

  r.id = 'offer-results';

  const count = node('p', 'muted result-count');
  count.id = 'offer-count';
  count.setAttribute('role', 'status');
  v.append(f, toolbar, count, r);

  return v;
}

/* ========================================
   SOURCE MONITORING PAGE
======================================== */

function sourceResults() {
  const r = $('source-results');
  if (!r) return;

  const q = filters.sourceQuery
    .toLowerCase()
    .trim();

  const descriptions = {
    'OpenAI': 'ChatGPT offers, premium trials, referrals and subscription promotions.',
    'Claude': 'Claude subscription offers, discounts and official announcements.',
    'Google Gemini': 'Google AI plans, student benefits and premium access.',
    'Perplexity': 'Premium subscriptions, free trials and partner promotions.',
    'GitHub Copilot': 'AI coding subscriptions and developer benefits.',
    'GitHub Education': 'Student developer benefits and educational offers.',
    'Microsoft Copilot': 'AI productivity plans and subscription promotions.',
    'Jio / Gemini': 'India-specific partner offers and redemption benefits.',
    'Perplexity / Airtel': 'Telecom partner offers and premium access.',
    'Grok': 'AI subscriptions and official promotional announcements.',
    'DeepSeek': 'AI access, API pricing and official updates.',
    'Cursor': 'AI coding plans, student benefits and credits.',
    'Windsurf': 'AI coding subscriptions and promotional credits.',
    'Lovable': 'AI development plans and promotional benefits.',
    'Replit': 'AI development subscriptions and credits.',
    'ElevenLabs': 'Voice AI subscriptions and generation credits.',
    'Midjourney': 'Image generation plans and promotional offers.',
    'Adobe Firefly': 'Generative AI plans and creative credits.'
  };

  r.replaceChildren();

  if (!latest) {
    r.append(waitingForData());
    return;
  }

  const all = latest.sources;
  if (!all.length) {
    r.append(empty('No monitored sources', 'The published snapshot contains no source records.'));
    return;
  }

  const groups = new Map();
  let matches = 0;
  for (const source of all) {
    const name = source.provider;
    if (!groups.has(name)) groups.set(name, { all: [], matching: [] });
    const group = groups.get(name);
    group.all.push(source);

    const matchesStatus = filters.sourceStatus === 'All sources' ||
      sourceState(source) === filters.sourceStatus;
    const searchable = [name, source.url, source.error].join(' ').toLowerCase();
    if (matchesStatus && searchable.includes(q)) {
      group.matching.push(source);
      matches++;
    }
  }

  const visible = [...groups].filter(([, group]) => group.matching.length);
  $('source-count').textContent =
    `Showing ${matches} of ${all.length} sources across ${visible.length} of ${groups.size} platforms.`;

  if (!matches) {
    r.append(empty('No matching sources', 'Try another search or source status.'));
    return;
  }

  const grid = box('platform-grid');
  for (const [name, group] of visible) {
    const counts = sourceCounts(group.all);
    const health = counts.bad ? 'Needs attention'
      : counts.unknown === counts.total ? 'Unchecked'
        : counts.unknown ? 'Checks incomplete' : 'All sources reached';
    const description = Object.hasOwn(descriptions, name)
      ? descriptions[name]
      : 'Official pages monitored for offers and updates.';

    const stats = box(
      'platform-stats',
      labeledSourceStat('layers', `${counts.total} sources`),
      labeledSourceStat('check', `${counts.ok} reached`),
      labeledSourceStat('alert', `${counts.bad} errors`),
      labeledSourceStat('clock', `${counts.unknown} unchecked`)
    );
    if (group.matching.length < counts.total) {
      stats.append(node('span', 'muted', `${group.matching.length} of ${counts.total} sources match`));
    }

    const sourceList = box('platform-source-list');
    sourceList.id = `source-list-${grid.childElementCount}`;
    for (const source of group.matching) {
      const official = link(sourceHost(source), source.url, 'source-domain', 'arrow');
      official.dataset.focusKey = `source:${source.url}`;
      const state = sourceState(source);
      const details = box(
        'source-info',
        official,
        node('small', 'source-url', source.url),
        node('small', 'muted', `Checked: ${fmt(source.checked)}`),
        node('small', 'muted', `Last successful check: ${fmt(source.last_success)}`),
        node('small', 'muted', `Last change: ${fmt(source.changed)}`),
        node('small', 'muted', `Type: ${source.mode === 'index' ? 'Discovery index' : 'Monitored page'}`)
      );
      const status = box('source-status', pill(state, state === 'Error' ? 'bad' : state === 'Reached' ? 'good' : 'warn'));
      if (source.error) status.append(node('small', 'muted', source.error));
      sourceList.append(box('platform-source-row', details, status));
    }

    const toggle = button('View sources', () => {
      if (expandedSourceGroups.has(name)) expandedSourceGroups.delete(name);
      else expandedSourceGroups.add(name);
      updateDisclosure();
    }, 'layers', true);
    toggle.dataset.focusKey = `provider:${name}`;
    toggle.setAttribute('aria-controls', sourceList.id);

    function updateDisclosure() {
      const open = expandedSourceGroups.has(name);
      const label = open ? 'Hide sources' : 'View sources';
      sourceList.hidden = !open;
      toggle.lastChild.textContent = label;
      toggle.setAttribute('aria-label', `${label} for ${name}`);
      toggle.setAttribute('aria-expanded', String(open));
    }

    updateDisclosure();
    const official = link('Official page', group.all[0].url, 'btn', 'arrow');
    official.dataset.focusKey = `provider-page:${name}`;
    const card = box(
      'platform-card',
      box('platform-top', providerMark(name), pill(health, counts.bad || counts.unknown ? 'warn' : 'good')),
      node('h3', 'platform-title', name),
      node('p', 'platform-description', description),
      stats,
      box('platform-actions', toggle, official),
      sourceList
    );
    grid.append(card);
  }

  r.append(grid);
}

function labeledSourceStat(symbol, label) {
  return box(
    'platform-stat',
    icon(symbol),
    node('span', '', label)
  );
}

function sources() {
  const c = sourceCounts();

  const v = box(
    '',
    subsection(
    'Monitored platforms',
    'Latest checks of official provider and partner pages.',
    refreshButton(),
    runLink()
    ),
    box(
      'stats',
      stat(
        'Tracked sources',
        latest ? c.total : '—',
        'Latest scan',
        'layers'
      ),
      stat(
        'Reached',
        latest ? c.ok : '—',
        'Latest scan',
        'check',
        'good'
      ),
      stat(
        'Errors',
        latest ? c.bad : '—',
        'Latest scan',
        'alert',
        'bad'
      ),
      stat(
        'Unchecked',
        latest ? c.unknown : '—',
        'No recorded result',
        'clock',
        'warn'
      )
    )
  );

  const r = box('platform-container');

  r.id = 'source-results';
  const count = node('p', 'muted');
  count.id = 'source-count';
  count.setAttribute('role', 'status');

  v.append(
    box(
      'toolbar',
      search(
        filters.sourceQuery,
        'Search providers, URLs or errors…',
        v => {
          filters.sourceQuery = v;
          sourceResults();
        },
        'source-search'
      ),
      select(
        'Source status',
        [
          'All sources',
          'Reached',
          'Error',
          'Unchecked'
        ],
        filters.sourceStatus,
        v => {
          filters.sourceStatus = v;
          sourceResults();
        },
        'source-status'
      )
    ),
    box('platform-heading', node('h2', '', 'Source results'), count),
    r
  );

  return v;
}

/* ========================================
   ANALYTICS AND CHARTS
======================================== */

function donut(c) {
  const s = svg('svg', {
    viewBox: '0 0 120 120',
    'aria-hidden': 'true'
  });

  s.append(
    svg('circle', {
      cx: 60,
      cy: 60,
      r: 48,
      fill: 'none',
      stroke: 'var(--line)',
      'stroke-width': 12
    })
  );

  let offset = 0;

  for (
    const [count, color] of [
      [c.ok, 'var(--green)'],
      [c.bad, 'var(--red)'],
      [c.unknown, 'var(--muted)']
    ]
  ) {
    if (!c.total || !count) continue;

    const len = count / c.total * 301.593;

    s.append(
      svg('circle', {
        cx: 60,
        cy: 60,
        r: 48,
        fill: 'none',
        stroke: color,
        'stroke-width': 12,
        'stroke-dasharray':
          `${len} ${301.593 - len}`,
        'stroke-dashoffset': -offset
      })
    );

    offset += len;
  }

  const label = box(
    'donut-label',
    node('b', '', latest ? c.total : '—'),
    node('span', 'muted', 'Sources')
  );

  const legend = box('legend');

  for (
    const [name, num, cls] of [
      ['Reached', c.ok, ''],
      ['Errors', c.bad, 'bad'],
      ['Unchecked', c.unknown, 'neutral']
    ]
  ) {
    legend.append(
      box(
        '',
        box(
          '',
          node('span', `dot ${cls}`),
          node('span', '', name)
        ),
        node('strong', '', num)
      )
    );
  }

  return box(
    'donut-layout',
    box('donut', s, label),
    legend
  );
}

function analytics() {
  const heading = subsection(
    'Analytics',
    'Source reachability, provider breakdown and recorded changes.',
    refreshButton()
  );
  const history = panel('Scan history', monitoringView('history', config));
  if (!latest) return box('', heading, panel('Published snapshot', waitingForData()), history);

  const c = sourceCounts();
  const all = latest?.sources || [];
  const group = new Map();

  for (const s of all) {
    const g = group.get(s.provider) || {
      total: 0,
      ok: 0,
      errors: 0,
      unchecked: 0,
      changes: 0
    };

    g.total++;

    const st = sourceState(s);

    if (st === 'Reached') {
      g.ok++;
    } else if (st === 'Error') {
      g.errors++;
    } else {
      g.unchecked++;
    }

    if (s.changed) g.changes++;

    group.set(s.provider, g);
  }

  const errors = box('');

  const err = [...group]
    .filter(([, g]) => g.errors)
    .sort((a, b) => b[1].errors - a[1].errors);

  if (!err.length) {
    errors.append(
      empty(
        'No recorded source errors',
        'Only the latest available scan is represented.'
      )
    );
  }

  for (const [name, g] of err) {
    errors.append(
      box(
        'bar-row',
        box(
          'label',
          providerMark(name),
          node('span', '', name)
        ),
        meter(
          g.errors,
          Math.max(
            ...err.map(([, x]) => x.errors)
          ),
          true
        ),
        node('strong', '', g.errors)
      )
    );
  }

  const v = box(
    '',
    heading,
    box(
      'stats',
      stat(
        'Source reachability',
        percent(c.ok, c.total),
        'Latest snapshot only',
        'chart',
        'good'
      ),
      stat(
        'Reached sources',
        latest ? c.ok : '—',
        'Not offer accuracy',
        'check'
      ),
      stat(
        'Recorded changes',
        latest ? changes().length : '—',
        'Sources with a change timestamp',
        'git',
        'blue'
      ),
      stat(
        'Source errors',
        latest ? c.bad : '—',
        'Latest snapshot',
        'alert',
        'bad'
      )
    ),
    box(
      'two',
      panel('Source status', donut(c)),
      panel('Errors by provider', errors)
    )
  );

  v.append(
    box(
      'section',
      panel(
        'Recent recorded changes',
        changeList(changes().slice(0, 10))
      )
    ),
    section(
      'Provider breakdown',
      box(
        'panel',
        table(
          [
            'Provider',
            'Sources',
            'Reached',
            'Errors',
            'Unchecked',
            'Reachability',
            'Changed sources'
          ],
          [...group]
            .sort((a, b) =>
              a[0].localeCompare(b[0])
            )
            .map(([n, g]) => [
              provider(n),
              g.total,
              g.ok,
              g.errors,
              g.unchecked,
              percent(g.ok, g.total),
              g.changes
            ])
        )
      )
    )
  );

  v.append(history);
  return v;
}

/* ========================================
   ALERTS PAGE
======================================== */

function setting(title, desc, i, ...actions) {
  return box(
    'panel setting',
    box(
      'actions',
      icon(i),
      node('h3', '', title)
    ),
    node('p', '', desc),
    ...actions
  );
}

function alerts() {
  return box(
    '',
    subsection(
      'Alerts',
      'Manage delivery through your GitHub Actions workflow.'
    ),
    box(
      'settings-grid',
      setting(
        'Discord webhook',
        'Configure DISCORD_WEBHOOK in GitHub Actions repository secrets. Its value and connection status are intentionally not exposed to the public website.',
        'bell',
        link(
          'Open Actions secrets',
          repoUrl('/settings/secrets/actions'),
          'btn',
          'arrow'
        )
      ),
      setting(
        'Notification rules',
        'The scanner queues newly reviewed offers and meaningful changes. Each recorded version gets one automatic webhook attempt. Expiry reminders are unavailable.',
        'shield',
        link(
          'View scanner code',
          repoUrl('/blob/main/scanner.py'),
          'btn',
          'arrow'
        )
      ),
      setting(
        'Delivery status',
        'See recorded webhook responses below. A stopped workflow can leave a claimed alert without a recorded outcome.',
        'chart',
        link(
          'View workflow runs',
          repoUrl('/actions/workflows/scan.yml'),
          'btn',
          'arrow'
        )
      ),
      setting(
        'Public dashboard safety',
        'No webhook input, secret values or privileged controls are stored in this website.',
        'check'
      )
    ),
    section('Delivery outcomes', box('panel', box('panel-body', monitoringView('delivery', config, latest?.offers))))
  );
}

/* ========================================
   THEME SYSTEM
======================================== */

function getTheme() {
  try {
    const stored = localStorage.getItem('aow-theme');
    return ['light', 'dark', 'system'].includes(stored) ? stored : 'light';
  } catch {
    return 'light';
  }
}

function applyTheme(mode) {
  themeMode = mode;
  const value = mode === 'system' ? (preferredTheme.matches ? 'dark' : 'light') : mode;
  theme = value;

  document.documentElement.dataset.theme = value;
  document.querySelector('meta[name="theme-color"]').content = value === 'dark' ? '#151515' : '#fafafa';

  try {
    localStorage.setItem('aow-theme', mode);
  } catch {}

  $('theme').replaceChildren(
    icon(value === 'dark' ? 'moon' : 'sun')
  );

  $('theme').setAttribute(
    'aria-label',
    `Switch to ${value === 'dark' ? 'light' : 'dark'} theme`
  );
}

/* ========================================
   SETTINGS PAGE
======================================== */

function about() {
  return box(
    '',
    subsection('About', 'Scan schedule, data policy and repository links.'),
    box(
      'settings-grid',
      setting(
        'Scan schedule',
        'The repository workflow schedules a scan every hour at minute 30 UTC (minute 00 IST). Actual start times can be delayed.',
        'clock',
        link(
          'View schedule YAML',
          repoUrl('/blob/main/.github/workflows/scan.yml'),
          'btn',
          'arrow'
        )
      ),
      setting(
        'Verification mode',
        'Evidence-reviewed offers only. Update offers.json with official terms and let the scanner validate the evidence.',
        'shield',
        link(
          'View offer registry',
          repoUrl('/blob/main/offers.json'),
          'btn',
          'arrow'
        )
      ),
      setting(
        'Duplicate prevention',
        'The scanner fingerprints reviewed offer versions and stores notified versions in data.json.',
        'layers',
        link(
          'View scanner',
          repoUrl('/blob/main/scanner.py'),
          'btn',
          'arrow'
        )
      ),
      setting(
        'Country priority',
        'India · The current scanner requires confirmed India eligibility.',
        'globe',
        link(
          'View source registry',
          repoUrl('/blob/main/sources.json'),
          'btn',
          'arrow'
        )
      ),
      setting(
        'Repository connection',
        config
          ? `${config.repository} · ${config.branch}`
          : 'Configuration not loaded.',
        'git',
        link(
          'Open repository',
          repoUrl(),
          'btn',
          'arrow'
        )
      )
    )
  );
}

function appearance() {
  return box('', subsection('Appearance', 'Preferences are saved in this browser.'),
    box('settings-grid', setting('Color theme', 'System follows your device’s appearance.', 'sun',
      select('Color theme', ['Light', 'Dark', 'System'],
        themeMode[0].toUpperCase() + themeMode.slice(1), value => applyTheme(value.toLowerCase()), 'theme-mode'))));
}

function settings(selected) {
  const links = box('section-links');
  links.setAttribute('role', 'navigation');
  links.setAttribute('aria-label', 'Settings sections');
  for (const [key, label] of Object.entries(settingsSections)) {
    const item = node('a', 'filter', label);
    item.href = routeHref('settings', key);
    if (key === selected) {
      item.classList.add('active');
      item.setAttribute('aria-current', 'page');
    }
    links.append(item);
  }
  const views = { appearance, sources, analytics, alerts, about };
  return box('', header('Settings', 'Appearance and monitoring'), links, views[selected]());
}

/* ========================================
   CLOUD STATUS AND ROUTING
======================================== */

function updateNotice() {
  const n = $('notice');
  const stale = latest?.checked && Date.now() - Date.parse(latest.checked) > 3 * 3600000;

  n.className = 'notice';

  if (loadError && !busy) {
    n.classList.add('bad');

    n.textContent =
      loadError +
      (
        latest
          ? ` · Showing cached snapshot from ${fmt(latest.checked)}${stale ? ' (stale)' : ''}`
          : ''
      );

    return;
  }

  if (!latest?.checked) {
    n.textContent = busy
      ? 'Connecting to cloud data…'
      : 'Waiting for first recorded cloud scan';

    return;
  }

  n.classList.add(
    stale ? 'warn' : 'good'
  );

  n.textContent =
    `${stale ? 'Stale snapshot · ' : ''}` +
    `Last cloud scan: ${fmt(latest.checked)}` +
    ` · ${sourceCounts().ok} sources reached` +
    (busy ? ' · Refreshing…' : '');
}

function render() {
  const { page: p, section: selected } = readRoute(location.hash);
  renderedPage = routeHref(p, selected);

  for (const a of [...$('nav').querySelectorAll('a'), $('settings-link'), $('hub-link')]) {
    const on = readRoute(a.hash).page === p;

    a.classList.toggle('active', on);

    if (on) {
      a.setAttribute('aria-current', 'page');
    } else {
      a.removeAttribute('aria-current');
    }
  }

  const views = {
    dashboard,
    offers,
    'my-hub': section => hubView(section, {header, latest, config, today: day()}),
    settings
  };

  $('view').replaceChildren(
    Object.hasOwn(catalogs, p) ? catalogView(p, {config, header, provider, latest, today: day()}) : views[p](selected)
  );

  if (p === 'offers') {
    offersResults();
  }

  if (selected === 'sources') {
    sourceResults();
  }

  updateNotice();

  $('repo-footer').href = repoUrl();

  document.title =
    `${selected ? (p === 'my-hub' ? hubSections[selected] : settingsSections[selected]) : catalogs[p]?.title || p[0].toUpperCase() + p.slice(1)} | AI Offers Monitoring`;
}

/* ========================================
   CLOUD DATA FETCHING
======================================== */

async function refresh() {
  if (busy) return;

  busy = true;

  updateNotice();
  const control = $('refresh-data');
  if (control) {
    control.setAttribute('aria-disabled', 'true');
    control.lastChild.textContent = 'Refreshing…';
  }

  try {
    const c = await getJSON('config.json');

    if (
      typeof c?.repository !== 'string' || typeof c.branch !== 'string' ||
      !/^[-\w.]+\/[-\w.]+$/.test(c.repository) ||
      !/^[-\w.]+$/.test(c.branch)
    ) {
      throw Error(
        'Invalid repository configuration'
      );
    }

    config = c;

    const url =
      c.repository === 'OWNER/REPO'
        ? 'data.json'
        : `https://raw.githubusercontent.com/${c.repository}/${c.branch}/public/data.json?t=${Date.now()}`;

    const d = await getJSON(url);

    if (!validSnapshot(d)) throw Error('Invalid snapshot schema');

    latest = d;
    loadError = '';

  } catch (e) {
    loadError = navigator.onLine === false
      ? 'You’re offline. Reconnect to refresh the snapshot.'
      : `Cloud data unavailable (${e.message}). Check repository configuration and Actions status.`;

  } finally {
    busy = false;

    const currentRoute = readRoute(location.hash);
    if (currentRoute.page === 'my-hub' && currentRoute.section !== 'watchlist') {
      updateNotice();
      return;
    }

    const focused = document.activeElement;
    const focusKey = focused?.dataset?.focusKey;
    const selection = focused instanceof HTMLInputElement && focused.type === 'search'
      ? [focused.selectionStart, focused.selectionEnd, focused.selectionDirection]
      : null;
    render();

    if (focused && !focused.isConnected) {
      const replacement = focusKey
        ? [...document.querySelectorAll('[data-focus-key]')].find(node => node.dataset.focusKey === focusKey)
        : $(focused.id);
      const target = replacement || $('source-search') || $('offer-search') || $('catalog-search');
      target?.focus({ preventScroll: true });
      if (selection && replacement instanceof HTMLInputElement) replacement.setSelectionRange(...selection);
    }
  }
}

/* ========================================
   QUICK SEARCH AND EVENTS
======================================== */

function quickSearch() {
  const input = $('catalog-search') || $('offer-search');
  if (!input) {
    focusOfferSearch = true;
    location.hash = routeHref('offers');
  } else input.focus();
}

window.addEventListener('hashchange', () => {
  const { page, section } = readRoute(location.hash);
  if (routeHref(page, section) !== renderedPage) {
    document.querySelector('dialog[open]')?.close();
    render();
    window.scrollTo(0, 0);
  }
  if (focusOfferSearch && page === 'offers') {
    focusOfferSearch = false;
    $('offer-search')?.focus();
  }
});

document.querySelector('.skip').addEventListener('click', event => {
  event.preventDefault();
  $('main').focus({ preventScroll: true });
  $('main').scrollIntoView();
});

$('theme').addEventListener('click', () => {
  applyTheme(
    theme === 'light'
      ? 'dark'
      : 'light'
  );

  if ($('theme-mode')) $('theme-mode').value = theme === 'dark' ? 'Dark' : 'Light';
});

preferredTheme.addEventListener('change', () => {
  if (themeMode === 'system') applyTheme(themeMode);
});

$('quick').addEventListener(
  'click',
  quickSearch
);

document.addEventListener('keydown', e => {
  if (
    (e.ctrlKey || e.metaKey) &&
    e.key.toLowerCase() === 'k'
  ) {
    e.preventDefault();
    quickSearch();
  }
});

for (
  const i of document.querySelectorAll('[data-icon]')
) {
  i.replaceChildren(
    icon(i.dataset.icon)
  );
}

/* ========================================
   INITIALIZATION
======================================== */

decorateNav();
applyTheme(getTheme());
render();
refresh();

// Refresh cloud snapshot every 5 minutes.
setInterval(refresh, 300000);
