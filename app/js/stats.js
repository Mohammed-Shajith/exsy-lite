// The rest of exsy's numbers: "At a glance" (day, week, month), spending
// pace, where it went, and one month's figures for Insights - the same
// rules as exsy's HomeNumbers and MonthStats.

import { startOfDay, daysBetween, monthShort, weekday } from './format.js';

const earliestOf = (transactions) =>
  transactions.reduce((min, t) => (min === null || t.occurredAt < min ? t.occurredAt : min), null);

/** A comparison only with enough before it, and not beyond ten times. */
function change(now, before, min) {
  if (before < min) return null;
  const c = (now - before) / before;
  return Math.abs(c) > 9.99 ? null : c;
}

/** A round top for a chart or gauge: 1, 1.5, 2, 2.5, 3, 4, 5, 6 or 8 times a power of ten. */
export function niceMax(value, floor = 1) {
  if (value <= floor) return floor;
  let power = 1;
  while (power * 10 <= value) power *= 10;
  for (const step of [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10]) {
    const top = Math.round(step * power);
    if (top >= value) return top;
  }
  return power * 10;
}

/** Home's chart for 'D' (today in 4-hour blocks), 'W' (7 days) or 'M' (6 months). */
export function glance(transactions, period, now = new Date()) {
  const today = startOfDay(now);
  const earliest = earliestOf(transactions);
  const debits = transactions.filter((t) => t.direction === 'debit');
  const sum = (from, to) =>
    debits.reduce((a, t) => (t.occurredAt >= from && t.occurredAt < to ? a + t.amountPaise : a), 0);
  const day = (offset) => new Date(today.getFullYear(), today.getMonth(), today.getDate() + offset).getTime();

  if (period === 'D') {
    const values = Array(6).fill(0);
    for (const t of debits) if (t.occurredAt >= day(0) && t.occurredAt < day(1)) values[Math.floor(new Date(t.occurredAt).getHours() / 4)] += t.amountPaise;
    const total = values.reduce((a, b) => a + b, 0);
    return {
      labels: ['12a', '4a', '8a', '12p', '4p', '8p'], values, selected: Math.floor(now.getHours() / 4), total,
      unit: 'spent today', compare: 'vs yesterday', suffix: 'now',
      change: earliest !== null && earliest <= day(-1) ? change(total, sum(day(-1), day(0)), 10000) : null,
    };
  }
  if (period === 'W') {
    const values = [], labels = [];
    for (let i = 6; i >= 0; i--) {
      values.push(sum(day(-i), day(-i + 1)));
      labels.push(weekday(new Date(day(-i))).slice(0, 3));
    }
    const total = values.reduce((a, b) => a + b, 0);
    return {
      labels, values, selected: 6, total, unit: 'spent this week', compare: 'vs last week', suffix: 'today',
      change: earliest !== null && earliest <= day(-13) ? change(total, sum(day(-13), day(-6)), 20000) : null,
    };
  }
  const values = [], labels = [];
  for (let i = 5; i >= 0; i--) {
    const m = new Date(now.getFullYear(), now.getMonth() - i, 1);
    values.push(sum(m.getTime(), new Date(m.getFullYear(), m.getMonth() + 1, 1).getTime()));
    labels.push(monthShort(m));
  }
  const last = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const lastToDate = sum(last.getTime(), Math.min(
    new Date(last.getFullYear(), last.getMonth(), now.getDate() + 1).getTime(),
    new Date(now.getFullYear(), now.getMonth(), 1).getTime(),
  ));
  const covers = earliest !== null && earliest <= new Date(last.getFullYear(), last.getMonth(), 3).getTime();
  return {
    labels, values, selected: 5, total: values[5], unit: 'spent this month', compare: `vs ${monthShort(last)} pace`, suffix: 'so far',
    change: covers ? change(values[5], lastToDate, 50000) : null,
  };
}

/** "₹1,073 a day", where the month ends at that pace, and last month's day rate. */
export function pace(transactions, now = new Date()) {
  const month = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
  const last = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const daysInLast = new Date(now.getFullYear(), now.getMonth(), 0).getDate();
  let spent = 0, lastTotal = 0;
  for (const t of transactions) {
    if (t.direction !== 'debit') continue;
    if (t.occurredAt >= month) spent += t.amountPaise;
    else if (t.occurredAt >= last.getTime()) lastTotal += t.amountPaise;
  }
  const earliest = earliestOf(transactions);
  const covers = earliest !== null && earliest <= new Date(last.getFullYear(), last.getMonth(), 3).getTime();
  const daily = Math.floor(spent / now.getDate());
  const lastDaily = covers && lastTotal > 0 ? Math.floor(lastTotal / daysInLast) : null;
  return {
    daily,
    projected: daily * daysInMonth,
    lastDaily,
    lastMonth: last,
    max: niceMax(Math.round(Math.max(daily, lastDaily ?? 0) * 1.4), 50000),
  };
}

/** One month's figures: out, in, against the month before, by category, the biggest payment. */
export function monthStats(transactions, month, now = new Date()) {
  const start = new Date(month.getFullYear(), month.getMonth(), 1);
  const end = new Date(month.getFullYear(), month.getMonth() + 1, 1);
  const prev = new Date(month.getFullYear(), month.getMonth() - 1, 1);
  const current = start.getFullYear() === now.getFullYear() && start.getMonth() === now.getMonth();
  let spent = 0, count = 0, received = 0, previous = 0, biggest = null;
  const byCategory = new Map();
  const countBy = new Map();
  for (const t of transactions) {
    const at = new Date(t.occurredAt);
    const inMonth = t.occurredAt >= start.getTime() && t.occurredAt < end.getTime();
    if (t.direction !== 'debit') {
      if (inMonth) received += t.amountPaise;
      continue;
    }
    if (inMonth) {
      spent += t.amountPaise;
      count++;
      byCategory.set(t.categoryId ?? null, (byCategory.get(t.categoryId ?? null) ?? 0) + t.amountPaise);
      countBy.set(t.categoryId ?? null, (countBy.get(t.categoryId ?? null) ?? 0) + 1);
      if (!biggest || t.amountPaise > biggest.amountPaise) biggest = t;
    } else if (t.occurredAt >= prev.getTime() && t.occurredAt < start.getTime() && (!current || at.getDate() <= now.getDate())) {
      previous += t.amountPaise;
    }
  }
  const earliest = earliestOf(transactions);
  const covers = earliest !== null && earliest <= new Date(prev.getFullYear(), prev.getMonth(), 3).getTime();
  const days = current ? now.getDate() : new Date(start.getFullYear(), start.getMonth() + 1, 0).getDate();
  return {
    month: start,
    spent, count, received,
    previous: covers ? previous : null,
    comparedToDate: current,
    change: covers && previous > 0 ? (spent - previous) / previous : null,
    byCategory: [...byCategory].map(([categoryId, paise]) => ({ categoryId, paise, count: countBy.get(categoryId) })).sort((a, b) => b.paise - a.paise),
    biggest,
    days,
    perDay: days ? Math.floor(spent / days) : 0,
  };
}

/** Where it went: the four biggest categories, or three and the rest together. */
export function ring(byCategory, total) {
  if (total <= 0) return [];
  if (byCategory.length <= 4) return byCategory.map((c) => ({ ...c, fraction: c.paise / total }));
  const rest = byCategory.slice(3).reduce((a, c) => a + c.paise, 0);
  return [
    ...byCategory.slice(0, 3).map((c) => ({ ...c, fraction: c.paise / total })),
    { categoryId: null, paise: rest, fraction: rest / total, others: true },
  ];
}

/** Spending per day of [month], for the calendar: Map(day number → paise). */
export function spendByDay(transactions, month) {
  const out = new Map();
  for (const t of transactions) {
    if (t.direction !== 'debit') continue;
    const at = new Date(t.occurredAt);
    if (at.getFullYear() !== month.getFullYear() || at.getMonth() !== month.getMonth()) continue;
    out.set(at.getDate(), (out.get(at.getDate()) ?? 0) + t.amountPaise);
  }
  return out;
}

export { daysBetween };
