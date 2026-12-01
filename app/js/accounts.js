// Accounts: the bank accounts in the space on screen as swipeable cards,
// and for the one in front what went out and came in this month, and its
// latest payments. Add an account by hand from here.

import { header, spacePill } from './home.js';
import { icon, toast, blobs } from './ui.js';
import { X_PATH } from './fox.js';
import { state, currentSpace, spaceTransactions, toggleTheme, openSpaces, openPage, render, saveRows } from './main.js';
import { byDay, handleTxClick, handleNoteInput } from './txlist.js';
import { openSheet, closeSheet } from './sheet.js';
import * as f from './format.js';
import { attentionCard, openFix } from './attention.js';

const MESH = ['mesh-leaf', 'mesh-teal', 'mesh-gold'];

/** A bank's full name under its short one, as exsy's cards show it. */
const BANKS = {
  SBI: 'State Bank of India', HDFC: 'HDFC Bank', ICICI: 'ICICI Bank', AXIS: 'Axis Bank', KOTAK: 'Kotak Mahindra Bank',
  IOB: 'Indian Overseas Bank', BOB: 'Bank of Baroda', PNB: 'Punjab National Bank', CANARA: 'Canara Bank', UNION: 'Union Bank of India',
  INDIAN: 'Indian Bank', IDFC: 'IDFC FIRST Bank', YES: 'Yes Bank', FEDERAL: 'Federal Bank', KVB: 'Karur Vysya Bank', CUB: 'City Union Bank',
  TMB: 'Tamilnad Mercantile Bank', IDBI: 'IDBI Bank', BOI: 'Bank of India', CBI: 'Central Bank of India', UCO: 'UCO Bank',
  INDUSIND: 'IndusInd Bank', AU: 'AU Small Finance Bank', PAYTM: 'Paytm Payments Bank', AIRTEL: 'Airtel Payments Bank', JIO: 'Jio Payments Bank',
};
export const bankName = (bank) => BANKS[bank.toUpperCase().replace(/\s+BANK$/, '')] ?? bank;

/** The exsy X, drifting slowly behind a card (each its own way). */
const floatingX = (n) =>
  `<svg class="bank-x" style="--xd:${5 + (n % 3) * 1.3}s;--xl:${-n * 1.7}s;--xdir:${n % 2 ? -1 : 1}" viewBox="-346 -212 692 424" aria-hidden="true"><path fill="currentColor" d="${X_PATH}"/></svg>`;

/** The space's accounts, the most used first (as on Home). */
function accountsHere() {
  const space = currentSpace();
  const uses = new Map();
  for (const t of state.transactions) if (t.bankAccountId) uses.set(t.bankAccountId, (uses.get(t.bankAccountId) ?? 0) + 1);
  return state.bankAccounts
    .filter((a) => a.spaceId === space?.id)
    .sort((a, b) => (uses.get(b.id) ?? 0) - (uses.get(a.id) ?? 0) || a.createdAt - b.createdAt);
}

function monthFigures(accountId, now) {
  const start = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
  let out = 0, inn = 0, count = 0;
  for (const t of spaceTransactions()) {
    if (t.bankAccountId !== accountId || t.occurredAt < start) continue;
    count++;
    if (t.direction === 'debit') out += t.amountPaise;
    else inn += t.amountPaise;
  }
  return { out, inn, count };
}

export function renderAccounts() {
  const now = new Date();
  const accounts = accountsHere();
  const add = `<button class="icon-btn" data-action="add-account" aria-label="Add a bank account">${icon('plus')}</button>`;
  if (!accounts.length) {
    return `${header(add)}
      <section class="greet page"><div class="greet-top"><h1>Accounts</h1>${spacePill()}</div></section>
      <article class="card soon"><span class="soon-ico">${icon('landmark')}</span><h3>No bank accounts here yet</h3>
        <p>Add the accounts you pay from, so each payment can say which one it went through.</p>
        <button class="btn-primary" data-action="add-account">${icon('plus')}Add a bank account</button></article>`;
  }
  const i = Math.min(state.accountIndex, accounts.length - 1);
  const front = accounts[i];
  const fig = monthFigures(front.id, now);
  const month = f.monthShort(now);
  const cards = accounts
    .map((a, n) => {
      const m = monthFigures(a.id, now);
      return `<article class="bank-card ${MESH[n % MESH.length]}" data-index="${n}">${blobs()}${floatingX(n)}
        <div class="bank-top"><span class="bank">${f.esc(a.bank.slice(0, 4))}</span>
          <div class="bank-titles"><b>${f.esc(a.bank)}</b><small>${f.esc(bankName(a.bank))}</small></div>
          <span class="bank-role">${n === 0 ? 'Primary' : 'Linked'}</span></div>
        <div class="bank-num">•••• •••• ••${f.esc(a.digits)}</div>
        <div class="bank-strip"><div><span class="k">Spent in ${month}</span><b>${f.rupees(m.out)}</b></div>
          <div><span class="k">Payments</span><b>${m.count}</b></div>
          <button class="circle-btn solid" data-action="account-month" data-id="${f.esc(a.id)}" aria-label="This month's payments">${icon('arrowUpRight')}</button></div>
      </article>`;
    })
    .join('');
  const recent = spaceTransactions().filter((t) => t.bankAccountId === front.id).slice(0, 6);
  return `${header(add)}
    <section class="greet page"><div class="greet-top"><h1>Accounts</h1>${spacePill()}</div></section>
    <div class="bank-track">${cards}
      <button class="bank-card add-card" data-action="add-account"><span class="add-ico">${icon('plus')}</span>
        <b>Add a bank account</b><span>The bank and its last digits - then pick it when you add a payment.</span></button>
    </div>
    <div class="bank-dots">${[...accounts, null].map((_, n) => `<span class="${n === i ? 'on' : ''}"></span>`).join('')}</div>
    <div class="section-head"><div><span class="eyebrow">${f.esc(front.bank)} ••${f.esc(front.digits)} · ${f.monthName(now)} so far</span><h3>This account</h3></div></div>
    <div class="glass-panel three">
      <div><span class="k">Spent</span><b>${f.rupees(fig.out)}</b></div>
      <div><span class="k">Received</span><b>${f.rupees(fig.inn)}</b></div>
      <div><span class="k">Payments</span><b>${fig.count}</b></div>
    </div>
    ${attentionCard(['account'])}
    <div class="section-head"><div><span class="eyebrow">Latest</span><h3>From this account</h3></div></div>
    <div class="activity">${recent.length ? byDay(recent) : `<div class="empty">${icon('notepadText')}<p>No payments through this account yet.</p></div>`}</div>`;
}

/** Add a bank account by hand: the bank and its last digits. */
export function openAddAccount(spaceId = currentSpace()?.id) {
  openSheet(
    `<form class="add" novalidate autocomplete="off">
      <div class="sheet-head"><div><span class="eyebrow">Accounts</span><h2>Add a bank account</h2></div>
        <button type="button" class="icon-btn" data-close aria-label="Close">${icon('x')}</button></div>
      <label class="field"><span>Bank</span><input name="bank" type="text" autocapitalize="characters" placeholder="SBI, HDFC, ICICI…" maxlength="24"></label>
      <label class="field"><span>Last digits of the account</span><input name="digits" type="text" inputmode="numeric" placeholder="4421" maxlength="6"></label>
      ${state.spaces.length > 1 ? `<label class="field"><span>Space</span><select name="space">${state.spaces
        .map((s) => `<option value="${f.esc(s.id)}"${s.id === spaceId ? ' selected' : ''}>${f.esc(s.name)}</option>`).join('')}</select></label>` : ''}
      <p class="form-error" data-error hidden></p>
      <button type="submit" class="btn-primary">Add account ${icon('plus')}</button>
    </form>`,
    (el) => {
      const form = el.querySelector('form');
      const error = el.querySelector('[data-error]');
      form.elements.digits.addEventListener('input', (e) => (e.target.value = e.target.value.replace(/\D/g, '')));
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const bank = form.elements.bank.value.trim().toUpperCase();
        const digits = form.elements.digits.value.trim();
        if (!bank || digits.length < 2) {
          error.textContent = 'Give the bank and at least the last 2 digits.';
          error.hidden = false;
          return;
        }
        const space = form.elements.space?.value ?? spaceId;
        if (state.bankAccounts.some((a) => a.bank === bank && a.digits.endsWith(digits.slice(-3)) && a.spaceId === space)) {
          error.textContent = 'That account is already here.';
          error.hidden = false;
          return;
        }
        await saveRows({
          bankAccounts: [{ id: crypto.randomUUID(), bank, digits, spaceId: space, pending: false, createdAt: Date.now() }],
        });
        closeSheet();
        toast(`${bank} ••${digits} added`);
      });
      form.elements.bank.focus();
    },
  );
}

export function bindAccounts(view) {
  const track = view.querySelector('.bank-track');
  if (track) {
    // Scroll to the card that was in front, and follow swipes.
    const cards = [...track.children];
    const front = cards[Math.min(state.accountIndex, cards.length - 1)];
    if (front) track.scrollLeft = front.offsetLeft - track.offsetLeft - 16;
    let t;
    track.addEventListener('scroll', () => {
      clearTimeout(t);
      t = setTimeout(() => {
        const mid = track.scrollLeft + track.clientWidth / 2;
        const n = cards.findIndex((c) => c.offsetLeft - track.offsetLeft + c.offsetWidth > mid);
        view.querySelectorAll('.bank-dots span').forEach((d, k) => d.classList.toggle('on', k === n));
        if (n >= 0 && n < cards.length - 1 && n !== state.accountIndex) {
          state.accountIndex = n;
          const keep = track.scrollLeft;
          render();
          const again = document.querySelector('.bank-track');
          if (again) again.scrollLeft = keep;
        }
      }, 140);
    }, { passive: true });
  }
  view.onclick = async (e) => {
    const el = e.target.closest('[data-action]');
    if (!el) return;
    switch (el.dataset.action) {
      case 'theme': return toggleTheme();
      case 'spaces':
        state.accountIndex = 0;
        return openSpaces();
      case 'add-account': return openAddAccount();
      case 'fix': return openFix(el.dataset.kind);
      case 'account-month': {
        const now = new Date();
        return openPage({ page: 'month', month: new Date(now.getFullYear(), now.getMonth(), 1).getTime(), account: el.dataset.id, all: true });
      }
      default: await handleTxClick(el, view);
    }
  };
  view.oninput = handleNoteInput;
}
