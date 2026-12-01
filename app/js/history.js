// History: every payment in the space, newest first, under a heading per
// month with what went out that month. Search and filters; a month's
// heading opens that month's own page.

import { icon, pageHead } from './ui.js';
import { state, spaceTransactions, goBack, openPage, currentSpace } from './main.js';
import { txRow, handleTxClick, handleNoteInput, displayName } from './txlist.js';
import { styleFor } from './categories.js';
import * as f from './format.js';
import { paidWith } from './apps.js';

const STEP = 120; // rows drawn at a time, so a long history stays quick
let query = '';
let filter = 'all';
let limit = STEP;

const FILTERS = [
  ['all', 'All'],
  ['out', 'Money out'],
  ['in', 'Money in'],
  ['manual', 'Added by hand'],
  ['cash', 'Cash'],
  ['upi', 'UPI apps'],
  ['notes', 'With a note'],
];

function matches(t, q) {
  if (filter === 'out' && t.direction !== 'debit') return false;
  if (filter === 'in' && t.direction !== 'credit') return false;
  if (filter === 'manual' && t.source !== 'manual') return false;
  if (filter === 'notes' && !t.note) return false;
  if (filter === 'cash' && t.appPackage !== 'cash') return false;
  if (filter === 'upi' && (!t.appPackage || t.appPackage === 'cash')) return false;
  if (!q) return true;
  const amount = String(t.amountPaise / 100);
  const hay = `${displayName(t)} ${t.note ?? ''} ${styleFor(t, state.categories).label} ${amount} ${paidWith(t.appPackage)?.name ?? ''}`.toLowerCase();
  return q.split(/\s+/).every((w) => hay.includes(w) || amount.startsWith(w.replace(/[₹,]/g, '')));
}

function list() {
  const q = query.trim().toLowerCase();
  const rows = spaceTransactions().filter((t) => matches(t, q));
  if (!rows.length) {
    return `<div class="empty">${icon('search')}<p>${q || filter !== 'all' ? 'Nothing matches' : 'No payments yet'}</p>
      <small>${q || filter !== 'all' ? 'Try other words, or All.' : 'Tap + to add one.'}</small></div>`;
  }
  const totals = new Map();
  for (const t of rows) {
    const d = new Date(t.occurredAt);
    const key = `${d.getFullYear()}-${d.getMonth()}`;
    const m = totals.get(key) ?? { out: 0, count: 0 };
    if (t.direction === 'debit') m.out += t.amountPaise;
    m.count++;
    totals.set(key, m);
  }
  const now = new Date();
  let html = '';
  let last = '';
  for (const t of rows.slice(0, limit)) {
    const d = new Date(t.occurredAt);
    const key = `${d.getFullYear()}-${d.getMonth()}`;
    if (key !== last) {
      const m = totals.get(key);
      html += `<button class="month-head" data-action="open-month" data-month="${new Date(d.getFullYear(), d.getMonth(), 1).getTime()}">
        <span>${f.monthName(d)} ${d.getFullYear()} · ${m.count}</span><span>${m.out ? f.rupees(m.out) + ' out' : ''}${icon('chevronRight')}</span></button>`;
      last = key;
    }
    html += txRow(t, { when: 'date', now });
  }
  if (rows.length > limit) {
    html += `<button class="btn-ghost wide" data-action="more">Show more (${rows.length - limit} left)</button>`;
  }
  return html;
}

export function renderHistory(_, route) {
  if (route.fresh) {
    query = '';
    filter = 'all';
    limit = STEP;
    route.fresh = false;
  }
  if (route.focus) {
    // Make sure the payment asked for is drawn.
    const i = spaceTransactions().findIndex((t) => t.clientId === route.focus);
    if (i >= limit) limit = i + 20;
  }
  const space = currentSpace();
  return `${pageHead('History', space && state.spaces.length > 1 ? space.name : '')}
    <label class="search">${icon('search')}<input type="search" placeholder="Search payee, note, category or amount" value="${f.esc(query)}" data-search enterkeyhint="search"></label>
    <div class="filters">${FILTERS.map(([id, label]) => `<button class="pick${filter === id ? ' on' : ''}" data-filter="${id}">${label}</button>`).join('')}</div>
    <div class="history-list">${list()}</div>`;
}

export function bindHistory(view) {
  const refresh = () => (view.querySelector('.history-list').innerHTML = list());
  view.onclick = async (e) => {
    const el = e.target.closest('[data-action], [data-filter]');
    if (!el) return;
    if (el.dataset.filter) {
      filter = el.dataset.filter;
      limit = STEP;
      view.querySelectorAll('[data-filter]').forEach((b) => b.classList.toggle('on', b.dataset.filter === filter));
      return refresh();
    }
    const action = el.dataset.action;
    if (action === 'back') return goBack();
    if (action === 'more') {
      limit += STEP;
      return refresh();
    }
    if (action === 'open-month') return openPage({ page: 'month', month: Number(el.dataset.month), all: true });
    await handleTxClick(el, view);
  };
  let typing;
  view.oninput = (e) => {
    if (e.target.matches('[data-search]')) {
      clearTimeout(typing);
      typing = setTimeout(() => {
        query = e.target.value;
        limit = STEP;
        refresh();
      }, 120);
      return;
    }
    handleNoteInput(e);
  };
}
