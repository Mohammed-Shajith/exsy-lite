// A payment as a row that drops its details down in place (never a popup),
// shared by Home, History, a month's page and the category sheets.

import { styleFor } from './categories.js';
import { icon, toast } from './ui.js';
import { state, updateTransaction } from './main.js';
import { openEditSheet } from './edit.js';
import * as f from './format.js';
import { badge, pill, paidWith } from './apps.js';

export const sourceLabel = (t) =>
  ({ manual: 'Added by hand', bank_sms: 'Bank SMS', statement_import: 'Bank statement', android_notification: 'UPI notification', upi_screen: 'UPI app screen' })[t.source] ?? 'UPI app';
const sourceIcon = (t) =>
  ({ manual: 'pencil', bank_sms: 'messageSquare', statement_import: 'fileUp' })[t.source] ?? 'smartphone';

export const displayName = (t) => t.merchant || (t.direction === 'debit' ? 'Payment' : 'Money in');

/** One payment. [when]: 'time' (under a day heading) or 'date'. */
export function txRow(t, { when = 'time', now = new Date() } = {}) {
  const s = styleFor(t, state.categories);
  const at = new Date(t.occurredAt);
  const open = state.openTx === t.clientId;
  const account = state.bankAccounts.find((a) => a.id === t.bankAccountId);
  const space = state.spaces.find((x) => x.id === t.spaceId);
  const meta = when === 'date' ? `${f.relativeDay(at, now)}, ${f.time(at)}` : f.time(at);
  return `<div class="tx${open ? ' open' : ''}" data-tx="${f.esc(t.clientId)}">
    <button class="tx-row" data-action="tx" aria-expanded="${open}">
      <span class="tx-ico tone-${s.tone}">${icon(s.icon)}${badge(t.appPackage)}</span>
      <span class="tx-main"><span class="tx-name">${f.esc(displayName(t))}</span>
        <span class="tx-meta">${s.label} · ${meta}${t.note ? ` · ${icon('notepadText', 'mini')}` : ''}</span></span>
      <span class="tx-amt${t.direction === 'credit' ? ' in' : ''}">${f.signed(t)}</span>
    </button>
    <div class="tx-more"><div>${open ? details(t, { at, account, space, now }) : ''}</div></div>
  </div>`;
}

function details(t, { at, account, space, now }) {
  return `<div class="tx-pills">
      <span class="pill">${icon(sourceIcon(t))}${sourceLabel(t)}</span>
      <span class="pill">${t.direction === 'debit' ? `${icon('arrowUpRight')}Money out` : `${icon('arrowDownLeft')}Money in`}</span>
      ${pill(t.appPackage)}
      <span class="pill-time">${f.relativeDay(at, now)}, ${f.time(at)}</span>
    </div>
    <dl class="tx-detail">
      <div><dt>Account</dt><dd>${account ? `${f.esc(account.bank)} ••${f.esc(account.digits)}` : 'Not given'}</dd></div>
      ${state.spaces.length > 1 && space ? `<div><dt>Space</dt><dd>${f.esc(space.name)}</dd></div>` : ''}
    </dl>
    ${t.rawText ? `<p class="raw">${f.esc(t.rawText)}</p>` : ''}
    <label class="note-field"><span>Note</span>
      <textarea rows="2" maxlength="300" placeholder="What was it for? e.g. Soap and shampoo for Arun" data-note>${f.esc(t.note ?? '')}</textarea>
    </label>
    <div class="tx-actions">
      <button class="btn-small ghost" data-action="edit-tx">${icon('pencil')}Edit details</button>
      <button class="btn-small" data-action="save-note" hidden>Save note</button>
    </div>`;
}

/** Payments under day headings ("Today", "Monday", "26 Sep") with what went out. */
export function byDay(list, now = new Date()) {
  const groups = new Map();
  for (const t of list) {
    const key = f.relativeDay(new Date(t.occurredAt), now);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(t);
  }
  return [...groups]
    .map(([day, rows]) => {
      const out = rows.filter((t) => t.direction === 'debit').reduce((a, t) => a + t.amountPaise, 0);
      return `<div class="day-head"><span>${day}</span><span>${out ? f.rupees(out) + ' out' : ''}</span></div>
        ${rows.map((t) => txRow(t, { now })).join('')}`;
    })
    .join('');
}

/** Taps inside any list of payments: drop down, note, edit. Returns true when handled. */
export async function handleTxClick(el, view) {
  const action = el.dataset.action;
  const card = el.closest('.tx');
  if (!card) return false;
  const t = state.transactions.find((x) => x.clientId === card.dataset.tx);
  if (!t) return false;
  if (action === 'tx') {
    const wasOpen = state.openTx === t.clientId;
    view.querySelectorAll('.tx.open').forEach((x) => {
      x.classList.remove('open');
      x.querySelector('.tx-row').setAttribute('aria-expanded', 'false');
    });
    state.openTx = wasOpen ? null : t.clientId;
    if (!wasOpen) {
      card.querySelector('.tx-more > div').innerHTML = details(t, {
        at: new Date(t.occurredAt),
        account: state.bankAccounts.find((a) => a.id === t.bankAccountId),
        space: state.spaces.find((x) => x.id === t.spaceId),
        now: new Date(),
      });
      requestAnimationFrame(() => card.classList.add('open'));
      el.setAttribute('aria-expanded', 'true');
    }
    return true;
  }
  if (action === 'save-note') {
    const note = card.querySelector('[data-note]').value.trim();
    await updateTransaction({ ...t, note: note || null, synced: false });
    toast('Note saved');
    return true;
  }
  if (action === 'edit-tx') {
    openEditSheet(t);
    return true;
  }
  return false;
}

/** Shows "Save note" once the note differs from what's saved. */
export function handleNoteInput(e) {
  if (!e.target.matches('[data-note]')) return;
  const card = e.target.closest('.tx');
  const t = state.transactions.find((x) => x.clientId === card.dataset.tx);
  card.querySelector('[data-action="save-note"]').hidden = e.target.value.trim() === (t?.note ?? '');
}
