import { box, iconButton, node } from './ui.mjs';

let drawerId = 0;

export function openDrawer(title, content, trigger, {className = ''} = {}) {
  const previous = document.activeElement;
  const drawer = node('dialog', 'detail-drawer');
  if (className) drawer.classList.add(className);
  const heading = node('h2', '', title);
  heading.id = 'detail-title-' + ++drawerId;
  drawer.setAttribute('aria-labelledby', heading.id);
  const close = iconButton('Close', () => drawer.close(), 'x', 'drawer-close');
  const body = box('drawer-body', content);
  body.tabIndex = 0;
  body.setAttribute('role', 'region');
  body.setAttribute('aria-labelledby', heading.id);
  drawer.append(box('drawer-heading', heading, close), body);
  // Native dialogs retarget backdrop events to the dialog. Require both ends of
  // the gesture to be outside so an in-drawer drag cannot dismiss the panel.
  let backdropPress = false;
  const onBackdrop = event => {
    if (event.target !== drawer) return false;
    const rect = drawer.getBoundingClientRect();
    return event.clientX < rect.left || event.clientX >= rect.right ||
      event.clientY < rect.top || event.clientY >= rect.bottom;
  };
  drawer.addEventListener('pointerdown', event => {
    backdropPress = event.isPrimary && event.button === 0 && onBackdrop(event);
  });
  drawer.addEventListener('pointercancel', () => { backdropPress = false; });
  drawer.addEventListener('click', event => {
    if (backdropPress && onBackdrop(event)) drawer.close();
    backdropPress = false;
  });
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
