import { box, button, node } from './ui.mjs';

let drawerId = 0;

export function openDrawer(title, content, trigger) {
  const previous = document.activeElement;
  const drawer = node('dialog', 'detail-drawer');
  const heading = node('h2', '', title);
  heading.id = 'detail-title-' + ++drawerId;
  drawer.setAttribute('aria-labelledby', heading.id);
  const close = button('Close', () => drawer.close());
  drawer.append(box('drawer-heading', heading, close), box('drawer-body', content));
  drawer.addEventListener('close', () => {
    const focused = document.activeElement;
    const focusMoved = focused?.isConnected && focused !== previous && focused !== document.body &&
      focused !== document.documentElement && !drawer.contains(focused);
    drawer.remove();
    if (focusMoved) return;
    const key = trigger?.dataset.focusKey;
    const restored = trigger?.isConnected ? trigger : key && [...document.querySelectorAll('[data-focus-key]')]
      .find(el => el.dataset.focusKey === key);
    (restored || document.getElementById('hub-search') ||
      document.querySelector('.hub-workspace [data-focus-key^="hub-add-"]') ||
      document.querySelector('.hub-tabs [aria-current="page"]') || document.getElementById('catalog-search') ||
      document.getElementById('offer-search') || document.getElementById('main'))?.focus({preventScroll: true});
  }, { once: true });
  document.body.append(drawer);
  drawer.showModal();
  close.focus();
}
