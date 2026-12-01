// Edit details: category, account and note on any payment. The payee's
// name stays as exsy recorded it, unless it had none or was added by hand;
// amount and time can change only on payments added by hand. Nothing is
// ever deleted (exsy's rule: records stay as recorded).

import { openSheet, closeSheet } from './sheet.js';
import { DEFAULT_CATEGORIES, styleOf } from './categories.js';
import { icon, toast } from './ui.js';
import { state, updateTransaction } from './main.js';
import { esc } from './format.js';
import { displayName } from './txlist.js';
import { payWithField, bindPayWith, CASH } from './apps.js';

const pad = (n) => String(n).padStart(2, '0');
const localInput = (d) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;

export function openEditSheet(t) {
  const manual = t.source === 'manual';
  const nameEditable = manual || !t.merchant;
  const out = t.direction === 'debit';
  let categoryId = t.categoryId;
  const accounts = state.bankAccounts.filter((a) => a.spaceId === t.spaceId || a.id === t.bankAccountId);
  const chips = DEFAULT_CATEGORIES.map((c) => {
    const s = styleOf(c);
    return `<button type="button" class="cat-chip${c.id === categoryId ? ' on' : ''}" data-cat="${c.id}">${icon(s.icon)}${s.label}</button>`;
  }).join('');

  openSheet(
    `<form class="add" novalidate autocomplete="off">
      <div class="sheet-head">
        <div><span class="eyebrow">${out ? 'Money out' : 'Money in'} · ${esc(manual ? 'added by hand' : 'recorded by exsy')}</span><h2>Edit details</h2></div>
        <button type="button" class="icon-btn" data-close aria-label="Close">${icon('x')}</button>
      </div>
      ${nameEditable
        ? `<label class="field"><span>${out ? 'Merchant' : 'From'}</span><input name="merchant" type="text" autocapitalize="words" value="${esc(t.merchant ?? '')}" placeholder="${out ? 'Where did you spend?' : 'Who sent it?'}"></label>`
        : `<div class="field"><span>${out ? 'Merchant' : 'From'}</span><div class="readonly">${esc(displayName(t))}<small>As exsy recorded it</small></div></div>`}
      ${manual ? `<div class="field"><span>Paid by</span>${payWithField(t.appPackage)}</div>` : ''}
      ${manual ? `<label class="field"><span>Amount (₹)</span><input name="amount" type="text" inputmode="decimal" value="${t.amountPaise / 100}"></label>
        <label class="field"><span>When</span><input name="when" type="datetime-local" value="${localInput(new Date(t.occurredAt))}"></label>` : ''}
      ${out ? `<div class="field"><span>Category</span><div class="cat-chips">${chips}</div></div>` : ''}
      ${accounts.length ? `<label class="field" data-account-field${t.appPackage === CASH ? ' hidden' : ''}><span>Account</span><select name="account"><option value="">Not given</option>${accounts
        .map((a) => `<option value="${esc(a.id)}"${a.id === t.bankAccountId ? ' selected' : ''}>${esc(a.bank)} ••${esc(a.digits)}</option>`)
        .join('')}</select></label>` : ''}
      <label class="field"><span>Note</span><textarea name="note" rows="2" maxlength="300" placeholder="What was it for?">${esc(t.note ?? '')}</textarea></label>
      <p class="form-error" data-error hidden></p>
      <div class="sheet-fab-row"><button type="submit" class="sheet-fab" aria-label="Save">${icon('check')}</button></div>
    </form>`,
    (el) => {
      const form = el.querySelector('form');
      const error = el.querySelector('[data-error]');
      const accountField = el.querySelector('[data-account-field]');
      const payWith = manual
        ? bindPayWith(el, t.appPackage, (pkg) => {
            if (accountField) accountField.hidden = pkg === CASH;
          })
        : null;
      el.querySelectorAll('.cat-chip').forEach((c) =>
        c.addEventListener('click', () => {
          categoryId = categoryId === c.dataset.cat ? null : c.dataset.cat;
          el.querySelectorAll('.cat-chip').forEach((x) => x.classList.toggle('on', x.dataset.cat === categoryId));
        }),
      );
      form.elements.amount?.addEventListener('input', (e) => {
        let v = e.target.value.replace(/[^\d.]/g, '');
        const [whole, ...rest] = v.split('.');
        v = rest.length ? `${whole}.${rest.join('').slice(0, 2)}` : whole;
        if (v !== e.target.value) e.target.value = v;
      });
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const next = { ...t, synced: false };
        if (nameEditable) next.merchant = form.elements.merchant.value.trim() || null;
        if (manual) {
          const paise = Math.round(parseFloat(form.elements.amount.value || '0') * 100);
          if (!(paise > 0)) {
            error.textContent = 'Enter how much it was.';
            error.hidden = false;
            return;
          }
          next.amountPaise = paise;
          const when = new Date(form.elements.when.value);
          if (!isNaN(when)) next.occurredAt = when.getTime();
        }
        if (out) next.categoryId = categoryId;
        if (payWith) next.appPackage = payWith();
        if (form.elements.account) next.bankAccountId = next.appPackage === CASH ? null : form.elements.account.value || null;
        next.note = form.elements.note.value.trim() || null;
        await updateTransaction(next);
        closeSheet();
        toast('Saved');
      });
    },
  );
}
