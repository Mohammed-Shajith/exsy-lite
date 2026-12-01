// Settings → Spaces & accounts: each space and its bank accounts. Make or
// rename a space, add an account, move an account (with its payments) to
// another space.

import { icon, pageHead, toast } from './ui.js';
import { state, goBack, saveRows, setSetting, render } from './main.js';
import { openSheet, closeSheet } from './sheet.js';
import { openAddAccount } from './accounts.js';
import * as f from './format.js';

export function renderSpacesPage() {
  const count = (pred) => state.transactions.filter(pred).length;
  const spaces = state.spaces
    .map((s) => {
      const accounts = state.bankAccounts.filter((a) => a.spaceId === s.id);
      return `<article class="card setting">
        <div class="set-head"><span class="sw big"></span>
          <div><h3>${f.esc(s.name)}</h3><p>${count((t) => t.spaceId === s.id)} payments · ${accounts.length} account${accounts.length === 1 ? '' : 's'}</p></div>
          <button class="icon-btn" data-action="rename" data-id="${f.esc(s.id)}" aria-label="Rename ${f.esc(s.name)}">${icon('pencil')}</button></div>
        ${accounts
          .map((a) => `<div class="acct-row"><span class="bank">${f.esc(a.bank.slice(0, 4))}</span>
            <span class="acct-main"><b>${f.esc(a.bank)} ••${f.esc(a.digits)}</b><small>${count((t) => t.bankAccountId === a.id)} payments</small></span>
            ${state.spaces.length > 1 ? `<button class="btn-small ghost" data-action="move" data-id="${f.esc(a.id)}">Move</button>` : ''}</div>`)
          .join('')}
        <button class="btn-ghost" data-action="add-account" data-space="${f.esc(s.id)}">${icon('plus')}Add a bank account</button>
      </article>`;
    })
    .join('');
  const loose = state.bankAccounts.filter((a) => !a.spaceId || !state.spaces.some((s) => s.id === a.spaceId));
  return `${pageHead('Spaces &amp; accounts')}
    <p class="page-note">A space keeps its own payments - Personal, Shop - each with its own bank accounts. Switch spaces from the pill at the top of a tab.</p>
    ${spaces}
    ${loose.length ? `<div class="section-head"><div><span class="eyebrow">Not in a space</span><h3>Left out</h3></div></div>
      <article class="card setting">${loose
        .map((a) => `<div class="acct-row"><span class="bank">${f.esc(a.bank.slice(0, 4))}</span>
          <span class="acct-main"><b>${f.esc(a.bank)} ••${f.esc(a.digits)}</b><small>Its payments aren't in any space</small></span>
          <button class="btn-small ghost" data-action="move" data-id="${f.esc(a.id)}">Add to a space</button></div>`)
        .join('')}</article>` : ''}
    <button class="btn-primary wide-gap" data-action="new-space">${icon('plus')}New space</button>`;
}

function nameSheet({ title, value = '', button, onSave }) {
  openSheet(
    `<form class="add" novalidate autocomplete="off">
      <div class="sheet-head"><div><span class="eyebrow">Spaces</span><h2>${title}</h2></div>
        <button type="button" class="icon-btn" data-close aria-label="Close">${icon('x')}</button></div>
      <label class="field"><span>Name</span><input name="name" type="text" autocapitalize="words" maxlength="24" value="${f.esc(value)}" placeholder="Personal, Shop, Home…"></label>
      <p class="form-error" data-error hidden></p>
      <button type="submit" class="btn-primary">${button}</button>
    </form>`,
    (el) => {
      const form = el.querySelector('form');
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const name = form.elements.name.value.trim();
        const error = el.querySelector('[data-error]');
        if (!name) {
          error.textContent = 'Give it a name.';
          error.hidden = false;
          return;
        }
        await onSave(name);
        closeSheet();
      });
      form.elements.name.focus();
    },
  );
}

function moveSheet(account) {
  openSheet(
    `<div class="sheet-head"><div><span class="eyebrow">${f.esc(account.bank)} ••${f.esc(account.digits)}</span><h2>Move to a space</h2></div>
      <button class="icon-btn" data-close aria-label="Close">${icon('x')}</button></div>
     <p class="sheet-text">Its payments go with it.</p>
     <div class="choices">${state.spaces
       .map((s) => `<button class="choice${s.id === account.spaceId ? ' on' : ''}" data-to="${f.esc(s.id)}"><span class="sw"></span>
         <span class="choice-main"><b>${f.esc(s.name)}</b></span>${s.id === account.spaceId ? icon('check') : ''}</button>`)
       .join('')}</div>`,
    (el) => {
      el.querySelectorAll('[data-to]').forEach((b) =>
        b.addEventListener('click', async () => {
          const to = b.dataset.to;
          if (to === account.spaceId) return closeSheet();
          const moved = state.transactions.filter((t) => t.bankAccountId === account.id).map((t) => ({ ...t, spaceId: to, synced: false }));
          await saveRows({ bankAccounts: [{ ...account, spaceId: to, pending: false }], transactions: moved });
          closeSheet();
          toast(`Moved, with ${moved.length} payment${moved.length === 1 ? '' : 's'}`);
        }),
      );
    },
  );
}

export function bindSpacesPage(view) {
  view.onclick = async (e) => {
    const el = e.target.closest('[data-action]');
    if (!el) return;
    switch (el.dataset.action) {
      case 'back': return goBack();
      case 'add-account': return openAddAccount(el.dataset.space);
      case 'move': return moveSheet(state.bankAccounts.find((a) => a.id === el.dataset.id));
      case 'rename': {
        const s = state.spaces.find((x) => x.id === el.dataset.id);
        return nameSheet({ title: 'Rename space', value: s.name, button: 'Save', onSave: (name) => saveRows({ spaces: [{ ...s, name }] }).then(() => toast('Renamed')) });
      }
      case 'new-space':
        return nameSheet({
          title: 'New space',
          button: `Make space ${icon('plus')}`,
          onSave: async (name) => {
            const id = crypto.randomUUID();
            await saveRows({ spaces: [{ id, name, createdAt: Date.now() }] });
            await setSetting('current_space', id);
            render();
            toast(`${name} made - it's on screen now`);
          },
        });
    }
  };
}
