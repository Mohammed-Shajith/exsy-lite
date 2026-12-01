// Things that need you: payments this month with no account, no category or
// no name. A tap on the reminder opens just those payments, each with its
// choices on it - one tap files it and the next one comes up. No hunting
// through history, and nothing ever pops up on its own.

import { icon, pageHead, toast } from './ui.js';
import { state, spaceTransactions, updateTransaction, goBack, openPage } from './main.js';
import { DEFAULT_CATEGORIES, styleOf, styleFor } from './categories.js';
import { CASH } from './apps.js';
import { openEditSheet } from './edit.js';
import { fox } from './fox.js';
import * as f from './format.js';

const accountsOf = (t) => state.bankAccounts.filter((a) => a.spaceId === t.spaceId);

const KINDS = {
  account: {
    title: 'Which account?',
    line: (n) => `${n} payment${n === 1 ? " doesn't" : "s don't"} say which account`,
    ico: 'landmark',
    // Cash goes through no bank account, and with no accounts there is nothing to pick.
    needs: (t) => !t.bankAccountId && t.appPackage !== CASH && accountsOf(t).length > 0,
  },
  category: {
    title: 'What was it?',
    line: (n) => `${n} payment${n === 1 ? ' has' : 's have'} no category`,
    ico: 'layers',
    needs: (t) => t.direction === 'debit' && !t.categoryId,
  },
  name: {
    title: 'Who was it?',
    line: (n) => `${n} payment${n === 1 ? ' needs' : 's need'} a name`,
    ico: 'pencil',
    needs: (t) => !t.merchant,
  },
};

/** This month's payments in the space on screen that need [kind], newest first. */
export function needing(kind, now = new Date()) {
  const start = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
  return spaceTransactions().filter((t) => t.occurredAt >= start && KINDS[kind].needs(t));
}

/** The reminder rows; each opens its list. Empty when nothing needs you. */
export function attentionCard(kinds = Object.keys(KINDS)) {
  const rows = kinds
    .map((kind) => [kind, needing(kind).length])
    .filter(([, n]) => n > 0)
    .map(
      ([kind, n]) => `<button class="attn-row" data-action="fix" data-kind="${kind}">
        <span class="attn-ico">${icon(KINDS[kind].ico)}</span><span>${KINDS[kind].line(n)}</span>
        <span class="attn-go">Fix${icon('chevronRight')}</span></button>`,
    )
    .join('');
  return rows ? `<div class="attn">${rows}</div>` : '';
}

export const openFix = (kind) => openPage({ page: 'fix', kind, fresh: true });

function choices(kind, t) {
  if (kind === 'account') {
    return `<div class="cat-chips">${accountsOf(t)
      .map((a) => `<button class="cat-chip" data-set="${f.esc(a.id)}">${icon('landmark')}${f.esc(a.bank)} ••${f.esc(a.digits)}</button>`)
      .join('')}<button class="cat-chip" data-set="${CASH}">${icon('wallet')}It was cash</button></div>`;
  }
  if (kind === 'category') {
    return `<div class="cat-chips">${DEFAULT_CATEGORIES.map((c) => {
      const s = styleOf(c);
      return `<button class="cat-chip" data-set="${c.id}">${icon(s.icon)}${s.label}</button>`;
    }).join('')}</div>`;
  }
  return `<form class="fix-name" autocomplete="off"><input type="text" autocapitalize="words" enterkeyhint="done" maxlength="60"
      placeholder="${t.direction === 'debit' ? 'Where did you spend?' : 'Who sent it?'}">
    <button type="submit" class="btn-small">Save</button></form>`;
}

export function renderFix(_, route) {
  const kind = KINDS[route.kind];
  const list = needing(route.kind);
  const head = pageHead(kind.title, list.length ? `${list.length} left this month` : 'This month');
  if (!list.length) {
    return `${head}<div class="all-done"><div class="all-done-fox">${fox('cheer')}</div><h3>All sorted</h3>
      <button class="btn-primary" data-action="back">Done</button></div>`;
  }
  const now = new Date();
  return head + list
    .map((t) => {
      const s = styleFor(t, state.categories);
      const at = new Date(t.occurredAt);
      return `<article class="card fix-card" data-id="${f.esc(t.clientId)}">
        <div class="fix-top"><span class="tx-ico tone-${s.tone}">${icon(s.icon)}</span>
          <span class="tx-main"><span class="tx-name">${f.esc(t.merchant || (t.direction === 'debit' ? 'Payment' : 'Money in'))}</span>
            <span class="tx-meta">${f.relativeDay(at, now)}, ${f.time(at)}${t.note ? ` · ${f.esc(t.note)}` : ''}</span></span>
          <span class="tx-amt${t.direction === 'credit' ? ' in' : ''}">${f.signed(t)}</span></div>
        ${t.rawText ? `<p class="fix-raw">${f.esc(t.rawText)}</p>` : ''}
        ${choices(route.kind, t)}
        <button class="text-btn" data-edit>Edit details</button>
      </article>`;
    })
    .join('');
}

export function bindFix(view, route) {
  const find = (el) => state.transactions.find((t) => t.clientId === el.closest('.fix-card').dataset.id);

  /** Files it: the card slides away and the next one comes up in its place. */
  const save = async (card, t, change) => {
    card.classList.add('filed');
    await new Promise((r) => setTimeout(r, 260));
    await updateTransaction({ ...t, ...change, synced: false });
    toast('Saved');
  };

  view.onclick = async (e) => {
    if (e.target.closest('[data-action="back"]')) return goBack();
    if (e.target.closest('[data-edit]')) return openEditSheet(find(e.target));
    const set = e.target.closest('[data-set]');
    if (!set) return;
    const card = set.closest('.fix-card');
    if (card.classList.contains('filed')) return;
    const value = set.dataset.set;
    const change =
      route.kind === 'category' ? { categoryId: value }
      : value === CASH ? { appPackage: CASH, bankAccountId: null }
      : { bankAccountId: value };
    await save(card, find(set), change);
  };
  view.querySelectorAll('.fix-name').forEach((form) =>
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const name = form.querySelector('input').value.trim();
      if (name) await save(form.closest('.fix-card'), find(form), { merchant: name });
    }),
  );
}
