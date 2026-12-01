// "Saved", the Dynamic Island way. A web app can't draw in the real Dynamic
// Island (that needs a native app). A black pill appears just under it,
// opens to show what was added with a ticking check, and closes again. If the
// page ever reaches under the status bar (safe-area top of 51+), it starts
// exactly over the island instead; iPhone Home Screen apps don't, with the
// normal status bar.

import { styleFor } from './categories.js';
import { icon } from './ui.js';
import { state } from './main.js';
import { paidWith } from './apps.js';
import * as f from './format.js';

/** The island on iPhone 14 Pro and later: 126 × 37, 11 from the top, centred. */
const ISLAND = { top: 11 };

let el = null;
let timers = [];

/** How far down the page starts drawing: under the status bar (island reachable) or below it. */
function topInset() {
  const probe = document.createElement('div');
  probe.style.cssText = 'position:fixed;top:0;height:env(safe-area-inset-top);visibility:hidden;pointer-events:none';
  document.body.append(probe);
  const h = probe.offsetHeight;
  probe.remove();
  return h;
}

export function islandAdded(t) {
  const s = styleFor(t, state.categories);
  const app = paidWith(t.appPackage);
  const out = t.direction === 'debit';
  const name = t.merchant || (out ? 'Payment' : 'Money in');
  const meta = [s.label, app?.name].filter(Boolean).join(' · ');
  const right = app?.icon ? `<img src="${app.icon}" alt="">` : app?.kind === 'cash' ? icon('wallet') : '';

  timers.forEach(clearTimeout);
  timers = [];
  el?.remove();

  // Under the status bar with room for the island (51+ points): grow out of it.
  // Otherwise: drop from just under the top edge, starting at the island's size.
  const inset = topInset();
  const fromIsland = inset >= 51;
  el = document.createElement('div');
  el.className = `island${fromIsland ? ' at-island' : ''}`;
  el.setAttribute('role', 'status');
  el.style.setProperty('--island-top', `${fromIsland ? ISLAND.top : Math.max(inset, 0) + 6}px`);
  el.innerHTML = `<div class="island-inner">
      <span class="island-ico tone-${s.tone}">${icon(s.icon)}</span>
      <span class="island-text"><b>${out ? '' : '+'}${f.amount(t.amountPaise)} <small>${out ? 'spent' : 'received'}</small></b>
        <span>${f.esc(name)}${meta ? ` · ${f.esc(meta)}` : ''}</span></span>
      ${right ? `<span class="island-app">${right}</span>` : ''}
      <svg class="island-check" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="m7.5 12.3 3 3 6-6.3"/></svg>
    </div>`;
  document.body.append(el);

  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const at = (ms, fn) => timers.push(setTimeout(fn, reduce ? Math.min(ms, 50) : ms));
  // Start as the island, then open up, hold, and go back in.
  requestAnimationFrame(() => requestAnimationFrame(() => el?.classList.add('open')));
  at(260, () => el?.classList.add('show'));
  at(2300, () => el?.classList.remove('show'));
  at(2480, () => el?.classList.remove('open'));
  at(2950, () => el?.classList.add('gone'));
  at(3300, () => {
    el?.remove();
    el = null;
  });
  el.addEventListener('click', () => {
    el.classList.remove('show');
    at(120, () => el?.classList.remove('open'));
  });
}

let switchLabel = null;
/**
 * A small tap you can feel. iPhones don't let web pages vibrate, but Safari
 * (iOS 18 and later) ticks when an iOS-style switch is flipped - so a hidden
 * one is flipped. Elsewhere this does nothing. Call it straight from the tap.
 */
export function haptic() {
  try {
    if (!switchLabel) {
      switchLabel = document.createElement('label');
      switchLabel.setAttribute('aria-hidden', 'true');
      switchLabel.style.cssText = 'position:fixed;width:1px;height:1px;opacity:0;pointer-events:none;overflow:hidden;left:-10px;top:0';
      const box = document.createElement('input');
      box.type = 'checkbox';
      box.setAttribute('switch', '');
      box.tabIndex = -1;
      switchLabel.append(box);
      document.body.append(switchLabel);
    }
    switchLabel.click();
  } catch {}
}
