// The + sheet: add a payment by hand - money out or money in, who, how
// much, category, when, which account, and a note.

import { openSheet, closeSheet } from './sheet.js';
import { DEFAULT_CATEGORIES, styleOf } from './categories.js';
import { icon, toast } from './ui.js';
import { state, currentSpace, addTransaction } from './main.js';
import { esc } from './format.js';
import { payWithField, bindPayWith, CASH } from './apps.js';
import { islandAdded, haptic } from './island.js';

const pad = (n) => String(n).padStart(2, '0');
const localInput = (d) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;

const newId = () =>
  crypto.randomUUID?.() ??
  'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (crypto.getRandomValues(new Uint8Array(1))[0] & 15);
    return (c === 'x' ? r : (r & 3) | 8).toString(16);
  });

/** Payees typed before, most used first - for quick picks. */
function knownPayees(direction) {
  const counts = new Map();
  for (const t of state.transactions) {
    if (t.direction !== direction || !t.merchant) continue;
    counts.set(t.merchant, (counts.get(t.merchant) ?? 0) + 1);
  }
  return [...counts].sort((a, b) => b[1] - a[1]).map(([m]) => m);
}

/** The category this payee was given last time. */
function lastCategoryFor(merchant) {
  const key = merchant.trim().toLowerCase();
  if (!key) return null;
  let best = null;
  for (const t of state.transactions) {
    if (t.direction === 'debit' && t.categoryId && t.merchant?.toLowerCase() === key && (!best || t.occurredAt > best.occurredAt)) best = t;
  }
  return best?.categoryId ?? null;
}

const ONES = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
function below100(n) { return n < 20 ? ONES[n] : `${TENS[Math.floor(n / 10)]}${n % 10 ? `-${ONES[n % 10]}` : ''}`; }
function below1000(n) { return n >= 100 ? `${ONES[Math.floor(n / 100)]} hundred${n % 100 ? ` ${below100(n % 100)}` : ''}` : below100(n); }
/** "Two thousand three hundred rupees" - as UPI apps spell it out under the amount. */
function inWords(rupees) {
  if (rupees === 0) return 'Zero rupees';
  const parts = [];
  const crore = Math.floor(rupees / 1e7), lakh = Math.floor((rupees % 1e7) / 1e5), thousand = Math.floor((rupees % 1e5) / 1000), rest = rupees % 1000;
  if (crore) parts.push(`${below1000(crore)} crore`);
  if (lakh) parts.push(`${below100(lakh)} lakh`);
  if (thousand) parts.push(`${below100(thousand)} thousand`);
  if (rest) parts.push(below1000(rest));
  const s = parts.join(' ');
  return `${s[0].toUpperCase()}${s.slice(1)} rupee${rupees === 1 ? '' : 's'}`;
}

export function openAddSheet() {
  const space = currentSpace();
  const accounts = state.bankAccounts.filter((a) => a.spaceId === space?.id);
  const lastAccount = state.settings.get('lite_last_account');
  // UPI by default, with the app used last already picked.
  const lastApp = state.settings.get('lite_last_app') || null;
  let direction = 'debit';
  let categoryId = null;
  let categoryPicked = false;

  const chips = DEFAULT_CATEGORIES.map((c) => {
    const s = styleOf(c);
    return `<button type="button" class="cat-chip" data-cat="${c.id}">${icon(s.icon)}${s.label}</button>`;
  }).join('');
  const accountOptions = accounts
    .map((a) => `<option value="${esc(a.id)}"${a.id === lastAccount ? ' selected' : ''}>${esc(a.bank)} ••${esc(a.digits)}</option>`)
    .join('');

  const sheet = openSheet(
    `<form class="add" novalidate autocomplete="off">
      <div class="sheet-head">
        <div><span class="eyebrow">New transaction</span><h2 data-title>Add an expense</h2></div>
        <button type="button" class="icon-btn" data-close aria-label="Close">${icon('x')}</button>
      </div>
      <div class="seg wide" role="tablist">
        <button type="button" class="on" data-dir="debit">${icon('arrowUpRight')}Money out</button>
        <button type="button" data-dir="credit">${icon('arrowDownLeft')}Money in</button>
      </div>
      ${payWithField(lastApp)}
      <label class="amount-entry" data-amount-box>
        <span class="cur">₹</span><input name="amount" type="text" inputmode="decimal" enterkeyhint="next" placeholder="0" size="1" aria-label="Amount in rupees">
      </label>
      <p class="amount-words" data-words>Tap to enter the amount</p>
      <label class="field"><span data-who>Paid to</span>
        <input name="merchant" type="text" enterkeyhint="next" autocapitalize="words" spellcheck="false" placeholder="Where did you spend?">
      </label>
      <div class="picks" data-picks></div>
      <div class="field" data-cats><span>Category</span><div class="cat-chips">${chips}</div></div>
      <div class="field-row">
        <label class="field"><span>When</span><input name="when" type="datetime-local" value="${localInput(new Date())}"></label>
        ${accounts.length ? `<label class="field" data-account-field><span>Account</span><select name="account"><option value="">Not given</option>${accountOptions}</select></label>` : ''}
      </div>
      <label class="field"><span>Note</span>
        <textarea name="note" rows="2" maxlength="300" placeholder="What was it for? e.g. Soap and shampoo for Arun"></textarea>
      </label>
      <p class="form-error" data-error hidden></p>
      <p class="saving-to">Saving to ${esc(space?.name ?? 'your records')}</p>
      <div class="sheet-fab-row"><button type="submit" class="sheet-fab" data-submit aria-label="Add expense">${icon('check')}</button></div>
    </form>`,
    (el) => {
      const form = el.querySelector('form');
      const merchant = form.elements.merchant;
      const amountInput = form.elements.amount;
      const picks = el.querySelector('[data-picks]');
      const error = el.querySelector('[data-error]');
      const accountField = el.querySelector('[data-account-field]');
      // Cash doesn't go through a bank account.
      const payWith = bindPayWith(el, lastApp, (pkg) => {
        if (accountField) accountField.hidden = pkg === CASH;
      });

      const setCategory = (id, picked) => {
        categoryId = id;
        if (picked) categoryPicked = true;
        el.querySelectorAll('.cat-chip').forEach((c) => c.classList.toggle('on', c.dataset.cat === id));
      };

      const showPicks = () => {
        const typed = merchant.value.trim().toLowerCase();
        const list = knownPayees(direction)
          .filter((m) => !typed || (m.toLowerCase().includes(typed) && m.toLowerCase() !== typed))
          .slice(0, 6);
        picks.innerHTML = list.map((m) => `<button type="button" class="pick">${esc(m)}</button>`).join('');
      };

      const setDirection = (dir) => {
        direction = dir;
        const out = dir === 'debit';
        el.querySelectorAll('[data-dir]').forEach((b) => b.classList.toggle('on', b.dataset.dir === dir));
        el.querySelector('[data-title]').textContent = out ? 'Add an expense' : 'Add money in';
        el.querySelector('[data-who]').textContent = out ? 'Paid to' : 'From';
        el.querySelector('[data-amount-box]').classList.toggle('in', !out);
        merchant.placeholder = out ? 'Where did you spend?' : 'Who sent it?';
        el.querySelector('[data-cats]').hidden = !out;
        el.querySelector('[data-submit]').setAttribute('aria-label', out ? 'Add expense' : 'Add money in');
        showPicks();
      };

      el.querySelectorAll('[data-dir]').forEach((b) => b.addEventListener('click', () => setDirection(b.dataset.dir)));
      el.querySelectorAll('.cat-chip').forEach((c) =>
        c.addEventListener('click', () => setCategory(categoryId === c.dataset.cat ? null : c.dataset.cat, true)),
      );
      merchant.addEventListener('input', () => {
        showPicks();
        if (!categoryPicked) setCategory(lastCategoryFor(merchant.value), false);
      });
      picks.addEventListener('click', (e) => {
        const b = e.target.closest('.pick');
        if (!b) return;
        merchant.value = b.textContent;
        picks.innerHTML = '';
        if (!categoryPicked) setCategory(lastCategoryFor(merchant.value), false);
        merchant.blur();
      });
      merchant.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') { e.preventDefault(); merchant.blur(); }
      });
      const words = el.querySelector('[data-words]');
      const grow = () => {
        // The big number grows with what's typed, like a UPI app's.
        amountInput.size = Math.max(1, amountInput.value.length || 1);
        const n = amountInput.value.length;
        amountInput.parentElement.style.setProperty('--amount-size', n > 7 ? '44px' : n > 5 ? '52px' : '60px');
      };
      amountInput.addEventListener('input', () => {
        // Digits and one dot, two places at most; shown with commas.
        let v = amountInput.value.replace(/[^\d.]/g, '');
        const [whole, ...rest] = v.split('.');
        const w = whole.replace(/^0+(?=\d)/, '').slice(0, 8);
        const withCommas = w ? Number(w).toLocaleString('en-IN') : '';
        v = rest.length ? `${withCommas || '0'}.${rest.join('').slice(0, 2)}` : withCommas;
        if (v !== amountInput.value) amountInput.value = v;
        const paise = Math.round(parseFloat(v.replace(/,/g, '') || '0') * 100);
        words.textContent = paise > 0 ? inWords(Math.floor(paise / 100)) : 'Tap to enter the amount';
        error.hidden = true;
        grow();
      });
      amountInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') { e.preventDefault(); merchant.focus(); }
      });

      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const paise = Math.round(parseFloat(amountInput.value.replace(/,/g, '') || '0') * 100);
        if (!(paise > 0)) {
          error.textContent = 'Enter how much it was.';
          error.hidden = false;
          amountInput.focus();
          return;
        }
        const when = form.elements.when.value ? new Date(form.elements.when.value) : new Date();
        const paid = payWith();
        const account = paid === CASH ? null : form.elements.account?.value || null;
        const note = form.elements.note.value.trim();
        const now = Date.now();
        const row = {
          clientId: newId(),
          serverId: null,
          amountPaise: paise,
          direction,
          merchant: merchant.value.trim() || null,
          categoryId: direction === 'debit' ? categoryId : null,
          source: 'manual',
          rawText: null,
          occurredAt: isNaN(when) ? now : when.getTime(),
          createdAt: now,
          synced: false,
          spaceId: space?.id ?? null,
          bankAccountId: account,
          appPackage: paid,
          note: note || null,
        };
        // The tick comes with the tap itself (iOS only allows it there).
        haptic();
        await addTransaction(row);
        if (paid && paid !== CASH) {
          state.settings.set('lite_last_app', paid);
          import('./store.js').then((st) => st.setSetting('lite_last_app', paid));
        }
        if (account) {
          state.settings.set('lite_last_account', account);
          import('./store.js').then((s) => s.setSetting('lite_last_account', account));
        }
        closeSheet();
        islandAdded(row);
      });

      showPicks();
      // The number pad waits for a tap on the amount: opening it straight away
      // made iOS push the sheet up and scroll the amount off the screen.
    },
  );
  return sheet;
}
