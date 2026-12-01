// Home: the greeting, this month's hero card, the week's insight cards and
// the last seven days. Tapping a payment drops its details down in place.

import { homeNumbers } from './numbers.js';
import { glance, pace, monthStats, ring } from './stats.js';
import { lineChart, gauge, ringChart, deltaChip } from './charts.js';
import { styleOf, verbFor } from './categories.js';
import { icon, wordmark, blobs } from './ui.js';
import { state, currentSpace, spaceTransactions, toggleTheme, openSpaces, render, goTo, openPage } from './main.js';
import { byDay, handleTxClick, handleNoteInput, sourceLabel } from './txlist.js';
import { openCalendar } from './calendar.js';
import * as sync from './sync.js';
import { attentionCard, openFix } from './attention.js';
import * as f from './format.js';

export function header(actions = '') {
  return `<header class="apphead">${wordmark}
    <div class="head-actions">${actions}
      <button class="icon-btn" data-action="theme" aria-label="Switch light or dark">${icon('sun', 'ico-sun')}${icon('moon', 'ico-moon')}</button>
    </div></header>`;
}

export function spacePill() {
  const space = currentSpace();
  if (!space) return '';
  return `<button class="space-pill" data-action="spaces"><span class="sw"></span>${f.esc(space.name)}${icon('chevronDown')}</button>`;
}

function greeting(now) {
  const part = now.getHours() < 12 ? 'morning' : now.getHours() < 17 ? 'afternoon' : 'evening';
  // A name only once signed in - sample data greets nobody by name.
  const name = sync.signedInEmail() ? (state.settings.get('account_name') ?? '').trim().split(/\s+/)[0] : '';
  return name ? `Good ${part}, <span class="name">${f.esc(name)}</span>.` : `Good ${part}.`;
}

function accountsLine(space, count, transactions) {
  // The account used most leads.
  const uses = new Map();
  for (const t of transactions) if (t.bankAccountId) uses.set(t.bankAccountId, (uses.get(t.bankAccountId) ?? 0) + 1);
  const accounts = state.bankAccounts
    .filter((a) => a.spaceId === space?.id)
    .sort((a, b) => (uses.get(b.id) ?? 0) - (uses.get(a.id) ?? 0) || a.createdAt - b.createdAt);
  const payments = `${count} payment${count === 1 ? '' : 's'}`;
  if (accounts.length === 0) return `<div class="who"><span class="bank">${icon('wallet')}</span>${payments}</div>`;
  const first = accounts[0];
  const more = accounts.length > 1 ? ` +${accounts.length - 1}` : '';
  return `<div class="who"><span class="bank">${f.esc(first.bank.slice(0, 4))}</span>${f.esc(first.bank)} ••${f.esc(first.digits)}${more} · ${payments}</div>`;
}

function hero(n, space, transactions) {
  const ch = n.changeVsLastMonth;
  const delta = ch == null || Math.round(ch * 100) === 0 ? '' :
    `<span class="delta">${icon(ch < 0 ? 'trendingDown' : 'trendingUp')}${Math.abs(Math.round(ch * 100))}% vs ${f.monthShort(n.lastMonth)}</span>`;
  const monthName = f.monthName(n.month);
  return `<article class="hero">
    <div class="hero-media mesh-leaf hero-mesh">${blobs()}
      <div class="notch notch-top">${monthName}</div>
      <div class="hero-figure">
        <div class="lbl">Spent so far ${delta}</div>
        <div class="amount"><span class="cur">₹</span>${f.digits(n.spent)}</div>
      </div>
      <button class="side-tab" data-action="calendar" aria-label="Open the spending calendar">${icon('calendarDays')}</button>
      <div class="notch notch-bottom">Day ${n.dayOfMonth} of ${n.daysInMonth}</div>
    </div>
    <div class="hero-body">
      <div class="hero-title"><h2>${monthName} so far</h2>
        <button class="link-arrow" data-action="this-month" aria-label="This month's payments">${icon('arrowUpRight')}</button></div>
      ${accountsLine(space, n.count, transactions)}
      <div class="stat-panel">
        <div><span class="k">Daily average</span><b>${f.rupees(n.dailyAverage)}</b></div>
        <div><span class="k">Out · In</span><b class="split"><span class="dot out"></span>${f.short(n.spent)}<span class="rule"></span>${f.short(n.received)}<span class="dot in"></span></b></div>
      </div>
    </div>
  </article>`;
}

function insightCard(insight, now, i) {
  const tones = ['mesh-leaf', 'mesh-gold', 'mesh-teal'];
  let text, note, ico;
  if (insight.kind === 'category') {
    const label = styleOf(state.categories.get(insight.categoryId)).label;
    const down = insight.change < 0;
    note = `${f.rupees(insight.thisWeek)} vs ${f.rupees(insight.lastWeek)} last week`;
    ico = down ? 'trendingDown' : 'trendingUp';
    text = insight.change > 3
      ? `${label} jumped to ${f.rupees(insight.thisWeek)} this week.`
      : `${label} ${verbFor(label)} ${down ? 'down' : 'up'} ${Math.round(Math.abs(insight.change) * 100)}% this week.`;
  } else if (insight.kind === 'moneyIn') {
    const t = insight.transaction;
    const at = new Date(t.occurredAt);
    const ago = f.daysBetween(at, now);
    const when = ago === 0 ? 'today' : ago === 1 ? 'yesterday' : `on ${f.weekday(at)}`;
    text = `${f.esc(t.merchant || 'Someone')} sent you ${f.amount(t.amountPaise)} ${when}.`;
    note = `Money in · ${sourceShort(t)}`;
    ico = 'arrowDownLeft';
  } else {
    const today = f.daysBetween(insight.day, now) === 0;
    text = today ? 'Today is your biggest day this week.' : `${f.weekday(insight.day)} was your biggest day this week.`;
    note = `${f.rupees(insight.paise)} across ${insight.count} payment${insight.count === 1 ? '' : 's'}`;
    ico = 'calendarDays';
  }
  return `<article class="insight ${tones[i % tones.length]}">${blobs()}<p>${text}</p><small>${icon(ico)}${note}</small></article>`;
}

const sourceShort = (t) => sourceLabel(t);

function recent(transactions, now) {
  const weekAgo = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6).getTime();
  const rows = transactions.filter((t) => t.occurredAt >= weekAgo && t.occurredAt <= now.getTime() + 60000);
  if (rows.length === 0) {
    return `<div class="empty">${icon('notepadText')}<p>Nothing in the last 7 days.</p><small>Tap + to add a payment.</small></div>`;
  }
  return byDay(rows, now);
}

function atAGlance(transactions, now) {
  const series = glance(transactions, state.glance, now);
  const pick = Math.min(state.glancePick ?? series.selected, series.values.length - 1);
  const p = pace(transactions, now);
  const m = monthStats(transactions, now, now);
  const slices = ring(m.byCategory, m.spent);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const todayCount = transactions.filter((t) => t.occurredAt >= today).length;
  const big = (paise) => f.short(paise).toUpperCase();
  return `<div class="section-head"><div><h3>At a glance</h3></div>
      <div class="seg small" role="tablist">${['D', 'W', 'M']
        .map((x) => `<button class="${state.glance === x ? 'on' : ''}" data-action="glance" data-p="${x}">${x}</button>`).join('')}</div></div>
    <article class="card glance">
      <div class="bars-head"><div><div class="big"><span class="cur">₹</span>${f.digits(series.total)}</div><div class="sub">${series.unit}</div></div>
        ${deltaChip(series.change, series.compare)}</div>
      ${lineChart({
        name: 'glance',
        labels: series.labels,
        values: series.values,
        pick,
        dottedLast: state.glance === 'M',
        bubble: (i) => `${f.rupees(series.values[i])}${i === series.selected ? ` ${series.suffix}` : ''}`,
        onPick: (i) => (state.glancePick = i),
      })}
    </article>
    <button class="card pace-card" data-action="insights">
      <div class="pace-top"><div><div class="big"><span class="cur">₹</span>${f.digits(p.daily)}</div><div class="sub">a day, this month</div></div>
        <span class="pace-tag">Spending<br>pace</span></div>
      ${gauge(p)}
      <div class="pace-foot"><span>On pace for ₹${big(p.projected)}</span>${p.lastDaily != null ? `<span class="soft">${f.monthShort(p.lastMonth)} ${f.rupees(p.lastDaily)} a day</span>` : ''}</div>
    </button>
    <div class="duo">
      <button class="card half where" data-action="insights">
        <span class="lbl-sm">Where it went</span>
        ${ringChart(slices)}
      </button>
      <button class="card half count mesh-leaf" data-action="history">${blobs()}
        <div class="half-top"><span class="lbl-sm">Payments</span>${icon('notepadText')}</div>
        <div class="big">${m.count + transactions.filter((t) => t.direction === 'credit' && t.occurredAt >= m.month.getTime()).length}</div>
        <div class="sub">this month</div>
        <svg class="wave" viewBox="0 0 340 96" preserveAspectRatio="none" aria-hidden="true">
          <path d="M0 44 C 28 26, 62 66, 96 42 S 150 22, 170 36 S 232 66, 266 42 S 320 22, 340 36 V96 H0 Z" fill="rgba(255,255,255,.12)"/>
          <path d="M0 62 C 34 46, 70 80, 109 61 S 152 46, 170 54 S 240 80, 279 61 S 322 46, 340 54 V96 H0 Z" fill="rgba(255,255,255,.18)"/>
        </svg>
        <div class="count-foot">${todayCount} today</div>
      </button>
    </div>`;
}

/** A small chip by the theme button when the backup needs a look. */
function backupChip() {
  if (!sync.signedInEmail()) return '';
  const s = sync.status;
  if (s.busy) return `<span class="chip-status busy"><span class="live-dot"></span>Backing up</span>`;
  if (s.offline && sync.isDirty()) return `<span class="chip-status">${icon('cloudUpload')}Offline</span>`;
  if (s.problem) return `<button class="chip-status bad" data-action="backup-info">${icon('cloudUpload')}Backup problem</button>`;
  if (sync.isDirty() && s.needsSignIn) return `<button class="chip-status" data-action="backup-now">${icon('cloudUpload')}Back up</button>`;
  return '';
}

function sampleBanner() {
  if (!sync.isSample()) return '';
  return `<article class="banner">
    <div><b>These are sample payments</b><span>Sign in with Google to bring your exsy records here.</span></div>
    <button class="btn-white" data-action="signin">Sign in</button>
  </article>`;
}

export function renderHome() {
  const now = new Date();
  const space = currentSpace();
  const transactions = spaceTransactions();
  const n = homeNumbers(transactions, now);
  const insights = n.insights.map((x, i) => insightCard(x, now, i)).join('');
  return `${header(backupChip())}
    <section class="greet">
      <div class="greet-top"><span class="eyebrow">${f.longDate(now)}</span>${spacePill()}</div>
      <h1>${greeting(now)}</h1>
    </section>
    ${sampleBanner()}
    ${attentionCard()}
    ${hero(n, space, transactions)}
    ${insights ? `<div class="insights">${insights}</div>` : ''}
    ${atAGlance(transactions, now)}
    <div class="section-head"><div><span class="eyebrow">Last 7 days</span><h3>Recent activity</h3></div>
      <button class="see-all" data-action="history">See all${icon('arrowUpRight')}</button></div>
    <div class="activity">${recent(transactions, now)}</div>
    <button class="btn-ghost wide" data-action="history">See all transactions</button>`;
}

/** Taps on Home. */
export function bindHome(view) {
  view.onclick = async (e) => {
    const el = e.target.closest('[data-action]');
    if (!el) return;
    const now = new Date();
    switch (el.dataset.action) {
      case 'theme': return toggleTheme();
      case 'spaces': return openSpaces();
      case 'signin': return sync.signIn();
      case 'backup-info': return goTo('settings');
      case 'backup-now': return sync.backUpNow({ interactive: true });
      case 'calendar': return openCalendar();
      case 'fix': return openFix(el.dataset.kind);
      case 'this-month': return openPage({ page: 'month', month: new Date(now.getFullYear(), now.getMonth(), 1).getTime() });
      case 'history': return openPage({ page: 'history', fresh: true });
      case 'glance':
        state.glance = el.dataset.p;
        state.glancePick = null;
        return render();
      case 'insights':
        state.insightsPick = 5;
        return goTo('insights');
      default: await handleTxClick(el, view);
    }
  };
  view.oninput = handleNoteInput;
}

export { render };
