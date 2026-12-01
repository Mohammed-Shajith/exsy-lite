// How a payment was paid: UPI (and through which app) or cash.
//
// Saved in exsy's own field for it, `appPackage` - the app's Android name,
// as exsy recorded it when it caught a payment - so exsy and exsylite agree
// on GPay, PhonePe and the rest. Cash is the word "cash" there.

import { icon } from './ui.js';
import { esc } from './format.js';

export const CASH = 'cash';

/** The apps you can pick; their badges are in app/icons/apps. */
export const APPS = [
  { pkg: 'com.google.android.apps.nbu.paisa.user', name: 'GPay', icon: 'icons/apps/gpay.png' },
  { pkg: 'money.super.payments', name: 'super.money', icon: 'icons/apps/supermoney.png' },
  { pkg: 'com.phonepe.app', name: 'PhonePe', icon: 'icons/apps/phonepe.png' },
  { pkg: 'com.sbi.lotusintouch', name: 'YONO SBI', icon: 'icons/apps/yono.png' },
];

/** Names of other apps exsy recognised (from exsy's transaction_display.dart). */
const OTHER_NAMES = {
  'net.one97.paytm': 'Paytm', 'in.org.npci.upiapp': 'BHIM', 'com.dreamplug.androidapp': 'CRED',
  'in.amazon.mShop.android.shopping': 'Amazon Pay', 'com.mobikwik_new': 'MobiKwik', 'com.freecharge.android': 'Freecharge',
  'com.nextbillion.groww': 'Groww', 'com.myairtelapp': 'Airtel', 'money.jupiter': 'Jupiter', 'com.naviapp': 'Navi',
  'com.epifi.paisa': 'Fi', 'com.sbi.upi': 'BHIM SBI Pay', 'com.whatsapp': 'WhatsApp',
};

/** What a payment was paid with: { kind: 'cash' | 'app', name, icon? }, or null when not said. */
export function paidWith(pkg) {
  if (!pkg) return null;
  if (pkg === CASH) return { kind: 'cash', name: 'Cash' };
  const app = APPS.find((a) => a.pkg === pkg);
  if (app) return { kind: 'app', ...app };
  return OTHER_NAMES[pkg] ? { kind: 'app', name: OTHER_NAMES[pkg], pkg } : null;
}

/** A small round badge for the corner of a payment's icon. */
export function badge(pkg) {
  const p = paidWith(pkg);
  if (!p) return '';
  if (p.kind === 'cash') return `<span class="pay-badge cash">${icon('wallet')}</span>`;
  return p.icon ? `<span class="pay-badge"><img src="${p.icon}" alt=""></span>` : '';
}

/** "GPay" / "Cash" as a pill for a payment's details. */
export function pill(pkg) {
  const p = paidWith(pkg);
  if (!p) return '';
  if (p.kind === 'cash') return `<span class="pill">${icon('wallet')}Cash</span>`;
  return `<span class="pill">${p.icon ? `<img class="pill-app" src="${p.icon}" alt="">` : icon('smartphone')}${esc(p.name)}</span>`;
}

/**
 * The "Paid by" part of a sheet: a switch between UPI and Cash, and under
 * UPI the app logos to pick from (tap again to say "not this app").
 */
export function payWithField(pkg) {
  const cash = pkg === CASH;
  const tiles = APPS.map(
    (a) => `<button type="button" class="app-tile${a.pkg === pkg ? ' on' : ''}" data-app="${a.pkg}" aria-pressed="${a.pkg === pkg}">
      <img src="${a.icon}" alt=""><span>${esc(a.name)}</span><i class="tile-tick">${icon('check')}</i></button>`,
  ).join('');
  return `<div class="pay-with" data-pay-with>
    <div class="pay-switch">
      <span class="pay-label${cash ? '' : ' on'}">${icon('smartphone')}UPI</span>
      <button type="button" class="switch${cash ? ' cash' : ''}" role="switch" aria-checked="${cash}" aria-label="Paid in cash" data-switch><span></span></button>
      <span class="pay-label${cash ? ' on' : ''}">${icon('wallet')}Cash</span>
    </div>
    <div class="app-tiles${APPS.some((a) => a.pkg === pkg) ? ' picked' : ''}"${cash ? ' hidden' : ''}>${tiles}</div>
  </div>`;
}

/** Wires a payWithField; [onChange](pkg) after every change. Returns a getter. */
export function bindPayWith(root, initial, onChange = () => {}) {
  let pkg = initial ?? null;
  let lastApp = initial && initial !== CASH ? initial : null;
  const box = root.querySelector('[data-pay-with]');
  const sw = box.querySelector('[data-switch]');
  const tiles = box.querySelector('.app-tiles');
  const draw = () => {
    const cash = pkg === CASH;
    sw.classList.toggle('cash', cash);
    sw.setAttribute('aria-checked', String(cash));
    box.querySelectorAll('.pay-label').forEach((l, i) => l.classList.toggle('on', i === (cash ? 1 : 0)));
    tiles.hidden = cash;
    box.querySelectorAll('[data-app]').forEach((t) => {
      t.classList.toggle('on', t.dataset.app === pkg);
      t.setAttribute('aria-pressed', String(t.dataset.app === pkg));
    });
    tiles.classList.toggle('picked', APPS.some((a) => a.pkg === pkg));
    onChange(pkg);
  };
  sw.addEventListener('click', () => {
    pkg = pkg === CASH ? lastApp : CASH;
    draw();
  });
  box.querySelectorAll('.pay-label').forEach((l, i) =>
    l.addEventListener('click', () => {
      pkg = i === 1 ? CASH : lastApp;
      draw();
    }),
  );
  tiles.addEventListener('click', (e) => {
    const t = e.target.closest('[data-app]');
    if (!t) return;
    pkg = pkg === t.dataset.app ? null : t.dataset.app;
    lastApp = pkg;
    draw();
  });
  return () => pkg;
}
