// One month's payments - spending by default, or everything with money
// received - optionally one day (from the calendar) or one account.

import { icon, pageHead } from './ui.js';
import { state, spaceTransactions, goBack, openPage } from './main.js';
import { byDay, handleTxClick, handleNoteInput } from './txlist.js';
import * as f from './format.js';

export function renderMonth(_, route) {
  const month = new Date(route.month);
  const start = month.getTime();
  const end = new Date(month.getFullYear(), month.getMonth() + 1, 1).getTime();
  let rows = spaceTransactions().filter((t) => t.occurredAt >= start && t.occurredAt < end);
  const account = route.account ? state.bankAccounts.find((a) => a.id === route.account) : null;
  if (account) rows = rows.filter((t) => t.bankAccountId === account.id);
  if (route.day) rows = rows.filter((t) => new Date(t.occurredAt).getDate() === route.day);
  const out = rows.filter((t) => t.direction === 'debit');
  const inn = rows.filter((t) => t.direction === 'credit');
  const sum = (l) => l.reduce((a, t) => a + t.amountPaise, 0);
  const shown = route.all ? rows : out;
  const title = route.day ? `${route.day} ${f.monthName(month)}` : `${f.monthName(month)} ${month.getFullYear()}`;
  const sub = [account ? `${account.bank} ••${account.digits}` : '', route.day ? f.weekday(new Date(month.getFullYear(), month.getMonth(), route.day)) : ''].filter(Boolean).join(' · ');
  return `${pageHead(f.esc(title), f.esc(sub))}
    <div class="glass-panel three">
      <div><span class="k">Out</span><b>${f.rupees(sum(out))}</b></div>
      <div><span class="k">In</span><b>${f.rupees(sum(inn))}</b></div>
      <div><span class="k">Payments</span><b>${rows.length}</b></div>
    </div>
    <div class="seg wide month-seg">
      <button class="${route.all ? '' : 'on'}" data-show="out">${icon('arrowUpRight')}Spending</button>
      <button class="${route.all ? 'on' : ''}" data-show="all">${icon('arrowLeftRight')}Everything</button>
    </div>
    <div class="month-list">${shown.length ? byDay(shown) : `<div class="empty">${icon('notepadText')}<p>Nothing ${route.all ? 'here' : 'spent'}${route.day ? ' that day' : ''}</p></div>`}</div>
    ${route.day ? `<button class="btn-ghost wide" data-action="whole-month">See all of ${f.monthName(month)}</button>` : ''}`;
}

export function bindMonth(view, route) {
  view.onclick = async (e) => {
    const el = e.target.closest('[data-action], [data-show]');
    if (!el) return;
    if (el.dataset.show) return openPage({ ...route, all: el.dataset.show === 'all' }, { replace: true });
    if (el.dataset.action === 'back') return goBack();
    if (el.dataset.action === 'whole-month') return openPage({ ...route, day: null }, { replace: true });
    await handleTxClick(el, view);
  };
  view.oninput = handleNoteInput;
}
