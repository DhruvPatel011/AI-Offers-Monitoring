import { httpsUrl } from './data.mjs';
import { lucide } from './lucide.mjs';

const paths = {
  layers: 'M12 3 3 8l9 5 9-5-9-5ZM3 12l9 5 9-5M3 16l9 5 9-5',
  menu: 'M4 6h16M4 12h16M4 18h16',
  'panel-left-open': 'M9 4v16m5-11 3 3-3 3M5 4h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z',
  'panel-left-close': 'M9 4v16m8-11-3 3 3 3M5 4h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z',
  clock: 'M12 7v5l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0',
  alert: 'M12 3 2.5 20h19L12 3Zm0 6v4m0 3v.1',
  download: 'M12 3v12m-5-5 5 5 5-5M4 17v4h16v-4',
  bell: 'M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4',
  shield: 'M12 3 4 6v6c0 5 4 8 8 10 4-2 8-5 8-10V6l-8-3Zm-4 9 3 3 5-6',
  chart: 'M4 3v17h17M8 15l4-5 4 3 5-7',
  play: 'm8 5 12 7-12 7V5Z',
  student: 'm2 9 10-5 10 5-10 5L2 9zm4 2v6c4 3 8 3 12 0v-6m4-2v7',
  flask: 'M9 3h6m-5 0v7L4 19a1 1 0 0 0 1 2h14a1 1 0 0 0 1-2l-6-9V3M7 15h10',
  tag: 'M3 3h8l10 10-8 8L3 11V3zm5 5h.1',
  'credit-card': 'M3 5h18a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Zm-1 5h20M6 15h3',
  crown: 'm2 8 5 4 5-7 5 7 5-4-3 12H5L2 8Z',
  database: 'M21 6c0 2-4 4-9 4S3 8 3 6s4-4 9-4 9 2 9 4ZM3 6v12c0 2 4 4 9 4s9-2 9-4V6M3 12c0 2 4 4 9 4s9-2 9-4',
  'circle-x': 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0Zm-7-3-6 6m0-6 6 6',
  activity: 'M2 12h4l3-8 5 16 3-8h5',
  hourglass: 'M5 3h14M5 21h14M6 3v2c0 3 2 5 6 7 4-2 6-4 6-7V3M6 21v-2c0-3 2-5 6-7 4 2 6 4 6 7v2',
  info: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM12 11v5m0-8h.01',
  'file-text': 'M6 2h8l6 6v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2Zm8 0v6h6M8 13h8m-8 4h8',
  'external-link': 'M15 3h6v6m0-6-9 9M11 5H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-6',
  zap: 'm13 2-9 12h7l-1 8 10-12h-7l1-8Z',
  link: 'M10 13a4 4 0 0 0 6 0l4-4a4 4 0 0 0-6-6l-2 2m2 6a4 4 0 0 0-6 0l-4 4a4 4 0 0 0 6 6l2-2',
  users: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm8-7a4 4 0 0 1 0 7m5 10v-2a4 4 0 0 0-4-4',
  map: 'M20 10c0 6-8 11-8 11S4 16 4 10a8 8 0 1 1 16 0zM12 7a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
  spark: 'M12 2l2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5L12 2z',
  ban: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0zM6 6l12 12',
  help: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0zM9 9a3 3 0 1 1 4 3c-1 1-1 2-1 2m0 3h.1',
  github: 'M6 18c-3 1-3-2-4-2m12 6v-3c0-1 .1-2-1-3 5 0 8-2 8-6 0-2-1-3-2-4 0-1 0-2-.5-3-1 0-3 1-4 2a13 13 0 0 0-5 0c-1-1-3-2-4-2-.5 1-.5 2-.5 3-1 1-2 2-2 4 0 4 3 6 8 6-1 1-1 2-1 3v3'
};

export function node(tag, cls, text) {
  const e = document.createElement(tag);

  if (cls) e.className = cls;

  if (text !== undefined) {
    e.textContent = String(text);
  }

  return e;
}

export function svg(tag, attrs) {
  const e = document.createElementNS(
    'http://www.w3.org/2000/svg',
    tag
  );

  for (const [k, v] of Object.entries(attrs)) {
    e.setAttribute(k, v);
  }

  return e;
}

export function icon(name) {
  const s = svg('svg', {
    viewBox: '0 0 24 24',
    class: 'icon',
    'aria-hidden': 'true'
  });

  if (Object.hasOwn(lucide, name)) {
    for (const [tag, attributes] of lucide[name]) s.append(svg(tag, attributes));
  } else {
    s.append(svg('path', { d: paths[name] || paths.layers }));
  }

  return s;
}

export function box(cls, ...children) {
  const e = node('div', cls);
  e.append(...children);
  return e;
}

export function button(label, action, i, primary = false) {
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

export function iconButton(label, action, glyph, className = 'tool-icon-button') {
  const control = button('', action, glyph);
  control.classList.add(className);
  control.title = label;
  control.setAttribute('aria-label', label);
  return control;
}

const accessTones = new Map([
  ...['Free tier', 'Free tier documented', 'Free allocation', 'Free model variants', 'Free premium']
    .map(label => [label, 'free']),
  ...['Free credits', 'Initial allowance', 'Initial credits', 'Recurring credits', 'Temporary credits', 'Trial key',
    'Trial', 'Card-required trial', 'Credits'].map(label => [label, 'limited']),
  ...['Downloadable models', 'Downloadable weights', 'Local API', 'Open source', 'Self-hosted']
    .map(label => [label, 'local']),
  ...['Paid plans', 'Paid API', 'Prepaid API', 'User-billed access'].map(label => [label, 'paid'])
]);

export function accessChip(label, className = 'tool-chip') {
  const chip = node('span', className, label);
  const tone = accessTones.get(label);
  if (tone) chip.dataset.accessTone = tone;
  return chip;
}

export function scrollableCode(label, code) {
  const pre = node('pre', 'api-code');
  pre.tabIndex = 0;
  pre.setAttribute('role', 'region');
  pre.setAttribute('aria-label', label);
  pre.append(code);
  return pre;
}

export function link(label, url, cls = '', i) {
  const u = httpsUrl(url);
  if (!u) return node('span', cls, label);

  const a = node('a', cls);

  a.href = u.href;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';

  a.append(document.createTextNode(label));

  if (i) a.append(icon(i));

  return a;
}

export function select(label, opts, value, fn, id) {
  const s = node('select');

  s.setAttribute('aria-label', label);
  if (id) s.id = id;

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

export function search(value, placeholder, fn, id) {
  const i = node('input');

  i.type = 'search';
  i.value = value;
  i.placeholder = placeholder;
  i.id = id;
  i.name = id;
  i.autocomplete = 'off';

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

export function empty(title, description, i = 'inbox') {
  return box(
    'empty',
    icon(i),
    node('strong', '', title),
    node('p', '', description)
  );
}

export function table(headers, rows, label) {
  const element = node('table');
  if (label) element.setAttribute('aria-label', label);
  const head = node('thead');
  const headings = node('tr');
  for (const heading of headers) {
    const column = node('th', '', heading);
    column.scope = 'col';
    headings.append(column);
  }
  head.append(headings);
  const body = node('tbody');
  for (const row of rows) {
    const tr = node('tr');
    for (const value of row) {
      const td = node('td');
      if (value instanceof Node) td.append(value);
      else td.textContent = value ?? '—';
      tr.append(td);
    }
    body.append(tr);
  }
  element.append(head, body);
  const wrapper = box('table-wrap', element);
  if (label) {
    wrapper.tabIndex = 0;
    wrapper.setAttribute('role', 'region');
    wrapper.setAttribute('aria-label', label);
  }
  return wrapper;
}
