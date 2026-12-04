import { formatDate } from './data.mjs';
import { openDrawer } from './drawer.mjs';
import { dropdown, popup } from './filter-controls.mjs';
import { dayNumber, hubBackupLimit } from './hub-state.mjs';
import { box, button, icon, node } from './ui.mjs';

const utc = {timeZone:'UTC'};
const monthFormat = new Intl.DateTimeFormat('en-IN', {...utc, month:'long', year:'numeric'});
const dayMs = 86400000;
let fieldId = 0;

export const formatDay = formatDate;
export const monthLabel = date => monthFormat.format(new Date(date));
export const dayISO = value => new Date(value * dayMs).toISOString().slice(0,10);
export const firstOf = date => date.slice(0,7) + '-01';
export function shiftMonth(date, count) {
  const [year,month] = date.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1 + count, 1)).toISOString().slice(0,10);
}
const lastOf = date => dayISO(Date.parse(shiftMonth(date,1)) / dayMs - 1);

export function internal(label, href, cls = 'btn', glyph) {
  const a = node('a', cls, label);
  a.href = href;
  if (glyph) a.append(icon(glyph));
  return a;
}

export function compactEmpty(title, message, ...actions) {
  return box('hub-empty', icon('inbox'), box('', node('strong','',title), node('p','tools-meta',message)), ...actions);
}

export function field(label, name, value = '', options = {}) {
  const input = node(options.multiline ? 'textarea' : 'input');
  if (!options.multiline) input.type = 'text';
  input.name = name;
  input.id = 'hub-field-' + ++fieldId;
  input.value = value ?? '';
  input.required = options.required !== false;
  input.maxLength = options.maxLength || 120;
  if (options.hint) input.placeholder = options.hint;
  if (options.decimal) {
    input.inputMode = 'decimal';
    input.pattern = '[0-9]+([.,][0-9]{1,2})?';
    input.maxLength = 14;
  }
  if (options.multiline) input.rows = 4;
  const caption = node('label','',label);
  caption.htmlFor = input.id;
  return {input, element:box('hub-field', caption, input)};
}

export function choiceField(label, name, values, initial, display, change = () => {}) {
  const value = node('input');
  value.type = 'hidden';
  value.name = name;
  value.value = initial;
  const control = dropdown(label, values, () => value.value, selected => {
    value.value = selected;
    control.sync();
    change(selected);
  }, display);
  control.sync();
  return {input:value, element:box('hub-field', node('span','',label), control.element, value)};
}

export function monthView({today, value, events = () => [], onPick}) {
  let selected = value;
  let month = firstOf(value);
  const grid = box('hub-month-grid');
  grid.setAttribute('aria-description','Use arrow keys to move by day or week, and Page Up or Page Down to change months.');
  const heading = node('strong', 'hub-month-label');
  heading.setAttribute('aria-live','polite');
  const previous = button('',()=>move(-1),'arrow-left');
  const next = button('',()=>move(1),'arrow-right');
  previous.setAttribute('aria-label','Previous month');
  next.setAttribute('aria-label','Next month');
  const current = button('Today',()=>set(today,true));
  const view = box('hub-month', box('hub-month-nav', previous, heading, next, current), grid);
  const selectable = date => dayNumber(date) !== null;

  function set(date, focus = false) {
    if (!selectable(date)) return;
    selected = date;
    month = firstOf(date);
    draw();
    if (focus) grid.querySelector('[data-day="' + date + '"]')?.focus({preventScroll:true});
  }

  function move(change) {
    const destination = shiftMonth(month,change);
    if (!selectable(destination)) return;
    set(destination);
    onPick(destination, false);
  }

  function draw() {
    heading.textContent = monthLabel(month);
    grid.setAttribute('role','group');
    grid.setAttribute('aria-label', heading.textContent);
    previous.disabled = !selectable(shiftMonth(month,-1));
    next.disabled = !selectable(shiftMonth(month,1));
    const start = dayNumber(month);
    const offset = (new Date(month).getUTCDay() + 6) % 7;
    const end = dayNumber(lastOf(month));
    const dates = new Map();
    for (const event of events(month)) dates.set(event.date,(dates.get(event.date) || 0) + 1);
    const cells = ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(label => node('span','hub-weekday',label));
    for (let i=0;i<offset;i++) cells.push(node('span','hub-day-blank'));
    for (let day=start;day<=end;day++) {
      const date = dayISO(day);
      const label = dates.get(date);
      const pick = button(String(day-start+1), () => {set(date,true);onPick(date, true);});
      pick.dataset.day=date;
      pick.className='hub-day';
      pick.tabIndex = date===selected ? 0 : -1;
      pick.setAttribute('aria-label',formatDay(date) + (label ? ', ' + label + (label === 1 ? ' event' : ' events') : ''));
      pick.setAttribute('aria-pressed',String(date===selected));
      if(date===today) pick.setAttribute('aria-current','date');
      if(label) pick.append(node('span','hub-day-mark'));
      pick.addEventListener('keydown', event => {
        const keys={ArrowLeft:-1,ArrowRight:1,ArrowUp:-7,ArrowDown:7};
        let target;
        if (Object.hasOwn(keys,event.key)) target=dayISO(day+keys[event.key]);
        if (event.key==='Home') target=month;
        if (event.key==='End') target=lastOf(month);
        if (event.key==='PageUp' || event.key==='PageDown') {
          const targetMonth=shiftMonth(month,(event.key==='PageUp'?-1:1)*(event.shiftKey?12:1));
          if (selectable(targetMonth)) target=dayISO(Math.min(dayNumber(targetMonth)+day-start,dayNumber(lastOf(targetMonth))));
        }
        if (!target || !selectable(target)) return;
        event.preventDefault();set(target,true);onPick(target,false);
      });
      cells.push(pick);
    }
    grid.replaceChildren(...cells);
  }
  current.addEventListener('click',()=>onPick(today,false));
  draw();
  return {element:view,set};
}

function inputDate(value) {
  const [day, month, year] = value.split('/');
  return year === undefined ? value : year + '-' + month + '-' + day;
}

export function dateField(label, name, value, today) {
  const {element,input} = field(label,name,value ? formatDay(value) : '',{hint:'DD/MM/YYYY', maxLength:10});
  input.pattern = '(?:[0-9]{2}/[0-9]{2}/[0-9]{4}|[0-9]{4}-[0-9]{2}-[0-9]{2})';
  input.autocomplete = 'off';
  const calendar = monthView({today, value:dayNumber(value) !== null ? value : today, onPick(date, commit) {
    if (!commit) return;
    input.value=formatDay(date);
    input.dispatchEvent(new Event('change'));
    picker.panel.hidePopover();
    picker.trigger.focus();
  }});
  const picker = popup('Choose date', 'calendar', calendar.element);
  picker.trigger.setAttribute('aria-label','Choose ' + label.toLowerCase());
  picker.panel.classList.add('hub-date-popover');
  picker.panel.addEventListener('beforetoggle', event => {
    const date = inputDate(input.value);
    if (event.newState==='open') calendar.set(dayNumber(date) !== null ? date : today);
  });
  picker.panel.addEventListener('toggle',()=>{
    if (picker.panel.matches(':popover-open')) calendar.element.querySelector('[data-day][aria-pressed="true"]')?.focus({preventScroll:true});
  });
  element.append(box('hub-date-field', input, picker.element));
  return {input, element, dateValue: () => inputDate(input.value)};
}

export function editDrawer(title, label, trigger, fields, save) {
  const form = node('form','hub-editor');
  const feedback = node('p','hub-form-error');
  feedback.setAttribute('role','alert');
  const submit = node('button','btn primary',label);
  submit.type='submit';
  const cancel = button('Cancel',()=>form.closest('dialog').close());
  form.append(box('hub-fields',...fields.map(field=>field.element||field)), feedback, box('actions',submit,cancel));
  form.addEventListener('submit', event => {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(form));
    for (const field of fields) {
      if (field.dateValue) values[field.input.name] = field.dateValue();
    }
    const error = save(values);
    if (error) feedback.textContent=error;
    else form.closest('dialog').close();
  });
  openDrawer(title,form,trigger);
}

export function confirmDrawer(title, message, label, trigger, confirm) {
  const body = box('hub-confirm', node('p','',message));
  const feedback = node('p','hub-form-error');
  feedback.setAttribute('role','alert');
  const action = button(label,()=> {
    const error = confirm();
    if (error) feedback.textContent=error;
    else body.closest('dialog').close();
  },'alert',true);
  body.append(feedback,box('actions',button('Cancel',()=>body.closest('dialog').close()),action));
  openDrawer(title,body,trigger);
}

export function fileChooser(label, accept, read, error) {
  const input = node('input');
  input.type='file';
  input.accept=accept;
  input.hidden=true;
  const trigger=button(label,()=>input.click(),'upload');
  input.addEventListener('change',async ()=> {
    const file=input.files[0];
    input.value='';
    if (!file) return;
    if (file.size>hubBackupLimit) {error('File exceeds the 256 KiB limit.');return;}
    try {
      const text=await file.text();
      if (trigger.isConnected) read(text,trigger);
    } catch {
      if (trigger.isConnected) error('The file could not be read or validated.');
    }
  });
  return box('hub-file',trigger,input);
}
