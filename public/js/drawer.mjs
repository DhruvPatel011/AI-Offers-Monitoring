import { box, button, node } from './ui.mjs';

export function openDrawer(title, content, trigger) {
  const drawer = node('dialog', 'detail-drawer');
  drawer.setAttribute('aria-labelledby', 'detail-title');
  const heading = node('h2', '', title);
  heading.id = 'detail-title';
  const close = button('Close', () => drawer.close());
  drawer.append(box('drawer-heading', heading, close), box('drawer-body', content));
  drawer.addEventListener('close', () => {
    drawer.remove();
    const restored = trigger.isConnected ? trigger : [...document.querySelectorAll('[data-focus-key]')]
      .find(el => el.dataset.focusKey === trigger.dataset.focusKey);
    (restored || document.getElementById('hub-search') || document.getElementById('catalog-search') ||
      document.getElementById('offer-search') || document.getElementById('main'))?.focus({preventScroll: true});
  }, { once: true });
  document.body.append(drawer);
  drawer.showModal();
  close.focus();
}
