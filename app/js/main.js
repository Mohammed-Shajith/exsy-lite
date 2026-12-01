// exsylite: exsy in the browser. Starts here - loads the records kept in
// the browser (sample ones the first time), draws the tab on screen, and
// redraws whenever something changes.

import * as store from './store.js';
import { sampleData } from './sample.js';
import { DEFAULT_CATEGORIES } from './categories.js';
import { icon, toast } from './ui.js';
import { renderHome, bindHome } from './home.js';
import { renderInsights, bindInsights } from './insights.js';
import { renderAccounts, bindAccounts } from './accounts.js';
import { renderHistory, bindHistory } from './history.js';
import { renderMonth, bindMonth } from './month.js';
import { renderSpacesPage, bindSpacesPage } from './spaces.js';
import { renderFix, bindFix } from './attention.js';
import { renderWelcome, bindWelcome } from './welcome.js';
import { mountCharts } from './charts.js';
import { renderSettings, bindSettings } from './settings.js';
import { openAddSheet } from './add.js';
import * as google from './google.js';
import * as sync from './sync.js';
import { openSheet, closeSheet } from './sheet.js';
import { esc } from './format.js';

export const state = {
  tab: 'home',
  stack: [], // pages opened over the tab: { page: 'history' | 'month' | 'spaces', ... }
  glance: 'W', // Home's chart: D, W or M
  glancePick: null,
  insightsPick: 5, // which of the six months Insights shows
  accountIndex: 0,
  openTx: null, // the payment whose details are dropped down
  transactions: [],
  spaces: [],
  bankAccounts: [],
  categories: new Map(),
  settings: new Map(),
};

const TABS = [
  ['home', 'house', 'Home'],
  ['insights', 'flame', 'Insights'],
  ['accounts', 'landmark', 'Accounts'],
  ['settings', 'settings2', 'Settings'],
];

/** The space on screen: the one picked last, else the first. */
export function currentSpace() {
  const id = state.settings.get('current_space');
  return state.spaces.find((s) => s.id === id) ?? state.spaces[0] ?? null;
}

/** The current space's payments, newest first. */
export function spaceTransactions() {
  const space = currentSpace();
  return state.transactions
    .filter((t) => !space || t.spaceId === space.id)
    .sort((a, b) => b.occurredAt - a.occurredAt);
}

export async function setSetting(key, value) {
  state.settings.set(key, String(value));
  await store.setSetting(key, value);
}

/** Saves a new payment and shows it. */
export async function addTransaction(t) {
  await store.put('transactions', t);
  state.transactions.push(t);
  render();
  sync.changed();
}

export async function updateTransaction(t) {
  await store.put('transactions', t);
  const i = state.transactions.findIndex((x) => x.clientId === t.clientId);
  if (i >= 0) state.transactions[i] = t;
  render();
  sync.changed();
}

/** Saves rows into tables ({ spaces: [...], bankAccounts: [...] }), redraws, backs up. */
export async function saveRows(byTable) {
  await store.putRows(byTable);
  await reloadState();
  sync.changed();
}

// ---------- Drawing ----------

const view = document.getElementById('view');

const PAGES = {
  history: [renderHistory, bindHistory],
  month: [renderMonth, bindMonth],
  spaces: [renderSpacesPage, bindSpacesPage],
  fix: [renderFix, bindFix],
};
const TAB_VIEWS = {
  home: [renderHome, bindHome],
  insights: [renderInsights, bindInsights],
  accounts: [renderAccounts, bindAccounts],
  settings: [renderSettings, bindSettings],
};

/** Not signed in, and not looking around with the sample: the welcome page. */
const welcomeFirst = () =>
  !sync.signedInEmail() && (state.settings.get('lite_tryout') !== '1' || sync.status.busy);

let lastScreen = '';
export function render() {
  const route = state.stack.at(-1);
  const welcome = welcomeFirst();
  const [draw, bind] = welcome ? [renderWelcome, bindWelcome] : route ? PAGES[route.page] : TAB_VIEWS[state.tab];
  view.onclick = null;
  view.oninput = null;
  view.innerHTML = draw(state, route);
  bind(view, route);
  // A new screen comes in like exsy's: its cards rise one after another, and its
  // graphs draw. A redraw of the same screen (a backup, a tap) stays still.
  const screen = welcome ? 'welcome' : route ? `${route.page}` : state.tab;
  const fresh = screen !== lastScreen;
  view.classList.remove('enter');
  if (fresh) {
    void view.offsetWidth;
    view.classList.add('enter');
    lastScreen = screen;
  }
  mountCharts(view, fresh);
  document.body.classList.toggle('on-page', Boolean(route));
  document.body.classList.toggle('on-welcome', welcome);
  for (const b of document.querySelectorAll('.tab')) {
    const on = b.dataset.tab === state.tab;
    b.classList.toggle('on', on);
    b.setAttribute('aria-selected', on);
  }
  layoutDock();
}

/** exsy's bar: the open tab grows to show its name while the others fold back. */
function layoutDock() {
  const bar = document.querySelector('.tabbar');
  const tabs = [...bar.querySelectorAll('.tab')];
  const style = getComputedStyle(bar);
  const box = bar.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
  if (!box) return;
  const active = tabs.find((b) => b.dataset.tab === state.tab) ?? tabs[0];
  const label = active.querySelector('span').scrollWidth;
  const open = Math.min(14 + 21 + 8 + label + 18, box - (tabs.length - 1) * 40);
  const rest = (box - open) / (tabs.length - 1);
  for (const b of tabs) {
    const on = b === active;
    b.style.width = `${on ? open : rest}px`;
    b.style.paddingLeft = `${on ? 14 : (rest - 21) / 2}px`;
  }
  // The first placing is instant; after it, changes glide.
  requestAnimationFrame(() => requestAnimationFrame(() => bar.classList.add('ready')));
}

function drawDock() {
  window.addEventListener('resize', layoutDock);
  document.fonts?.ready.then(layoutDock);
  for (const b of document.querySelectorAll('.tab')) {
    const [, ico, label] = TABS.find(([id]) => id === b.dataset.tab);
    b.innerHTML = `${icon(ico)}<span>${label}</span>`;
    b.addEventListener('click', () => {
      if (state.tab === b.dataset.tab && !state.stack.length) return window.scrollTo({ top: 0, behavior: 'smooth' });
      goTo(b.dataset.tab);
    });
  }
  const fab = document.getElementById('fab');
  fab.innerHTML = icon('plus');
  fab.addEventListener('click', () => openAddSheet());
}

/** Opens a tab from anywhere (a banner, a chip). */
export function goTo(tab) {
  state.tab = tab;
  state.stack = [];
  state.openTx = null;
  render();
  window.scrollTo(0, 0);
}

/** Opens a page over the tab (History, a month, Spaces); the back swipe closes it. */
export function openPage(route, { replace = false } = {}) {
  if (replace && state.stack.length) state.stack[state.stack.length - 1] = route;
  else {
    state.stack.push(route);
    history.pushState({ exsylite: state.stack.length }, '');
  }
  state.openTx = route.focus ?? null;
  render();
  if (route.focus) requestAnimationFrame(() => document.querySelector(`[data-tx="${CSS.escape(route.focus)}"]`)?.scrollIntoView({ block: 'center' }));
  else window.scrollTo(0, 0);
}

export const goBack = () => (state.stack.length ? history.back() : goTo(state.tab));

window.addEventListener('popstate', () => {
  if (!state.stack.length) return;
  state.stack.pop();
  state.openTx = null;
  render();
  window.scrollTo(0, 0);
});

// ---------- Look ----------

export function applyTheme() {
  const choice = state.settings.get('theme_choice') ?? 'light';
  const dark = choice === 'dark' || (choice === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  document.querySelector('meta[name="theme-color"]').content = dark ? '#09150C' : '#F1F5E8';
  try { localStorage.setItem('exsylite-theme', choice); } catch {}
}

export async function toggleTheme() {
  const dark = document.documentElement.dataset.theme === 'dark';
  await setSetting('theme_choice', dark ? 'light' : 'dark');
  applyTheme();
  sync.changed();
}

// ---------- Spaces ----------

export function openSpaces() {
  const current = currentSpace();
  const rows = state.spaces
    .map((s) => {
      const n = state.transactions.filter((t) => t.spaceId === s.id).length;
      return `<button class="choice${s.id === current?.id ? ' on' : ''}" data-space="${esc(s.id)}">
        <span class="sw"></span><span class="choice-main"><b>${esc(s.name)}</b><small>${n} payment${n === 1 ? '' : 's'}</small></span>
        ${s.id === current?.id ? icon('check') : ''}</button>`;
    })
    .join('');
  openSheet(
    `<div class="sheet-head"><div><span class="eyebrow">Spaces</span><h2>Switch space</h2></div>
       <button class="icon-btn" data-close aria-label="Close">${icon('x')}</button></div>
     <div class="choices">${rows}</div>`,
    (el) => {
      el.querySelectorAll('[data-space]').forEach((b) =>
        b.addEventListener('click', async () => {
          await setSetting('current_space', b.dataset.space);
          state.openTx = null;
          closeSheet();
          render();
          sync.changed();
        }),
      );
    },
  );
}

// ---------- Start ----------

/** Reads every table from the browser into [state]. */
export async function reloadState({ draw = true } = {}) {
  let data = await store.loadAll();
  if (data.transactions.length === 0 && !data.settings.has('setup_done')) {
    await store.putRows(sampleData());
    data = await store.loadAll();
  }
  if (data.categories.length === 0) {
    await store.putRows({ categories: DEFAULT_CATEGORIES });
    data.categories = DEFAULT_CATEGORIES;
  }
  state.transactions = data.transactions;
  state.spaces = data.spaces.sort((a, b) => a.createdAt - b.createdAt);
  state.bankAccounts = data.bankAccounts;
  state.categories = new Map(data.categories.map((c) => [c.id, c]));
  state.settings = data.settings;
  if (!state.spaces.some((s) => s.id === state.settings.get('current_space'))) state.openTx = null;
  if (draw) render();
}

/** 0.2 named two of its own settings without exsylite's "lite_" mark. */
async function renameOldSettings() {
  for (const [old, now] of [['sample_data', 'lite_sample'], ['last_account', 'lite_last_account']]) {
    if (!state.settings.has(old)) continue;
    await store.setSetting(now, state.settings.get(old));
    state.settings.set(now, state.settings.get(old));
    await store.deleteSettings([old]);
    state.settings.delete(old);
  }
}

async function start() {
  const back = google.takeReturn();
  await reloadState({ draw: false });
  await renameOldSettings();

  applyTheme();
  drawDock();
  render();
  // Only the page under the sheets is redrawn, so an open sheet stays as it is.
  sync.onStatus(() => render());
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      render(); // a new day while it was open: the numbers move on
      if (sync.isDirty() && google.token()) sync.backUpNow();
    } else if (sync.isDirty() && google.token()) {
      sync.backUpNow();
    }
  });

  if (back) await sync.handleReturn(back);
  else if (sync.isDirty() && google.token()) sync.backUpNow();
}

// Keep the app on the phone so it opens offline (not for the checks on 127.0.0.1).
if ('serviceWorker' in navigator && location.hostname !== '127.0.0.1' && !location.search.includes('nosw')) {
  const hadOne = Boolean(navigator.serviceWorker.controller);
  let updated = false;
  navigator.serviceWorker.register('sw.js').catch((e) => console.warn('No offline copy:', e));
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    // A newer exsylite arrived: use it the next time the app comes back to the front.
    if (hadOne) updated = true;
  });
  document.addEventListener('visibilitychange', () => {
    if (updated && document.visibilityState === 'visible' && !document.getElementById('sheet-root').firstChild) location.reload();
  });
}

start().catch((e) => {
  console.error(e);
  view.innerHTML = `<div class="fail"><h2>exsylite couldn't open</h2><p>${esc(e.message ?? e)}</p>
    <button class="btn-primary" onclick="location.reload()">Try again</button></div>`;
});

export { toast };
