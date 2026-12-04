import { moduleIcons } from './command.mjs';
import { readPreference, writePreference } from './preferences.mjs';
import { readRoute } from './routes.mjs';
import { icon } from './ui.mjs';

const preferenceKey = 'aow-sidebar-collapsed';

export function setupSidebar() {
  const sidebar = document.getElementById('site-sidebar');
  const panel = document.getElementById('sidebar-panel');
  const drawer = document.getElementById('mobile-navigation');
  const menu = document.getElementById('mobile-menu');
  const close = document.getElementById('sidebar-close');
  const toggle = document.getElementById('sidebar-toggle');
  const mobile = matchMedia('(max-width: 760px)');
  const links = [...panel.querySelectorAll('nav a')].map(link => {
    const page = readRoute(link.hash).page;
    link.prepend(icon(moduleIcons[page]));
    link.title = link.textContent.trim();
    return [page, link];
  });
  let collapsed = readPreference(preferenceKey, false) === true;

  function applyPreference() {
    const label = collapsed ? 'Expand sidebar' : 'Collapse sidebar';
    document.documentElement.dataset.sidebar = collapsed ? 'collapsed' : 'expanded';
    toggle.setAttribute('aria-expanded', String(!collapsed));
    toggle.setAttribute('aria-label', label);
    toggle.title = label;
    toggle.firstElementChild.replaceChildren(icon(collapsed ? 'panel-left-open' : 'panel-left-close'));
    toggle.lastElementChild.textContent = label;
  }

  function closeDrawer() {
    if (!drawer.open) return false;
    drawer.close();
    menu.setAttribute('aria-expanded', 'false');
    return true;
  }

  function placePanel() {
    const focusInPanel = panel.contains(document.activeElement);
    const focusOnMenu = document.activeElement === menu;
    const wasOpen = closeDrawer();
    (mobile.matches ? drawer : sidebar).append(panel);
    if (mobile.matches && focusInPanel) menu.focus({preventScroll: true});
    else if (!mobile.matches && (wasOpen || focusOnMenu)) {
      panel.querySelector('[aria-current="page"]')?.focus({preventScroll: true});
    }
  }

  menu.addEventListener('click', () => {
    drawer.showModal();
    menu.setAttribute('aria-expanded', 'true');
    close.focus();
  });
  close.addEventListener('click', closeDrawer);
  drawer.addEventListener('close', () => menu.setAttribute('aria-expanded', String(drawer.open)));
  let backdropPress = false;
  drawer.addEventListener('pointerdown', event => {
    backdropPress = event.isPrimary && event.button === 0 && event.target === drawer;
  });
  drawer.addEventListener('pointercancel', () => { backdropPress = false; });
  drawer.addEventListener('click', event => {
    if (backdropPress && event.target === drawer) closeDrawer();
    backdropPress = false;
  });
  panel.addEventListener('click', event => {
    if (event.target.closest('a') && !event.ctrlKey && !event.metaKey && !event.altKey && !event.shiftKey) closeDrawer();
  });
  toggle.addEventListener('click', () => {
    collapsed = !collapsed;
    writePreference(preferenceKey, collapsed);
    applyPreference();
  });
  window.addEventListener('storage', event => {
    if (event.key !== preferenceKey && event.key !== null) return;
    collapsed = readPreference(preferenceKey, false) === true;
    applyPreference();
  });
  mobile.addEventListener('change', placePanel);
  applyPreference();
  placePanel();

  return {
    closeDrawer,
    setActive(page) {
      for (const [name, link] of links) {
        if (name === page) link.setAttribute('aria-current', 'page');
        else link.removeAttribute('aria-current');
      }
    }
  };
}
