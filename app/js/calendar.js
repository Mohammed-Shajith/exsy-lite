// The spending calendar, from the hero card's calendar button: a month of
// days, Monday first, each with what went out; tap a day for its payments.

import { openSheet, closeSheet } from './sheet.js';
import { icon } from './ui.js';
import { spaceTransactions, openPage } from './main.js';
import { spendByDay } from './stats.js';
import * as f from './format.js';

export function openCalendar() {
  const now = new Date();
  let month = new Date(now.getFullYear(), now.getMonth(), 1);

  const draw = (el) => {
    const byDay = spendByDay(spaceTransactions(), month);
    const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
    const lead = (month.getDay() + 6) % 7; // Monday first
    const top = Math.max(...byDay.values(), 1);
    const total = [...byDay.values()].reduce((a, b) => a + b, 0);
    const isThisMonth = month.getFullYear() === now.getFullYear() && month.getMonth() === now.getMonth();
    let cells = '<span></span>'.repeat(lead);
    for (let d = 1; d <= days; d++) {
      const v = byDay.get(d) ?? 0;
      const future = isThisMonth && d > now.getDate();
      const level = v ? Math.ceil((v / top) * 3) : 0;
      cells += `<button class="cal-day lv${level}${isThisMonth && d === now.getDate() ? ' today' : ''}" data-day="${d}"${future ? ' disabled' : ''}>
        <b>${d}</b><small>${v ? f.short(v) : ''}</small></button>`;
    }
    el.querySelector('[data-cal]').innerHTML = `
      <div class="cal-head">
        <button class="icon-btn" data-step="-1" aria-label="Month before">${icon('chevronLeft')}</button>
        <div><b>${f.monthName(month)} ${month.getFullYear()}</b><small>${f.rupees(total)} out</small></div>
        <button class="icon-btn" data-step="1" aria-label="Month after"${isThisMonth ? ' disabled' : ''}>${icon('chevronRight')}</button>
      </div>
      <div class="cal-week">${['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d) => `<span>${d}</span>`).join('')}</div>
      <div class="cal-grid">${cells}</div>`;
  };

  openSheet(
    `<div class="sheet-head"><div><span class="eyebrow">Spending calendar</span><h2>Day by day</h2></div>
      <button class="icon-btn" data-close aria-label="Close">${icon('x')}</button></div>
     <div data-cal></div>`,
    (el) => {
      draw(el);
      el.addEventListener('click', (e) => {
        const step = e.target.closest('[data-step]');
        if (step && !step.disabled) {
          month = new Date(month.getFullYear(), month.getMonth() + Number(step.dataset.step), 1);
          return draw(el);
        }
        const day = e.target.closest('[data-day]');
        if (day && !day.disabled) {
          closeSheet();
          openPage({ page: 'month', month: month.getTime(), day: Number(day.dataset.day), all: true });
        }
      });
    },
  );
}
