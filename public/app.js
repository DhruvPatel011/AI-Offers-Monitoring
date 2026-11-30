'use strict';

const $ = id => document.getElementById(id);

const pages = [
  'dashboard',
  'offers',
  'sources',
  'analytics',
  'alerts',
  'settings'
];

/* ========================================
   LOCAL SVG ICON LIBRARY
======================================== */

const paths = {
  search: 'M21 21l-4-4M19 11a8 8 0 1 1-16 0 8 8 0 0 1 16 0',
  sun: 'M12 3v2m0 14v2M3 12h2m14 0h2M5.6 5.6 7 7m10 10 1.4 1.4m0-12.8L17 7M7 17l-1.4 1.4M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
  moon: 'M20 15a8 8 0 0 1-11-11A8 8 0 1 0 20 15',
  layers: 'M12 3 3 8l9 5 9-5-9-5ZM3 12l9 5 9-5M3 16l9 5 9-5',
  check: 'm5 12 4 4L19 6',
  clock: 'M12 7v5l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0',
  alert: 'M12 3 2.5 20h19L12 3Zm0 6v4m0 3v.1',
  refresh: 'M20 11a8 8 0 1 0-2 6m2-12v6h-6',
  arrow: 'M7 17 17 7M7 7h10v10',
  inbox: 'M4 4h16v16H4V4Zm0 10h5l1 3h4l1-3h5',
  download: 'M12 3v12m-5-5 5 5 5-5M4 17v4h16v-4',
  globe: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM3 12h18M12 3c4 4 4 14 0 18-4-4-4-14 0-18',
  bell: 'M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4',
  shield: 'M12 3 4 6v6c0 5 4 8 8 10 4-2 8-5 8-10V6l-8-3Zm-4 9 3 3 5-6',
  chart: 'M4 3v17h17M8 15l4-5 4 3 5-7',
  play: 'm8 5 12 7-12 7V5Z',
  git: 'M6 6v12m12-12v5c0 3-3 4-6 4H6M8 4a2 2 0 1 1-4 0 2 2 0 0 1 4 0m0 16a2 2 0 1 1-4 0 2 2 0 0 1 4 0M20 4a2 2 0 1 1-4 0 2 2 0 0 1 4 0',
  dashboard: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  gift: 'M3 8h18v4H3zM5 12v9h14v-9M12 8v13M12 8H8a3 3 0 1 1 3-3l1 3zm0 0h4a3 3 0 1 0-3-3l-1 3z',
  settings: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2',
  bot: 'M5 8h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2zM12 4v4M9 13h.1m6 0h.1M8 17h8',
  student: 'm2 9 10-5 10 5-10 5L2 9zm4 2v6c4 3 8 3 12 0v-6m4-2v7',
  flask: 'M9 3h6m-5 0v7L4 19a1 1 0 0 0 1 2h14a1 1 0 0 0 1-2l-6-9V3M7 15h10',
  key: 'M15 3a6 6 0 0 0-5 9L3 19v2h4l2-2v-2h2l3-3a6 6 0 1 0 1-11zM17 7h.1',
  tag: 'M3 3h8l10 10-8 8L3 11V3zm5 5h.1',
  users: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm8-7a4 4 0 0 1 0 7m5 10v-2a4 4 0 0 0-4-4',
  map: 'M20 10c0 6-8 11-8 11S4 16 4 10a8 8 0 1 1 16 0zM12 7a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
  spark: 'M12 2l2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5L12 2z',
  ban: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0zM6 6l12 12',
  help: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0zM9 9a3 3 0 1 1 4 3c-1 1-1 2-1 2m0 3h.1',
  github: 'M6 18c-3 1-3-2-4-2m12 6v-3c0-1 .1-2-1-3 5 0 8-2 8-6 0-2-1-3-2-4 0-1 0-2-.5-3-1 0-3 1-4 2a13 13 0 0 0-5 0c-1-1-3-2-4-2-.5 1-.5 2-.5 3-1 1-2 2-2 4 0 4 3 6 8 6-1 1-1 2-1 3v3'
};

/* ========================================
   REAL PROVIDER LOGOS
======================================== */

const brandIcons = {
  openai: [
    'simple-icons/openai',
    'bi/openai'
  ],
  chatgpt: [
    'simple-icons/openai',
    'bi/openai'
  ],
  claude: [
    'simple-icons/claude',
    'bi/claude',
    'simple-icons/anthropic'
  ],
  anthropic: [
    'simple-icons/anthropic'
  ],
  'google gemini': [
    'simple-icons/googlegemini',
    'logos/google-gemini'
  ],
  gemini: [
    'simple-icons/googlegemini',
    'logos/google-gemini'
  ],
  google: [
    'simple-icons/google'
  ],
  perplexity: [
    'simple-icons/perplexity'
  ],
  'github copilot': [
    'simple-icons/githubcopilot',
    'logos/github-copilot'
  ],
  'github education': [
    'simple-icons/github'
  ],
  github: [
    'simple-icons/github'
  ],
  'microsoft copilot': [
    'simple-icons/microsoftcopilot',
    'logos/microsoft-copilot'
  ],
  microsoft: [
    'mdi/microsoft'
  ],
  grok: [
    'simple-icons/grok',
    'logos/grok-icon',
    'simple-icons/x'
  ],
  xai: [
    'simple-icons/xai',
    'simple-icons/x'
  ],
  jio: [
    'simple-icons/reliancejio',
    'simple-icons/jio'
  ],
  airtel: [
    'simple-icons/airtel'
  ],
  deepseek: [
    'simple-icons/deepseek'
  ],
  cursor: [
    'simple-icons/cursor'
  ],
  windsurf: [
    'simple-icons/windsurf'
  ],
  lovable: [
    'simple-icons/lovable'
  ],
  replit: [
    'simple-icons/replit'
  ],
  elevenlabs: [
    'simple-icons/elevenlabs'
  ],
  midjourney: [
    'simple-icons/midjourney',
    'logos/midjourney'
  ],
  'adobe firefly': [
    'simple-icons/adobefirefly',
    'simple-icons/adobe'
  ],
  adobe: [
    'simple-icons/adobe'
  ],
  notion: [
    'simple-icons/notion'
  ],
  figma: [
    'simple-icons/figma'
  ],
  discord: [
    'simple-icons/discord'
  ]
};

const navIcons = {
  dashboard: 'dashboard',
  offers: 'gift',
  sources: 'globe',
  analytics: 'chart',
  alerts: 'bell',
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

  const names = String(name || '')
    .toLowerCase()
    .trim()
    .split(/\s*\/\s*/)
    .filter(Boolean);

  if (names.length > 1) {
    mark.classList.add('partner-mark');
  }

  for (const n of names.slice(0, 2)) {
    const slot = node('span', 'brand-slot');

    slot.append(icon('bot'));
    mark.append(slot);

    const candidates = brandIcons[n];

    if (!candidates) continue;

    let next = 0;

    const img = node('img', 'brand-logo');

    img.alt = '';
    img.decoding = 'async';
    img.referrerPolicy = 'no-referrer';

    function attempt() {
      if (next >= candidates.length) {
        img.remove();
        return;
      }

      img.src =
        'https://api.iconify.design/' +
        candidates[next++] +
        '.svg';
    }

    img.addEventListener('load', () => {
      if (img.naturalWidth > 0) {
        slot.classList.add('loaded');
      }
    });

    img.addEventListener('error', () => {
      slot.classList.remove('loaded');
      attempt();
    });

    slot.append(img);
    attempt();
  }

  if (!mark.childNodes.length) {
    mark.append(icon('bot'));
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
    const name = navIcons[a.hash.slice(1)];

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

const filters = {
  query: '',
  category: 'All offers',
  provider: 'All platforms',
  status: 'All statuses',
  sourceQuery: '',
  sourceStatus: 'All sources'
};

/* ========================================
   SAFE DOM UTILITIES
======================================== */

function node(tag, cls, text) {
  const e = document.createElement(tag);

  if (cls) e.className = cls;

  if (text !== undefined) {
    e.textContent = String(text);
  }

  return e;
}

function svg(tag, attrs) {
  const e = document.createElementNS(
    'http://www.w3.org/2000/svg',
    tag
  );

  for (const [k, v] of Object.entries(attrs)) {
    e.setAttribute(k, v);
  }

  return e;
}

function icon(name) {
  const s = svg('svg', {
    viewBox: '0 0 24 24',
    class: 'icon',
    'aria-hidden': 'true'
  });

  s.append(
    svg('path', {
      d: paths[name] || paths.layers
    })
  );

  return s;
}

function box(cls, ...children) {
  const e = node('div', cls);
  e.append(...children);
  return e;
}

function button(label, action, i, primary = false) {
  const b = node(
    'button',
    `btn${primary ? ' primary' : ''}`
  );

  b.type = 'button';

  if (i) b.append(icon(i));

  b.append(document.createTextNode(label));
  b.addEventListener('click', action);

  return b;
}

function link(label, url, cls = '', i) {
  let u;

  try {
    u = new URL(url);

    if (u.protocol !== 'https:') {
      throw Error();
    }
  } catch {
    return node('span', cls, label);
  }

  const a = node('a', cls);

  a.href = u.href;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';

  a.append(document.createTextNode(label));

  if (i) a.append(icon(i));

  return a;
}

function navLink(label, page, cls = '') {
  const a = node('a', cls);

  a.href = '#' + page;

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

function fmt(x) {
  if (!x || !Number.isFinite(Date.parse(x))) {
    return 'Not available';
  }

  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    dateStyle: 'medium',
    timeStyle: 'short'
  }).format(new Date(x)) + ' IST';
}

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

function empty(title, description, i = 'inbox') {
  return box(
    'empty',
    icon(i),
    node('strong', '', title),
    node('p', '', description)
  );
}

function header(title, subtitle, ...actions) {
  const h = node('h1', '', title);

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

function sourceCounts() {
  const s = latest?.sources || [];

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
  return button(
    busy ? 'Refreshing…' : 'Refresh data',
    refresh,
    'refresh'
  );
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
    link(
      'Official terms',
      o.source,
      'btn',
      'arrow'
    )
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
        `${o.length} total reviewed records`,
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

  const cards = box('offer-grid');

  for (
    const item of [...act]
      .sort((a, b) =>
        Number(b.kind === 'Free premium') -
        Number(a.kind === 'Free premium')
      )
      .slice(0, 8)
  ) {
    cards.append(offerCard(item));
  }

  v.append(
    section(
      'Reviewed active offers',
      act.length
        ? cards
        : box(
          'panel',
          empty(
            latest
              ? 'No active reviewed offers'
              : 'Waiting for cloud data',
            'Only evidence-reviewed offers are shown. Source changes alone do not count as verified offers.'
          )
        ),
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
        'Official source changes',
        changeList(changed.slice(0, 5))
      ),
      panel('Source health', health)
    )
  );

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
  'Expiring soon'
];

function filteredOffers() {
  return (latest?.offers || []).filter(o => {
    const q = filters.query.trim().toLowerCase();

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

    return o.kind === (
      c === 'Student / partner'
        ? 'Student/partner'
        : c
    );
  });
}

function select(label, opts, value, fn) {
  const s = node('select');

  s.setAttribute('aria-label', label);

  for (const x of opts) {
    const opt = node('option', '', x);

    opt.value = x;
    s.append(opt);
  }

  s.value = value;

  s.addEventListener(
    'change',
    () => fn(s.value)
  );

  return s;
}

function search(value, placeholder, fn, id) {
  const i = node('input');

  i.type = 'search';
  i.value = value;
  i.placeholder = placeholder;
  i.id = id;

  i.setAttribute('aria-label', placeholder);

  i.addEventListener(
    'input',
    () => fn(i.value)
  );

  return box(
    'search',
    icon('search'),
    i
  );
}

function table(headers, rows) {
  const t = node('table');
  const head = node('thead');
  const hr = node('tr');
  const body = node('tbody');

  for (const h of headers) {
    const th = node('th', '', h);

    th.scope = 'col';
    hr.append(th);
  }

  head.append(hr);

  for (const r of rows) {
    const tr = node('tr');

    for (const c of r) {
      const td = node('td');

      if (c instanceof Node) {
        td.append(c);
      } else {
        td.textContent = c ?? '—';
      }

      tr.append(td);
    }

    body.append(tr);
  }

  t.append(head, body);

  return box('table-wrap', t);
}

function details(o) {
  const d = node('details', 'details');

  d.append(
    node('summary', '', 'Offer details')
  );

  const dl = node('dl');

  for (
    const [k, v] of Object.entries({
      Price: o.price,
      Start: o.start,
      Renewal: o.renewal,
      India: o.india
    })
  ) {
    dl.append(
      node('dt', '', k),
      node('dd', '', v || 'Unknown')
    );
  }

  d.append(dl);

  return d;
}

function offersResults() {
  const r = $('offer-results');

  if (!r) return;

  const items = filteredOffers();

  r.replaceChildren();

  if (!items.length) {
    r.append(
      empty(
        latest
          ? 'No matching reviewed offers'
          : 'Waiting for cloud data',
        'Try another filter, or check source monitoring. No invented deals are displayed.'
      )
    );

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
    ),
    node(
      'div',
      'table-note',
      `${items.length} matching offer(s) · All entries depend on reviewed official terms.`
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
  const v = box(
    '',
    header(
      'Offers Explorer',
      'Browse and filter evidence-reviewed offers from official sources.',
      button(
        'Export JSON',
        exportOffers,
        'download'
      )
    )
  );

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
    'toolbar',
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
      }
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
      }
    )
  );

  const r = box('panel');

  r.id = 'offer-results';

  v.append(f, toolbar, r);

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

  const all = latest?.sources || [];

  const list = all.filter(s =>
    (
      filters.sourceStatus === 'All sources' ||
      sourceState(s) === filters.sourceStatus
    ) &&
    (
      !q ||
      `${s.provider} ${s.url} ${s.error || ''}`
        .toLowerCase()
        .includes(q)
    )
  );

  r.replaceChildren();

  if (!list.length) {
    r.append(empty(
      latest ? 'No matching platforms' : 'Loading platforms',
      'Try changing your search or source filters.'
    ));
    return;
  }

  // Group official sources by provider.
  const groups = new Map();

  for (const s of list) {
    const name = s.provider || 'Unknown';

    if (!groups.has(name)) {
      groups.set(name, []);
    }

    groups.get(name).push(s);
  }

  const expanded = new Set();

  const heading = box(
    'platform-heading',
    node('strong', '', 'All platforms'),
    node('span', 'muted', `${groups.size} platforms`)
  );

  const grid = box('platform-grid');

  for (const [name, sources] of groups) {
    const reached = sources.filter(
      s => sourceState(s) === 'Reached'
    ).length;

    const errors = sources.filter(
      s => sourceState(s) === 'Error'
    ).length;

    const unchecked = sources.length - reached - errors;

    const card = box('platform-card');

    // Reuse existing monochrome provider logo.
    const brand = provider(name);
    const mark = brand.querySelector('.provider-mark');

    const health = pill(
      errors
        ? 'Needs attention'
        : unchecked
          ? 'Unchecked'
          : 'Operational',
      errors ? 'warn' : unchecked ? '' : 'good'
    );

    const top = box(
      'platform-top',
      mark || icon('globe'),
      health
    );

    const description = node(
      'p',
      'platform-description',
      descriptions[name] ||
        `Official offers and announcements from ${name}.`
    );

    const stats = box(
      'platform-stats',
      labeledSourceStat(
        'layers',
        `${sources.length} sources`
      ),
      labeledSourceStat(
        'check',
        `${reached} reached`
      ),
      labeledSourceStat(
        'alert',
        `${errors} errors`
      )
    );

    const sourceList = box('platform-source-list');
    sourceList.hidden = true;

    for (const s of sources) {
      const row = box(
        'platform-source-row',
        box(
          'source-info',
          link(
            sourceHost(s),
            s.url,
            'source-domain',
            'arrow'
          ),
          node('small', 'source-url', s.url),
          node(
            'small',
            'muted',
            `Checked: ${fmt(s.checked)}`
          ),
          node(
            'small',
            'muted',
            `Last change: ${fmt(s.changed)}`
          )
        ),
        box(
          'source-status',
          pill(
            sourceState(s),
            s.error
              ? 'bad'
              : s.last_success
                ? 'good'
                : 'warn'
          ),
          node('small', 'muted', s.error || '')
        )
      );

      sourceList.append(row);
    }

    const toggle = button(
      'View sources',
      () => {
        const open = !expanded.has(name);

        if (open) {
          expanded.add(name);
        } else {
          expanded.delete(name);
        }

        sourceList.hidden = !open;

        toggle.replaceChildren(
          icon('layers'),
          document.createTextNode(
            open ? 'Hide sources' : 'View sources'
          )
        );

        toggle.setAttribute(
          'aria-expanded',
          String(open)
        );
      },
      'layers',
      true
    );

    toggle.setAttribute('aria-expanded', 'false');

    const actions = box(
      'platform-actions',
      toggle,
      link(
        'Official page',
        sources[0]?.url,
        'btn',
        'arrow'
      )
    );

    card.append(
      top,
      node('h3', 'platform-title', name),
      description,
      stats,
      actions,
      sourceList
    );

    grid.append(card);
  }

  r.append(heading, grid);

  r.append(
    node(
      'p',
      'platform-footer',
      `${list.length} of ${all.length} sources across ` +
      `${groups.size} platforms. Source reachability ` +
      'does not confirm an active offer.'
    )
  );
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
    header(
    'Monitored platforms',
    'Track AI offers and subscription benefits across official sources.',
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
        'No successful scan yet',
        'clock',
        'warn'
      )
    )
  );

  const r = box('platform-container');

  r.id = 'source-results';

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
        }
      )
    ),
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
    header(
      'Analytics',
      'Source reachability, provider breakdown and recorded changes.',
      refreshButton()
    ),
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
    ),
    box(
      'panel',
      empty(
        'Historical analytics not available yet',
        'The current scanner stores only its latest snapshot. Scan-duration charts, success trends and historical notifications require backend history collection.',
        'chart'
      )
    )
  );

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
    header(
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
        'The current scanner queues new reviewed offer versions, excluding offers that need recheck. Delivery attempts are at-most-once; expiry reminders are not implemented.',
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
        'Inspect the Discord notification job logs in GitHub Actions. The dashboard does not have delivery history.',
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
    )
  );
}

/* ========================================
   THEME SYSTEM
======================================== */

function getTheme() {
  try {
    return localStorage.getItem('aow-theme') === 'dark'
      ? 'dark'
      : 'light';
  } catch {
    return 'light';
  }
}

function applyTheme(value) {
  theme = value;

  document.documentElement.dataset.theme = value;

  try {
    localStorage.setItem('aow-theme', value);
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

function settings() {
  return box(
    '',
    header(
      'Settings',
      'Local appearance and current cloud configuration.'
    ),
    box(
      'settings-grid',
      setting(
        'Appearance',
        'Theme preference is stored only in this browser.',
        'sun',
        button(
          theme === 'light'
            ? 'Switch to dark'
            : 'Switch to light',
          () => {
            applyTheme(
              theme === 'light'
                ? 'dark'
                : 'light'
            );

            render();
          },
          theme === 'light' ? 'moon' : 'sun'
        )
      ),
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

/* ========================================
   CLOUD STATUS AND ROUTING
======================================== */

function updateNotice() {
  const n = $('notice');

  n.className = 'notice';

  if (loadError) {
    n.classList.add('bad');

    n.textContent =
      loadError +
      (
        latest
          ? ` · Showing cached snapshot from ${fmt(latest.checked)}`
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

  const age =
    (Date.now() - Date.parse(latest.checked)) /
    3600000;

  n.classList.add(
    age > 3 ? 'warn' : 'good'
  );

  n.textContent =
    `${age > 3 ? 'Stale snapshot · ' : ''}` +
    `Last cloud scan: ${fmt(latest.checked)}` +
    ` · ${sourceCounts().ok} sources reached` +
    (busy ? ' · Refreshing…' : '');
}

function page() {
  const p = location.hash.slice(1);

  return pages.includes(p)
    ? p
    : 'dashboard';
}

function render() {
  const p = page();

  for (const a of $('nav').querySelectorAll('a')) {
    const on = a.hash === '#' + p;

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
    sources,
    analytics,
    alerts,
    settings
  };

  $('view').replaceChildren(
    views[p]()
  );

  if (p === 'offers') {
    offersResults();
  }

  if (p === 'sources') {
    sourceResults();
  }

  updateNotice();

  $('repo-footer').href = repoUrl();

  document.title =
    `${p[0].toUpperCase() + p.slice(1)} | AI Offers Monitoring`;
}

/* ========================================
   CLOUD DATA FETCHING
======================================== */

async function getJSON(url) {
  const r = await fetch(url, {
    cache: 'no-store'
  });

  if (!r.ok) {
    throw Error(`HTTP ${r.status}`);
  }

  return r.json();
}

async function refresh() {
  if (busy) return;

  busy = true;

  updateNotice();

  try {
    const c = await getJSON('config.json');

    if (
      !c ||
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

    if (
      !d ||
      !Array.isArray(d.sources) ||
      !Array.isArray(d.offers) ||
      d.sources.some(
        s => !s || typeof s.url !== 'string'
      ) ||
      d.offers.some(
        o => !o || typeof o.title !== 'string'
      )
    ) {
      throw Error('Invalid data schema');
    }

    latest = d;
    loadError = '';

  } catch (e) {
    loadError =
      `Cloud data unavailable (${e.message}). ` +
      'Check repository configuration and Actions status.';

  } finally {
    busy = false;

    const f = document.activeElement?.id;
    const pos = document.activeElement?.selectionStart;

    render();

    if (
      ['offer-search', 'source-search'].includes(f)
    ) {
      const i = $(f);

      if (i) {
        i.focus();

        try {
          i.setSelectionRange(pos, pos);
        } catch {}
      }
    }
  }
}

/* ========================================
   QUICK SEARCH AND EVENTS
======================================== */

function quickSearch() {
  if (page() !== 'offers') {
    location.hash = 'offers';

    setTimeout(
      () => $('offer-search')?.focus(),
      0
    );
  } else {
    $('offer-search')?.focus();
  }
}

window.addEventListener('hashchange', () => {
  render();
  window.scrollTo(0, 0);
});

$('theme').addEventListener('click', () => {
  applyTheme(
    theme === 'light'
      ? 'dark'
      : 'light'
  );

  if (page() === 'settings') {
    render();
  }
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