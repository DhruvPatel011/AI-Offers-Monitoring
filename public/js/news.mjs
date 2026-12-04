import { newsMark, providerMark } from './brand.mjs';
import { catalogState } from './catalog.mjs';
import { openDrawer } from './drawer.mjs';
import { dropdown, popup } from './filter-controls.mjs';
import { loadHub, toggleBookmark, toggleWatch } from './hub-state.mjs';
import { openReleaseCalendar } from './monitoring.mjs';
import { featuredNews, hasNewsDetails, indiaNews, newsDateLabel, newsDay, newsGroups, newsHref, newsProvider, newsRank, newsTime, newsTimestamp, newsTopic } from './news-data.mjs';
import { readPreference, writePreference } from './preferences.mjs';
import { box, button, empty, icon, iconButton, link, node, search } from './ui.mjs';

const categories = [['All updates','list'], ['Model releases','cpu'], ['Product updates','layers'],
  ['Developer updates','git'], ['Pricing','tag'], ['Deprecations','alert'], ['India','map'], ['Announcements','globe']];
const defaults = {category:'All updates', provider:'All providers', period:'Any date', reading:'Any status'};
const pageSize = 12;
const readKey = 'aow-news-read';
const hour = 3600000;
const follows = () => new Set(loadHub().watches.filter(row => row.group === 'provider').map(row => newsProvider(row.id)));

function anchor(label, href, cls = '') {
  const a = node('a', cls, label);
  a.href = href;
  return a;
}

function meta(item, showDate = true) {
  const stamp = showDate ? newsTimestamp(item.published) : newsTime(item.published);
  const time = node('time', '', stamp);
  time.dateTime = item.published;
  return box('news-meta', newsMark(item),
    node('span', 'news-provider', item.provider), node('span', 'news-topic', newsTopic(item)),
    ...(indiaNews(item) ? [node('span', 'news-region', 'India')] : []), ...(stamp ? [time] : []));
}

function detailsSection(label, ...content) {
  const section = node('section', 'tools-detail-section');
  section.append(node('h3', '', label), ...content);
  return section;
}

export function newsView({config, getOffers, today, hash, query}) {
  const state = catalogState('news', config);
  const params = new URLSearchParams(hash.split('?')[1]);
  const mode = ['saved', 'following'].includes(params.get('view')) ? params.get('view') : '';
  let shared = params.get('article');
  let queuedShared = false;
  let input = query;
  let visible = pageSize;
  const filters = {...defaults};
  const persisted = readPreference(readKey, []);
  let read = new Set(Array.isArray(persisted) ? persisted.filter(value => typeof value === 'string' && /^news-[a-z0-9-]{1,75}$/.test(value)).slice(-350) : []);
  const refresh = button('Refresh news', () => load(true), 'refresh', true);
  const sources = button('Feed sources', () => sourceDrawer(), 'globe');
  const calendar = button('Release calendar', () => openReleaseCalendar(calendar, getOffers(), today, async () => {
    const models = catalogState('models', config);
    if (models.pending) await models.pending;
    if (!models.data) throw Error('Model catalog unavailable');
    return models.data.records;
  }, state.data?.records || []), 'calendar');
  const status = node('p', 'tools-meta news-status');
  status.setAttribute('role', 'status');
  const notice = node('p', 'tools-meta news-feedback');
  notice.setAttribute('role', 'status');
  const copyField = node('input', 'news-copy');
  copyField.readOnly = true;
  copyField.hidden = true;
  copyField.setAttribute('aria-label', 'Copyable article link');
  const tabs = node('nav', 'news-tabs');
  tabs.setAttribute('aria-label', 'News collections');
  for (const [name,value,glyph] of [['Latest','','clock'], ['Saved','saved','bookmark'], ['Following','following','users']]) {
    const a = anchor(name, value ? '#/news?view=' + value : '#/news', value === mode ? 'active' : '');
    a.prepend(icon(glyph));
    if (value === mode) a.setAttribute('aria-current', 'page');
    tabs.append(a);
  }
  const toolbar = box('tools-toolbar news-toolbar');
  const searchBox = search(query, 'Search headlines, products or providers…', value => {
    input = value;
    visible = pageSize;
    render();
  }, 'catalog-search');
  const field = searchBox.querySelector('input');
  const controls = box('actions');
  toolbar.append(searchBox, controls);
  const topicBar = box('tools-collections news-categories');
  topicBar.setAttribute('role', 'group');
  topicBar.setAttribute('aria-label', 'News categories');
  const topics = categories.map(([topic, glyph]) => {
    const action = button(topic, () => {
      filters.category = topic;
      visible = pageSize;
      render();
    }, glyph);
    action.className = 'filter';
    topicBar.append(action);
    return [topic, action];
  });
  const results = box('news-results');
  const count = node('p', 'tools-meta');
  count.setAttribute('role', 'status');
  const back = anchor('Back to latest', '#/news', 'btn');
  const page = box('tools-module news-module', box('tools-heading news-heading',
    box('', node('h1', '', 'AI News & Releases'), node('p', 'sub', 'Official announcements, changelogs and confirmed dates.')),
    box('actions', calendar, sources, refresh)), status, tabs, box('news-discovery', topicBar, toolbar),
  back, count, notice, copyField, results);
  let choices = [];

  function clearFilters() {
    Object.assign(filters, defaults);
    input = '';
    field.value = '';
    visible = pageSize;
    render();
  }

  function buildFilters() {
    const providers = [...new Set((state.data?.records || []).map(item => item.provider))].sort((a,b) => a.localeCompare(b));
    if (!providers.includes(filters.provider)) filters.provider = defaults.provider;
    const panel = box('tools-filter-panel');
    const advanced = popup('Filters', 'sliders', panel);
    advanced.trigger.disabled = !state.data;
    choices = [
      ['provider', 'Provider', ['All providers', ...providers]],
      ['period', 'Published', ['Any date','Last 7 days','Last 30 days','Last 90 days']],
      ['reading', 'Reading status', ['Any status','Unread','Read']]
    ].map(([key,label,values]) => {
      const choice = dropdown(label, values, () => filters[key], value => {
        filters[key] = value;
        visible = pageSize;
        render();
      });
      panel.append(box('tools-filter-row', node('span', '', label), choice.element));
      return choice;
    });
    const reset = button('Clear filters', clearFilters);
    panel.append(reset);
    choices.push({sync() {
      const active = ['provider','period','reading'].filter(key => filters[key] !== defaults[key]).length;
      advanced.labelNode.textContent = active ? 'Filters (' + active + ')' : 'Filters';
      reset.disabled = !active && !input && filters.category === defaults.category;
    }});
    controls.replaceChildren(advanced.element);
  }

  function updateRead(item, value, feedback = notice) {
    if (read.has(item.id) === value) return true;
    const updated = new Set(read);
    if (value) updated.add(item.id);
    else updated.delete(item.id);
    const ids = [...updated].slice(-350);
    if (!writePreference(readKey, ids)) {
      feedback.textContent = 'Could not save reading status in this browser.';
      return false;
    }
    read = new Set(ids);
    return true;
  }

  function bookmark(item, feedback = notice) {
    const saved = loadHub().saved.news.includes(item.id);
    const control = iconButton((saved ? 'Remove bookmark: ' : 'Save article: ') + item.title, () => {
      const added = toggleBookmark('news', item.id);
      if (added === null) {feedback.textContent = 'Could not update My Hub bookmarks.'; return;}
      feedback.textContent = added ? 'Article saved in My Hub.' : 'Bookmark removed.';
      control.setAttribute('aria-pressed', String(added));
      control.setAttribute('aria-label', (added ? 'Remove bookmark: ' : 'Save article: ') + item.title);
      control.title = control.getAttribute('aria-label');
      renderWithFocus();
    }, 'bookmark');
    control.setAttribute('aria-pressed', String(saved));
    control.dataset.focusKey = 'news-save:' + item.id;
    control.dataset.newsBookmark = '';
    return control;
  }

  function followButton(provider, feedback) {
    const name = newsProvider(provider);
    const follower = () => loadHub().watches.find(watch => watch.group === 'provider' && newsProvider(watch.id) === name);
    const follow = button('', () => {
      const existing = follower();
      const added = toggleWatch('provider', existing?.id || name, existing?.name || name);
      if (added === null) {feedback.textContent = 'Could not update the My Hub watchlist.'; return;}
      sync();
      feedback.textContent = added ? name + ' followed in My Hub.' : name + ' unfollowed.';
      renderWithFocus();
    });
    function sync() {
      const following = Boolean(follower());
      follow.lastChild.textContent = (following ? 'Unfollow ' : 'Follow ') + name;
      follow.setAttribute('aria-pressed', String(following));
    }
    sync();
    return follow;
  }

  async function copyShare(item, feedback = notice, fallback = copyField) {
    const url = new URL(location.href);
    url.hash = newsHref(item.id);
    try {
      await navigator.clipboard.writeText(url.href);
      fallback.hidden = true;
      feedback.textContent = 'Article link copied.';
    } catch {
      fallback.value = url.href;
      fallback.hidden = false;
      fallback.focus();
      fallback.select();
      feedback.textContent = 'Copy the selected article link.';
    }
  }

  function articleLink(item, featured, lead = false) {
    const title = hasNewsDetails(item)
      ? button(item.title, () => articleDrawer(item, title), 'arrow-right')
      : link(item.title, item.source, '', 'arrow');
    title.className = 'news-title';
    title.dataset.focusKey = 'news-title:' + item.id;
    if (!hasNewsDetails(item)) {
      title.addEventListener('click', () => {
        updateRead(item, true);
        setTimeout(() => { if (page.isConnected) renderWithFocus(); }, 0);
      });
    }
    const row = node('article', lead ? 'news-feature-item news-feature-lead' : featured ? 'news-feature-item' : 'news-row');
    const heading = node(shared ? 'h2' : featured ? 'h3' : 'h4');
    heading.append(title);
    const body = box('news-item-copy', meta(item, featured || Boolean(shared)), heading);
    if (item.summary || item.excerpt) body.append(node('p', 'news-excerpt', item.summary || item.excerpt));
    const markRead = iconButton((read.has(item.id) ? 'Mark unread: ' : 'Mark read: ') + item.title, () => {
      const value = !read.has(item.id);
      if (updateRead(item, value)) {
        notice.textContent = value ? 'Marked as read.' : 'Marked as unread.';
        renderWithFocus();
      }
    }, 'check');
    markRead.setAttribute('aria-pressed', String(read.has(item.id)));
    markRead.dataset.focusKey = 'news-read:' + item.id;
    const share = iconButton('Share article: ' + item.title, () => copyShare(item), 'share');
    if (!read.has(item.id)) {
      const unread = node('span', 'news-unread');
      unread.append(node('span', 'sr-only', 'Unread'));
      body.firstElementChild.append(unread);
    }
    const actions = box('news-actions', bookmark(item), markRead, share);
    if (lead) {
      const official = link('Official article', item.source, 'btn news-official', 'arrow');
      official.addEventListener('click', () => {
        if (updateRead(item, true)) setTimeout(() => { if (page.isConnected) renderWithFocus(); }, 0);
      });
      row.append(body, box('news-feature-footer', official, actions));
    } else row.append(body, actions);
    return row;
  }

  function articleDrawer(item, trigger) {
    updateRead(item, true);
    render();
    const feedback = node('p', 'tools-meta');
    feedback.setAttribute('role', 'status');
    const fallback = node('input', 'news-copy');
    fallback.readOnly = true;
    fallback.hidden = true;
    fallback.setAttribute('aria-label', 'Copyable article link');
    const actions = box('actions', link('Read official article', item.source, 'btn primary', 'arrow'),
      bookmark(item, feedback), button('Copy share link', () => copyShare(item, feedback, fallback), 'share'));
    const body = box('news-detail', meta(item), actions, fallback, feedback);
    if (item.summary) body.append(detailsSection('Summary', node('p', '', item.summary)));
    else if (item.excerpt) body.append(detailsSection('Source excerpt', node('p', '', item.excerpt)));
    if (item.changes?.length) {
      const list = node('ul');
      list.append(...item.changes.map(change => node('li', '', change)));
      body.append(detailsSection('Key changes', list));
    }
    if (item.products?.length) body.append(detailsSection('Affected products', node('p', '', item.products.join(' · '))));
    if (item.audience) body.append(detailsSection('Affected users', node('p', '', item.audience)));
    if (item.impact) body.append(detailsSection('Developer impact', node('p', '', item.impact)));
    if (item.event) body.append(detailsSection(item.event.label, node('p', '', newsDateLabel(item.event.date))));
    const resources = box('actions', ...(item.links || []).map(entry => link(entry.label, entry.href, 'btn', 'arrow')));
    if (item.offer) resources.append(anchor('Browse current verified offers', '#/offers', 'btn'));
    const names = {tools:'Tool', apis:'API', models:'Model', offers:'Offer'};
    for (const group of newsGroups) {
      if (!item.related?.[group]?.length) continue;
      const data = group === 'offers' ? {data:{records:getOffers()?.offers || []}} : catalogState(group, config);
      function related() {
        for (const id of item.related[group]) {
          const resource = data.data?.records.find(record => record.id === id);
          if (resource) {
            const query = new URLSearchParams({[group === 'apis' ? 'api' : group === 'models' ? 'model' : group === 'offers' ? 'offer' : 'q']:
              group === 'tools' ? resource.title : id});
            resources.append(anchor(names[group] + ' · ' + resource.title, '#/' + group + '?' + query, 'btn'));
          }
        }
        if (resources.children.length && !resources.parentElement) body.append(detailsSection('Related resources', resources));
      }
      if (data.pending) data.pending.then(related);
      else related();
    }
    if (resources.children.length && !resources.parentElement) body.append(detailsSection('Related resources', resources));
    body.append(box('actions news-follow', followButton(item.provider, feedback)));
    openDrawer(item.title, body, trigger);
  }

  function sourceDrawer() {
    const body = box('news-sources');
    const feedback = node('p', 'tools-meta');
    feedback.setAttribute('role', 'status');
    body.append(feedback);
    const groups = Map.groupBy(state.data?.feeds || [], entry => entry.provider);
    for (const [provider, entries] of [...groups].sort(([a],[b]) => a.localeCompare(b))) {
      const group = node('section', 'tools-detail-section');
      group.append(box('news-source-heading', providerMark(provider), node('h3', '', provider), followButton(provider, feedback)));
      for (const entry of entries) {
        const count = state.data.records.filter(item => item.feed === entry.id).length;
        const isStale = entry.lastSuccess && Date.now() - Date.parse(entry.lastSuccess) > 6 * hour;
        const last = entry.lastSuccess ? (isStale || entry.error ? 'Last successful check ' : 'Checked ') + newsTimestamp(entry.lastSuccess) : 'No successful check yet';
        group.append(box('news-source-line', link(entry.id, entry.url, '', 'arrow'),
          node('span', 'tools-meta', count + ' updates · ' + last),
          ...(entry.error ? [node('span', 'tools-meta', entry.error)] : [])));
      }
      body.append(group);
    }
    if (!groups.size) body.append(empty('Feed checks unavailable', 'Source status appears when the News snapshot loads.'));
    openDrawer('Official feed sources', body, sources);
  }

  function timeline(items) {
    const container = box('news-timeline');
    let dateGroup;
    let day;
    for (const item of items) {
      const date = newsDay(item.published);
      if (date !== day) {
        day = date;
        const time = node('time', '', newsDateLabel(date));
        time.dateTime = date;
        const heading = node('h3', 'news-date');
        heading.append(time);
        dateGroup = box('news-day');
        container.append(box('news-group', heading, dateGroup));
      }
      dateGroup.append(articleLink(item, false));
    }
    return container;
  }

  function renderWithFocus() {
    const current = document.activeElement;
    const key = current?.dataset.focusKey;
    const restore = Boolean(key && results.contains(current));
    render();
    if (restore) ([...results.querySelectorAll('[data-focus-key]')].find(el => el.dataset.focusKey === key) || field)
      .focus({preventScroll:true});
  }

  function render() {
    const data = state.data;
    const errors = data?.feeds.filter(feed => feed.error).length || 0;
    const healthy = data?.feeds.filter(feed => feed.lastSuccess && !feed.error).length || 0;
    const lastSuccess = data?.feeds.map(feed => feed.lastSuccess).filter(Boolean)
      .reduce((latest, time) => !latest || Date.parse(time) > Date.parse(latest) ? time : latest, null);
    refresh.setAttribute('aria-disabled', String(Boolean(state.pending)));
    refresh.lastChild.textContent = state.pending ? 'Refreshing…' : 'Refresh news';
    status.textContent = [
      state.error && data ? 'Refresh failed. Showing the last valid snapshot.' : '',
      data && state.origin === 'Bundled snapshot' ? state.origin : '',
      data ? (!lastSuccess || Date.now() - Date.parse(lastSuccess) > 6 * hour ? 'Older snapshot · ' : '') + 'Feeds checked ' + newsTimestamp(data.checked) :
        state.pending ? 'Loading official updates…' : 'News snapshot unavailable.',
      data ? 'Last successful feed check ' + newsTimestamp(lastSuccess) : '',
      data ? healthy + ' of ' + data.feeds.length + ' sources reached' : '',
      errors ? errors + ' need a recheck' : ''
    ].filter(Boolean).join(' · ');
    back.hidden = !shared;
    toolbar.parentElement.hidden = !!shared;
    topics.forEach(([topic, action]) => {
      const selected = topic === filters.category;
      action.classList.toggle('active', selected);
      action.setAttribute('aria-pressed', String(selected));
    });
    choices.forEach(choice => choice.sync());
    results.replaceChildren();
    count.textContent = '';
    if (!data) {
      if (state.pending) {
        const skeleton = box('news-skeleton', box(''), box(''), box(''));
        skeleton.setAttribute('aria-hidden', 'true');
        results.append(skeleton);
      } else {
        results.append(box('panel', empty('Could not load News', 'Retry the published snapshot.', 'alert'),
          button('Retry', () => load(true), 'refresh')));
      }
      return;
    }
    const saved = new Set(loadHub().saved.news);
    const followed = follows();
    const age = filters.period === defaults.period ? null : Number(filters.period.split(' ')[1]) * 24 * hour;
    const matches = data.records.map(item => [item, newsRank(item, input)]).filter(([item, rank]) => shared ? item.id === shared :
      Number.isFinite(rank) && (mode !== 'saved' || saved.has(item.id)) && (mode !== 'following' || followed.has(newsProvider(item.provider))) &&
      (filters.category === 'All updates' || (filters.category === 'India' ? indiaNews(item) : newsTopic(item) === filters.category)) &&
      (filters.provider === defaults.provider || item.provider === filters.provider) &&
      (age === null || Date.now() - Date.parse(item.published) <= age) &&
      (filters.reading === defaults.reading || read.has(item.id) === (filters.reading === 'Read')));
    const rows = matches.sort(([a,rankA],[b,rankB]) => rankA - rankB || b.published.localeCompare(a.published)).map(([item]) => item);
    count.textContent = rows.length + (rows.length === 1 ? ' update' : ' updates');
    if (!rows.length) {
      const [title, description] = shared ? ['Article unavailable', 'This article has left the published feed.'] :
        mode === 'saved' && !saved.size ? ['No saved articles','Bookmark updates to see them here and in My Hub.'] :
        mode === 'following' && !followed.size ? ['No providers followed','Follow providers from Feed sources or article details.'] :
        ['No matching updates','Try another search or clear your filters.'];
      results.append(box('panel', empty(title, description), ...(!shared && (input || Object.keys(defaults).some(key => filters[key] !== defaults[key])) ?
        [button('Reset filters', () => {clearFilters(); field.focus();})] : [])));
      return;
    }
    if (shared) {
      const item = rows[0];
      results.append(box('news-day', articleLink(item, false)));
      if (!queuedShared && hasNewsDetails(item)) {
        queuedShared = true;
        queueMicrotask(() => {
          if (page.isConnected && !document.querySelector('dialog[open]')) articleDrawer(item, results.querySelector('.news-title') || back);
        });
      }
      return;
    }
    const highlights = !mode && !input && Object.keys(defaults).every(key => filters[key] === defaults[key]) ? featuredNews(rows) : [];
    if (highlights.length) {
      const section = node('section', 'news-featured');
      section.append(node('h2', '', 'Featured updates'), box('news-feature-layout', articleLink(highlights[0], true, true),
        ...(highlights.length > 1 ? [box('news-feature-list', ...highlights.slice(1).map(item => articleLink(item, true)))] : [])));
      results.append(section);
    }
    const highlighted = new Set(highlights.map(item => item.id));
    const timelineRows = rows.filter(item => !highlighted.has(item.id));
    if (timelineRows.length) {
      const heading = node('h2', '', input ? 'Search results' : mode === 'saved' ? 'Saved articles' : mode === 'following' ? 'Followed providers' : 'Release feed');
      // Rank selects the page of matches. Chronology groups the visible results once per date.
      results.append(heading, timeline(timelineRows.slice(0, visible).sort((a,b) => b.published.localeCompare(a.published))));
    }
    if (timelineRows.length > visible) {
      const more = button('Load more', () => {
        const firstNew = timelineRows[visible]?.id;
        visible += pageSize;
        render();
        [...results.querySelectorAll('.news-title')].find(el => el.dataset.focusKey === 'news-title:' + firstNew)?.focus();
      }, 'chevron-down');
      results.append(box('news-pagination', more, node('p', 'tools-meta', 'Showing ' + visible + ' of ' + timelineRows.length + ' feed updates')));
    }
  }

  async function load(force = false) {
    if (force && state.pending) return;
    catalogState('news', config, force);
    if (!choices.length) buildFilters();
    render();
    if (state.pending) {
      await state.pending;
      if (!page.isConnected) return;
      buildFilters();
      render();
    }
  }
  page.addEventListener('snapshotchange', () => load());
  load();
  return page;
}

