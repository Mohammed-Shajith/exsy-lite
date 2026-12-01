// Insights: six months as a curve (tap one to choose it), and for the month
// chosen how it compares with the month before, where it went by category,
// and its biggest payment.

import { header, spacePill } from './home.js';
import { icon, blobs } from './ui.js';
import { state, spaceTransactions, toggleTheme, openSpaces, openPage, render } from './main.js';
import { monthStats } from './stats.js';
import { lineChart, deltaChip } from './charts.js';
import { styleOf } from './categories.js';
import { openSheet } from './sheet.js';
import { byDay, handleTxClick, handleNoteInput, displayName } from './txlist.js';
import * as f from './format.js';

const months = (now) => Array.from({ length: 6 }, (_, i) => new Date(now.getFullYear(), now.getMonth() - 5 + i, 1));

export function renderInsights() {
  const now = new Date();
  const list = spaceTransactions();
  const ms = months(now);
  const stats = ms.map((m) => monthStats(list, m, now));
  const pick = Math.min(state.insightsPick, 5);
  const s = stats[pick];
  const prev = new Date(s.month.getFullYear(), s.month.getMonth() - 1, 1);
  const name = f.monthName(s.month);
  const current = pick === 5;

  const cats = s.byCategory
    .map((c) => {
      const st = styleOf(state.categories.get(c.categoryId));
      const pct = s.spent ? c.paise / s.spent : 0;
      return `<button class="cat-row" data-action="category" data-cat="${c.categoryId ?? ''}">
        <span class="cat-line"><span class="tx-ico tone-${st.tone}">${icon(st.icon)}</span>
          <span class="cat-main"><b>${st.label}</b><small>${Math.round(pct * 100)}% · ${c.count} payment${c.count === 1 ? '' : 's'}</small></span>
          <b class="cat-amt">${f.rupees(c.paise)}</b></span>
        <span class="cat-bar"><span class="tone-${st.tone}" style="width:${Math.max(2, pct * 100).toFixed(1)}%"></span></span></button>`;
    })
    .join('');

  const b = s.biggest;
  const bigCat = b ? styleOf(state.categories.get(b.categoryId)) : null;
  const bigAt = b ? new Date(b.occurredAt) : null;
  const K = (paise) => `₹${f.short(paise).toUpperCase()}`;
  const lastDay = (m) => new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate();
  const range = (m) => `1-${s.comparedToDate ? now.getDate() : lastDay(m)} ${f.monthShort(m).toUpperCase()}`;
  const diff = s.previous != null ? s.spent - s.previous : 0;

  return `${header()}
    <section class="greet page"><div class="greet-top"><h1>Insights</h1>${spacePill()}</div></section>

    <article class="card months">
      <div class="bars-head">
        <div><span class="eyebrow">Month by month</span><div class="big"><span class="cur">₹</span>${f.digits(s.spent)}</div>
          <div class="sub">spent in ${name}${current ? ' so far' : ''}</div></div>
        ${deltaChip(s.change, `vs ${f.monthShort(prev)}`)}
      </div>
      ${lineChart({
        name: 'months',
        labels: ms.map(f.monthShort),
        values: stats.map((x) => x.spent),
        pick,
        dottedLast: true,
        bubble: (i) => f.rupees(stats[i].spent),
        onPick: (i) => {
          state.insightsPick = i;
          render();
        },
      })}
      <button class="row-pill" data-action="open-month">${s.count} payment${s.count === 1 ? '' : 's'} in ${name}${icon('arrowUpRight')}</button>
      <div class="glass-panel three">
        <div><span class="k">Received</span><b>${f.rupees(s.received)}</b></div>
        <div><span class="k">A day</span><b>${f.rupees(s.perDay)}</b></div>
        <div><span class="k">Payments</span><b>${s.count}</b></div>
      </div>
    </article>

    ${s.previous != null ? `<article class="pass mesh-leaf">${blobs()}
      <div class="pass-row">
        <div class="pass-side"><span>${f.monthName(prev)}</span><b>${K(s.previous)}</b><small>${range(prev)}</small></div>
        ${s.change != null ? `<span class="pass-pill">${icon(s.change < 0 ? 'trendingDown' : 'trendingUp')}${Math.abs(Math.round(s.change * 100))}%</span>` : ''}
        <div class="pass-side right"><span>${name}</span><b>${K(s.spent)}</b><small>${range(s.month)}</small></div>
      </div>
      <div class="pass-foot"><span>You spent</span><b>${diff === 0 ? 'the same' : `${f.rupees(Math.abs(diff))} ${diff < 0 ? 'less' : 'more'}`}</b></div>
    </article>` : ''}

    <div class="section-head"><div><span class="eyebrow">${name}</span><h3>By category</h3></div></div>
    <div class="card cats">${cats || `<p class="muted-line">Nothing spent in ${name}.</p>`}</div>

    ${b ? `<div class="section-head"><div><span class="eyebrow">${name}</span><h3>Biggest payment</h3></div></div>
    <button class="bigpay mesh-leaf" data-action="biggest">${blobs()}
      <div class="bp-top"><div><b>${f.esc(displayName(b))}</b><span>${bigCat.label}${b.note ? ` · ${f.esc(b.note)}` : ''}</span></div>
        <span class="circle-btn">${icon(bigCat.icon)}</span></div>
      <div class="bp-strip"><div><span class="k">Paid on</span><b>${bigAt.getDate()} ${f.monthShort(bigAt)} · ${f.time(bigAt)}</b></div>
        <div><span class="k">Amount</span><b>${f.amount(b.amountPaise)}</b></div>
        <span class="circle-btn solid">${icon('arrowUpRight')}</span></div>
    </button>` : ''}

    <button class="btn-ghost wide" data-action="open-month-all">Open ${name} history</button>`;
}

function categorySheet(categoryId, month) {
  const st = styleOf(state.categories.get(categoryId || null));
  const start = month.getTime();
  const end = new Date(month.getFullYear(), month.getMonth() + 1, 1).getTime();
  const rows = spaceTransactions().filter(
    (t) => t.direction === 'debit' && (t.categoryId ?? '') === categoryId && t.occurredAt >= start && t.occurredAt < end,
  );
  const total = rows.reduce((a, t) => a + t.amountPaise, 0);
  state.openTx = null;
  openSheet(
    `<div class="sheet-head"><div><span class="eyebrow">${f.monthName(month)} · ${rows.length} payment${rows.length === 1 ? '' : 's'}</span>
      <h2>${st.label} · ${f.rupees(total)}</h2></div>
      <button class="icon-btn" data-close aria-label="Close">${icon('x')}</button></div>
     <div class="sheet-list">${byDay(rows)}</div>`,
    (el) => {
      el.addEventListener('click', (e) => {
        const a = e.target.closest('[data-action]');
        if (a) handleTxClick(a, el);
      });
      el.addEventListener('input', handleNoteInput);
    },
  );
}

export function bindInsights(view) {
  view.onclick = async (e) => {
    const el = e.target.closest('[data-action]');
    if (!el) return;
    const now = new Date();
    const month = months(now)[Math.min(state.insightsPick, 5)];
    switch (el.dataset.action) {
      case 'theme': return toggleTheme();
      case 'spaces': return openSpaces();
      case 'open-month': return openPage({ page: 'month', month: month.getTime() });
      case 'open-month-all': return openPage({ page: 'month', month: month.getTime(), all: true });
      case 'category': return categorySheet(el.dataset.cat, month);
      case 'history': return openPage({ page: 'history', fresh: true });
      case 'biggest': {
        const b = monthStats(spaceTransactions(), month, now).biggest;
        return openPage({ page: 'history', fresh: true, focus: b.clientId });
      }
    }
  };
}
