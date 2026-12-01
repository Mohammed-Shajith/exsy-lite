// Settings: your Google account, the Drive backup, the look, and about.

import { header } from './home.js';
import { icon, toast, blobs } from './ui.js';
import { spacePill } from './home.js';
import { googleG as gMark } from './welcome.js';
import { state, applyTheme, setSetting, render, openPage, spaceTransactions } from './main.js';
import { styleFor } from './categories.js';
import { displayName, sourceLabel } from './txlist.js';
import { paidWith } from './apps.js';
import * as sync from './sync.js';
import { openSheet, closeSheet } from './sheet.js';
import { esc, relativeDay, time } from './format.js';

export const VERSION = 'lite 0.10.1';

function ago(ms) {
  if (!ms) return 'never';
  const mins = Math.round((Date.now() - ms) / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins} min ago`;
  const d = new Date(ms);
  return `${relativeDay(d).toLowerCase()}, ${time(d)}`;
}

const kb = (bytes) => (bytes ? `${Math.max(1, Math.round(Number(bytes) / 1024))} KB` : '');

/** "s•••••@gmail.com" - the address, mostly hidden. */
const masked = (email) => email.replace(/^(.)[^@]*(@.*)$/, (_, a, b) => `${a}•••••${b}`);

function accountCard() {
  const email = sync.signedInEmail();
  if (!email) {
    return `<article class="card setting">
      <div class="set-head"><span class="set-ico">${icon('userRound')}</span>
        <div><h3>Bring your exsy records</h3><p>You're looking at sample payments. Sign in with the Google account exsy backs up to, and your payments, spaces and notes come here.</p></div></div>
      <button class="btn-primary" data-action="signin">${gMark}Sign in with Google</button>
      <p class="fine">exsylite only sees its own hidden folder in your Drive - nothing else in it.</p>
    </article>`;
  }
  const name = state.settings.get('account_name') || email;
  const st = sync.status;
  const at = Number(state.settings.get('lite_backup_at') ?? 0);
  const size = kb(state.settings.get('lite_backup_size'));
  let line;
  if (st.busy) line = 'Backing up…';
  else if (st.offline && sync.isDirty()) line = "Offline - backs up when you're online";
  else if (st.problem) line = st.problem;
  else if (sync.isDirty() && st.needsSignIn) line = 'Changes waiting - tap Back up';
  else if (sync.isDirty()) line = 'Changes waiting to go up';
  else line = `${ago(at)}${size ? ` · ${size}` : ''}`;
  return `<article class="account-card mesh-leaf">${blobs()}
    <div class="acc-top"><span class="avatar">${esc(name.trim()[0]?.toUpperCase() ?? 'E')}</span>
      <div class="acc-titles"><b>${esc(name)}</b><span>${esc(masked(email))} · Google</span></div>
      <span class="bank-role">${VERSION.replace('lite ', '')}</span></div>
    <div class="acc-strip"><div><span class="k">Last backup</span><b class="${st.problem && !st.busy ? 'bad' : ''}">${esc(line)}</b></div>
      <button class="btn-white" data-action="backup"${st.busy ? ' disabled' : ''}>${icon('cloudUpload')}Back up</button></div>
  </article>`;
}

function dataCard() {
  const spaces = state.spaces
    .map((sp) => {
      const accts = state.bankAccounts.filter((a) => a.spaceId === sp.id).map((a) => `${esc(a.bank)} ••${esc(a.digits)}`);
      return `${esc(sp.name)}${accts.length ? ` · ${accts.join(', ')}` : ''}`;
    })
    .join('; ');
  const locked = state.settings.get('lite_lock') === 'exsy';
  return `<div class="section-head"><div><h3>Your data</h3></div></div>
  <div class="card rows">
    <button class="set-row-btn" data-action="spaces-page"><span class="row-ico">${icon('landmark')}</span>
      <span class="row-main"><b>Spaces &amp; accounts</b><small>${spaces || 'No spaces yet'}</small></span>${icon('chevronRight')}</button>
    <button class="set-row-btn" data-action="csv"><span class="row-ico">${icon('fileUp')}</span>
      <span class="row-main"><b>Download a copy</b><small>Every payment as a spreadsheet (CSV)</small></span>${icon('chevronRight')}</button>
    ${sync.signedInEmail() ? `<div class="set-row-btn"><span class="row-ico">${icon('cloudUpload')}</span>
      <span class="row-main"><b>Backup lock</b><small>${locked ? "exsy's own lock - your spare code opens it." : "Google's lock - kept like your other Drive files, nothing to remember."}</small></span></div>` : ''}
  </div>`;
}

/** Every payment as a spreadsheet file - opens in Numbers, Excel or Google Sheets. */
function downloadCsv() {
  const cell = (v) => {
    const s = String(v ?? '');
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const pad = (n) => String(n).padStart(2, '0');
  const rows = [['Date', 'Time', 'Payee', 'Money', 'Amount (₹)', 'Category', 'Paid with', 'Account', 'Space', 'Note', 'Recorded']];
  for (const t of [...state.transactions].sort((a, b) => b.occurredAt - a.occurredAt)) {
    const d = new Date(t.occurredAt);
    const a = state.bankAccounts.find((x) => x.id === t.bankAccountId);
    rows.push([
      `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`,
      `${pad(d.getHours())}:${pad(d.getMinutes())}`,
      displayName(t),
      t.direction === 'debit' ? 'Out' : 'In',
      (t.amountPaise / 100).toFixed(2),
      styleFor(t, state.categories).label,
      paidWith(t.appPackage)?.name ?? '',
      a ? `${a.bank} ••${a.digits}` : '',
      state.spaces.find((x) => x.id === t.spaceId)?.name ?? '',
      t.note ?? '',
      sourceLabel(t),
    ]);
  }
  const blob = new Blob(['\ufeff' + rows.map((r) => r.map(cell).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const today = new Date();
  a.href = url;
  a.download = `exsy-payments-${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}.csv`;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

function lookCard() {
  const choice = state.settings.get('theme_choice') ?? 'light';
  const opt = (v, label) => `<button type="button" class="${choice === v ? 'on' : ''}" data-theme-choice="${v}">${label}</button>`;
  return `<div class="section-head"><div><h3>Appearance</h3></div></div>
  <div class="card rows">
    <div class="set-row-btn"><span class="row-ico">${icon('sun')}</span>
      <span class="row-main"><b>Theme</b><small>Same as the button up top</small></span>
      <div class="seg mini">${opt('dark', 'Dark')}${opt('light', 'Light')}${opt('system', 'Phone')}</div></div>
  </div>`;
}

export function renderSettings() {
  return `${header()}
    <section class="greet page"><div class="greet-top"><h1>Settings</h1>${spacePill()}</div></section>
    ${accountCard()}
    ${dataCard()}
    ${lookCard()}
    ${sync.signedInEmail() ? `<button class="btn-ghost wide signout" data-action="signout">${icon('logOut')}Sign out</button>` : ''}
    <p class="about">exsylite ${VERSION.replace('lite ', '')} · your payments stay in this browser and your own Google Drive.<br><a href="about.html">About</a> · <a href="privacy.html">Privacy</a></p>`;
}

function confirmSignOut() {
  openSheet(
    `<div class="sheet-head"><div><span class="eyebrow">Sign out</span><h2>Sign out of exsylite?</h2></div>
       <button class="icon-btn" data-close aria-label="Close">${icon('x')}</button></div>
     <p class="sheet-text">Your records are backed up first, then taken off this browser. They stay in your Google Drive, and come back when you sign in again.</p>
     <div class="sheet-actions">
       <button class="btn-ghost" data-close>Stay signed in</button>
       <button class="btn-primary" data-confirm>Sign out</button>
     </div>`,
    (el) => {
      el.querySelector('[data-confirm]').addEventListener('click', async (e) => {
        e.currentTarget.disabled = true;
        e.currentTarget.textContent = 'Backing up…';
        const ok = await sync.signOut();
        closeSheet();
        if (ok) render();
      });
    },
  );
}

export function bindSettings(view) {
  view.oninput = null;
  view.onclick = async (e) => {
    const el = e.target.closest('[data-action], [data-theme-choice]');
    if (!el) return;
    if (el.dataset.themeChoice) {
      await setSetting('theme_choice', el.dataset.themeChoice);
      applyTheme();
      render();
      sync.changed();
      return;
    }
    switch (el.dataset.action) {
      case 'theme': {
        const dark = document.documentElement.dataset.theme === 'dark';
        await setSetting('theme_choice', dark ? 'light' : 'dark');
        applyTheme();
        render();
        return sync.changed();
      }
      case 'signin': return sync.signIn();
      case 'spaces': return (await import('./main.js')).openSpaces();
      case 'spaces-page': return openPage({ page: 'spaces' });
      case 'csv': return downloadCsv();
      case 'signout': return confirmSignOut();
      case 'backup': {
        const ok = await sync.backUpNow({ interactive: true });
        if (ok) toast('Backed up');
        return render();
      }
    }
  };
}

