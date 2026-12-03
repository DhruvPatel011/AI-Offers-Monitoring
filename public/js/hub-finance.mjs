import { providerMark } from './brand.mjs';
import { choiceField, compactEmpty, confirmDrawer, dateField, editDrawer, field, formatDay, monthLabel } from './hub-controls.mjs';
import { currencies, cycles, dayNumber, nextRenewal, subscriptionKinds, workspaceSpending } from './hub-state.mjs';
import { box, button, node } from './ui.mjs';

const moneyFormat = new Map(currencies.map(currency => [currency, new Intl.NumberFormat('en-IN', {style:'currency',currency})]));
export const money = (cents,currency) => currency + ' ' + moneyFormat.get(currency).format(cents / 100);
const labelKey = value => value.trim().replace(/\s+/g,' ').toLowerCase();

function personRow(title, description, leading, ...actions) {
  return box('hub-line', ...(leading ? [leading] : []), box('hub-line-copy', node('strong','',title),node('p','tools-meta',description)),
    ...(actions.length ? [box('actions',...actions)] : []));
}

function amountFrom(value) {
  if (typeof value !== 'string' || !/^[0-9]+([.,][0-9]{1,2})?$/.test(value)) return null;
  const number = Number(value.replace(',','.'));
  return Number.isFinite(number) && number >= 0 && number <= 1e9 ? number : null;
}

function identified(current, target, entry) {
  return target ? current.map(row => row.id === target.id ? entry : row) : [...current,entry];
}

function formError(entry, today, allowFuture, type) {
  if (!entry.name || !entry.provider || entry.amount === null) return 'Enter a name, provider and a valid amount.';
  if (dayNumber(entry.date) === null) return 'Enter a valid date in YYYY-MM-DD format.';
  if (!allowFuture && entry.date > today) return type + ' must be dated today or earlier.';
  return '';
}

export function planEditor(context, trigger, existing) {
  const {today, commit} = context;
  const isTrial = () => kind.input.value === 'Free trial';
  const name=field('Plan name','name',existing?.name);
  const provider=field('Provider','provider',existing?.provider,{required:false});
  const amount=field('Cost per billing period','amount',existing?.amount ?? '',{decimal:true});
  const currency=choiceField('Currency','currency',currencies,existing?.currency || 'INR');
  const cycle=choiceField('Billing cycle','cycle',cycles,existing?.cycle || 'Monthly');
  const date=dateField('Renewal or trial end date','date',existing?.date || '',today);
  const kind=choiceField('Type','kind',subscriptionKinds,existing?.kind || 'Plan',undefined,update);
  function update() {
    amount.element.hidden=isTrial();
    amount.input.disabled=isTrial();
    cycle.element.hidden=isTrial();
  }
  update();
  editDrawer(existing?'Edit subscription':'Add subscription', existing?'Save subscription':'Add subscription', trigger,
    [name,provider,kind,amount,currency,cycle,date],
    values => {
      const entry = {id:existing?.id || crypto.randomUUID(), name:values.name.trim(),
        provider:values.provider.trim() || values.name.trim(), kind:values.kind, currency:values.currency,
        cycle:isTrial()?'One-time':values.cycle, amount:isTrial()?0:amountFrom(values.amount), date:values.date,
        archived:existing?.archived || false};
      const error=formError(entry,today,true,'Renewal');
      if (error) return error;
      return commit(state => {
        if (existing && !state.subscriptions.some(row=>row.id===existing.id)) return 'This subscription is no longer available.';
        const clash=state.subscriptions.some(row=>row.id!==entry.id && !row.archived && !entry.archived &&
          labelKey(row.name)===labelKey(entry.name) && labelKey(row.provider)===labelKey(entry.provider) && row.kind===entry.kind &&
          row.currency===entry.currency && row.cycle===entry.cycle && row.date===entry.date);
        if (clash) return 'This subscription is already recorded.';
        return {...state,subscriptions:identified(state.subscriptions,existing,entry)};
      },existing?'Subscription updated.':'Subscription added.');
    });
}

export function paymentEditor(context, trigger, source = {}, existing) {
  const {today, commit} = context;
  const name=field('Payment name','name',source.name);
  const provider=field('Provider','provider',source.provider,{required:false});
  const amount=field('Amount paid','amount',source.kind==='Free trial'?'':source.amount,{decimal:true});
  const currency=choiceField('Currency','currency',currencies,source.currency || 'INR');
  const date=dateField('Payment date','date',existing?.date || today,today);
  editDrawer(existing?'Edit payment':'Record payment',existing?'Save payment':'Record payment',trigger,[name,provider,amount,currency,date],values=>{
    const entry={id:existing?.id || crypto.randomUUID(),name:values.name.trim(),provider:values.provider.trim() || values.name.trim(),
      amount:amountFrom(values.amount),currency:values.currency,date:values.date};
    const error=formError(entry,today,false,'Payment date');
    if (error) return error;
    return commit(state=>{
      if(existing && !state.payments.some(row=>row.id===existing.id)) return 'This payment is no longer available.';
      if(state.payments.some(row=>row.id!==entry.id && row.date===entry.date && row.currency===entry.currency &&
        row.amount===entry.amount && labelKey(row.provider)===labelKey(entry.provider) && labelKey(row.name)===labelKey(entry.name)))
        return 'An identical payment is already recorded.';
      return {...state,payments:identified(state.payments,existing,entry)};
    },existing?'Payment updated.':'Payment recorded.');
  });
}

function budgetEditor(context, trigger, existing) {
  const {commit,state} = context;
  const available=currencies.filter(unit=>!state.budgets.some(row=>row.currency===unit));
  const values=existing?[existing.currency]:available;
  const currency=choiceField('Currency','currency',values,values[0]);
  const amount=field('Monthly spending limit','amount',existing?.amount,{decimal:true});
  editDrawer(existing?'Edit budget':'Add budget','Save budget',trigger,[currency,amount],values=>{
    const total=amountFrom(values.amount);
    if(total===null) return 'Enter a valid monthly spending limit.';
    return commit(current=>{
      if (!existing && current.budgets.some(row=>row.currency===values.currency)) return 'There is already a budget for this currency.';
      if (existing && !current.budgets.some(row=>row.currency===values.currency)) return 'This budget is no longer available.';
      return {...current,budgets:[...current.budgets.filter(row=>row.currency!==values.currency),{currency:values.currency,amount:total}]};
    },'Budget saved.');
  });
}

export function spendRows(state, month, overview=false) {
  const {totals}=workspaceSpending(state,month);
  const visible=overview?totals.filter(row=>row.recorded!==null||row.budget!==null):totals;
  if (!visible.length) return compactEmpty('No spending recorded','Record a payment to see spending for ' + monthLabel(month+'-01') + '.');
  return box('hub-lines',...visible.map(row=>{
    const recorded=row.recorded!==null ? money(row.recorded,row.currency) : 'No payments recorded';
    const limit=row.budget!==null ? money(row.budget,row.currency) : null;
    const estimates=row.yearly!==null ? money(Math.round(row.yearly/12),row.currency) + ' monthly · ' +
      money(row.yearly,row.currency) + ' yearly' : 'No recurring estimate';
    const info=box('hub-spend-row',box('',node('strong','',recorded),node('p','tools-meta',row.currency + ' · Recorded payments')),
      ...(overview ? [] : [box('',node('span','',estimates),node('p','tools-meta','Recurring estimates'))]));
    if(limit) {
      const balance = row.budget-(row.recorded ?? 0);
      const budgetLine=box('',node('span',balance < 0?'hub-over-budget':'',limit),node('p','tools-meta',
        row.recorded===null?'Monthly budget': balance<0 ? 'Over budget by ' + money(-balance,row.currency) :
          money(balance,row.currency) + ' of budget left'));
      info.append(budgetLine);
    }
    return info;
  }));
}

export function financeView(context) {
  const {today,state,commit,display} = context;
  const month=today.slice(0,7);
  const add=button('Add subscription',()=>planEditor(context,add),'plus',true);
  const payment=button('Record payment',()=>paymentEditor(context,payment),'pencil');
  const budget=button('Add budget',()=>budgetEditor(context,budget),'plus');
  add.dataset.focusKey='hub-add-plan';
  payment.dataset.focusKey='hub-add-payment';
  budget.dataset.focusKey='hub-add-budget';
  budget.disabled=state.budgets.length===currencies.length;
  const panels=box('hub-finance',
    box('hub-section-head',node('h2','','Subscriptions'),box('actions',add,payment)),
    display('Spending · '+monthLabel(today),spendRows(state,month),node('p','tools-meta','Payments are recorded manually. Recurring estimates use active plans.')));
  const active=state.subscriptions.filter(item=>!item.archived);
  const archived=state.subscriptions.filter(item=>item.archived);
  function planRow(item) {
    const edit=button('Edit',()=>planEditor(context,edit,item),'pencil');
    edit.setAttribute('aria-label','Edit '+item.name);
    edit.dataset.focusKey='hub-plan:'+item.id;
    const stateAction=button(item.archived?'Restore':'Archive',()=>{
      if(item.archived) {
        commit(current=>({...current,subscriptions:current.subscriptions.map(row=>row.id===item.id?{...row,archived:false}:row)}),'Subscription restored.');
      } else {
        confirmDrawer('Archive '+item.name+'?','It will leave forecasts and upcoming renewals. Your recorded payments stay in the workspace.',
          'Archive subscription',stateAction,()=>commit(current=>({...current,subscriptions:current.subscriptions.map(row=>
            row.id===item.id?{...row,archived:true}:row)}),'Subscription archived.'));
      }
    });
    stateAction.setAttribute('aria-label',(item.archived?'Restore ':'Archive ')+item.name);
    const remove=button('Delete',()=>confirmDrawer('Delete '+item.name+'?','Delete this archived subscription from this browser.',
      'Delete subscription',remove,()=>commit(current=>({...current,subscriptions:current.subscriptions.filter(row=>row.id!==item.id)}),'Subscription deleted.')));
    remove.setAttribute('aria-label','Delete '+item.name);
    const record=button('Record payment',()=>paymentEditor(context,record,item));
    const next=nextRenewal(item,today);
    const cost=item.kind==='Free trial'?'Free trial':money(Math.round(item.amount * 100),item.currency)+' · '+item.cycle;
    const date=item.kind==='Free trial'?(item.date < today?'Trial ended ':'Trial ends ')+formatDay(item.date):
      (next?'Next '+formatDay(next):item.archived?'Archived':'No upcoming payment');
    return personRow(item.name,item.provider+' · '+cost+' · '+date,providerMark(item.provider,'tag'),edit,stateAction,
      ...(item.archived?[remove]:item.kind==='Plan'?[record]:[]));
  }
  const planned = display('Active plans and trials',active.length?box('hub-lines',...active.map(planRow)):
    compactEmpty('No active plans','Add a paid plan or a free trial to track its next date.'));
  if(archived.length) {
    const archive=node('details','hub-archive');
    archive.append(node('summary','',archived.length+' archived'),box('hub-lines',...archived.map(planRow)));
    planned.append(archive);
  }
  panels.append(planned);
  const estimates=workspaceSpending(state,month);
  const providers=estimates.providers.length ? box('hub-lines',...estimates.providers.map(row =>
    personRow(row.name,money(row.cents,row.currency),providerMark(row.name,'tag')))) :
    compactEmpty('No provider spending','Provider totals will use this month’s recorded payments.');
  const budgets=state.budgets.map(item=>{
    const edit=button('Edit',()=>budgetEditor(context,edit,item));
    edit.setAttribute('aria-label','Edit '+item.currency+' budget');
    const del=button('Remove',()=>confirmDrawer('Remove '+item.currency+' budget?','Recorded payments and subscriptions remain in My Hub.',
      'Remove budget',del,()=>commit(current=>({...current,budgets:current.budgets.filter(row=>row.currency!==item.currency)}),'Budget removed.')));
    del.setAttribute('aria-label','Remove '+item.currency+' budget');
    return personRow(item.currency,money(Math.round(item.amount * 100),item.currency)+' monthly',undefined,edit,del);
  });
  panels.append(box('hub-split',display('By provider',providers),display('Monthly budgets',
    budgets.length?box('hub-lines',...budgets):compactEmpty('No budgets set','Set a separate spending limit for each currency.'),budget)));
  const rows=state.payments.slice().sort((a,b)=>b.date.localeCompare(a.date)).map(item=>{
    const edit=button('Edit',()=>paymentEditor(context,edit,item,item));
    edit.setAttribute('aria-label','Edit payment '+item.name);
    const del=button('Delete',()=>confirmDrawer('Delete this recorded payment?',item.name+' · '+formatDay(item.date),
      'Delete payment',del,()=>commit(current=>({...current,payments:current.payments.filter(row=>row.id!==item.id)}),'Payment deleted.')));
    del.setAttribute('aria-label','Delete payment '+item.name);
    return personRow(item.name,item.provider+' · '+money(Math.round(item.amount*100),item.currency)+' · '+formatDay(item.date),
      providerMark(item.provider,'tag'),edit,del);
  });
  panels.append(display('Recorded payments',rows.length?box('hub-lines',...rows):compactEmpty('No payments yet','Record a charge when you want it included in spending.')));
  return panels;
}
