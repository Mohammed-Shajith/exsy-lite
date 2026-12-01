// Money and dates, written the way exsy writes them.

const whole = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });
const exact = new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** "₹4,290" - rounded to the rupee. */
export const rupees = (paise) => '₹' + whole.format(Math.round(paise / 100));

/** "₹189" or "₹189.50" - a single payment, exact but without a bare ".00". */
export const amount = (paise) =>
  '₹' + (paise % 100 === 0 ? whole.format(paise / 100) : exact.format(paise / 100));

/** "−₹80" for money out, "+₹250" for money in. */
export const signed = (t) => (t.direction === 'debit' ? '−' : '+') + amount(t.amountPaise);

/** "4.3k", "1.5k", "980", "1.2L" - short, for small spaces. */
export function short(paise) {
  const r = paise / 100;
  if (r >= 100000) return trim(r / 100000) + 'L';
  if (r >= 1000) return trim(r / 1000) + 'k';
  return whole.format(Math.round(r));
}
const trim = (n) => (n >= 10 ? Math.round(n).toString() : n.toFixed(1).replace(/\.0$/, ''));

/** Just the digits of a rupee figure, for the big hero number: "4,290". */
export const digits = (paise) => whole.format(Math.round(paise / 100));

const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const monthNames = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export const weekday = (d) => dayNames[d.getDay()];
export const monthName = (d) => monthNames[d.getMonth()];
export const monthShort = (d) => monthNames[d.getMonth()].slice(0, 3);

/** "Wednesday, 25 November" */
export const longDate = (d) => `${weekday(d)}, ${d.getDate()} ${monthName(d)}`;

/** Midnight of the day [d] falls on. */
export const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

export const daysBetween = (a, b) => Math.round((startOfDay(b) - startOfDay(a)) / 86400000);

/** "Today", "Yesterday", "Monday" (this week), "26 Sep", "26 Sep 2025". */
export function relativeDay(d, now = new Date()) {
  const ago = daysBetween(d, now);
  if (ago === 0) return 'Today';
  if (ago === 1) return 'Yesterday';
  if (ago > 1 && ago < 7) return weekday(d);
  const s = `${d.getDate()} ${monthShort(d)}`;
  return d.getFullYear() === now.getFullYear() ? s : `${s} ${d.getFullYear()}`;
}

/** "3:05 pm" */
export function time(d) {
  const h = d.getHours();
  const m = String(d.getMinutes()).padStart(2, '0');
  return `${h % 12 || 12}:${m} ${h < 12 ? 'am' : 'pm'}`;
}

/** For text from records going into HTML. */
export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}
