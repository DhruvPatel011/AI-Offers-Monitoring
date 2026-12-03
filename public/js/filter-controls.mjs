import { box, icon, node } from './ui.mjs';

let nextPopup = 0;

export function popup(label, glyph, content) {
  const trigger = node('button', 'btn');
  trigger.type = 'button';
  trigger.append(icon(glyph), document.createTextNode(label));
  const labelNode = trigger.lastChild;
  const panel = box('filter-popover', content);
  panel.id = 'filter-popover-' + ++nextPopup;
  panel.setAttribute('popover', 'auto');
  trigger.popoverTargetElement = panel;
  trigger.setAttribute('aria-controls', panel.id);
  trigger.setAttribute('aria-expanded', 'false');
  panel.addEventListener('beforetoggle', event => trigger.setAttribute('aria-expanded', String(event.newState === 'open')));
  panel.addEventListener('toggle', () => {
    if (panel.matches(':popover-open')) (panel.querySelector('input:checked') || panel.querySelector('button, input, a'))?.focus();
  });
  trigger.addEventListener('keydown', event => {
    if (event.key === 'ArrowDown' && !panel.matches(':popover-open')) {
      event.preventDefault();
      panel.showPopover({source: trigger});
    }
  });
  return {element: box('filter-popover-wrap', trigger, panel), trigger, panel, labelNode};
}

export function dropdown(label, values, getValue, setValue, display = value => value) {
  const list = node('fieldset', 'filter-choices');
  list.append(node('legend', 'sr-only', label));
  const control = popup(label, 'chevron-down', list);
  const options = values.map(value => {
    const input = node('input');
    input.type = 'radio';
    input.name = control.panel.id;
    input.value = value;
    const option = node('label', 'filter-choice');
    option.append(input, node('span', '', display(value)), icon('check'));
    list.append(option);
    input.addEventListener('change', () => setValue(value));
    input.addEventListener('click', () => {
      // Allow the radio's native click and change to finish before dismissing.
      queueMicrotask(() => {
        control.panel.hidePopover();
        control.trigger.focus();
      });
    });
    input.addEventListener('keydown', event => {
      if (event.key === 'Enter') {
        event.preventDefault();
        control.panel.hidePopover();
        control.trigger.focus();
      }
      const index = values.indexOf(value);
      const key = event.key;
      if (!['ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight', 'Home', 'End'].includes(key)) return;
      event.preventDefault();
      const offset = key === 'ArrowUp' || key === 'ArrowLeft' ? -1 : 1;
      const next = key === 'Home' ? 0 : key === 'End' ? values.length - 1 : (index + offset + values.length) % values.length;
      setValue(values[next]);
      options[next].focus();
    });
    return input;
  });
  return {
    element: control.element,
    sync() {
      const value = getValue();
      options.forEach(input => { input.checked = input.value === value; });
      const text = display(value);
      control.labelNode.textContent = text;
      control.trigger.setAttribute('aria-label', label + ': ' + text);
    }
  };
}
