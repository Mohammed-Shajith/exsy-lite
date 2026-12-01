// What Home shows, worked out from one space's payments - the same rules
// as exsy's HomeNumbers (lib/data/transactions/home_numbers.dart).

import { startOfDay, daysBetween } from './format.js';

/** Small changes don't make an insight card (₹50). */
const MIN_CHANGE = 5000;
/** A category needs ₹200 last week before a change against it means anything. */
const MIN_BASELINE = 20000;

export function homeNumbers(transactions, now = new Date()) {
  const today = startOfDay(now);
  const month = new Date(now.getFullYear(), now.getMonth(), 1);
  const lastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const lastWeekStart = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 13);

  let spent = 0, received = 0, count = 0, lastMonthToDate = 0;
  let earliest = null, latestIn = null;
  const week = Array(7).fill(0);
  const weekCounts = Array(7).fill(0);
  const thisWeekByCategory = new Map();
  const lastWeekByCategory = new Map();
  const add = (map, key, v) => map.set(key, (map.get(key) ?? 0) + v);

  for (const t of transactions) {
    const at = new Date(t.occurredAt);
    if (earliest === null || at < earliest) earliest = at;
    const debit = t.direction === 'debit';
    const inMonth = at.getFullYear() === month.getFullYear() && at.getMonth() === month.getMonth();
    if (inMonth) {
      count++;
      if (debit) spent += t.amountPaise;
      else received += t.amountPaise;
    }
    const daysAgo = daysBetween(at, today);

    if (!debit) {
      if (daysAgo >= 0 && daysAgo < 7 && at <= now && (!latestIn || at > new Date(latestIn.occurredAt))) latestIn = t;
      continue;
    }
    if (at.getFullYear() === lastMonth.getFullYear() && at.getMonth() === lastMonth.getMonth() && at.getDate() <= now.getDate()) {
      lastMonthToDate += t.amountPaise;
    }
    if (daysAgo >= 0 && daysAgo < 7) {
      week[6 - daysAgo] += t.amountPaise;
      weekCounts[6 - daysAgo]++;
      if (t.categoryId) add(thisWeekByCategory, t.categoryId, t.amountPaise);
    } else if (daysAgo >= 7 && daysAgo < 14) {
      if (t.categoryId) add(lastWeekByCategory, t.categoryId, t.amountPaise);
    }
  }

  // Last month and last week only count when the records reach back over all of them.
  const hasLastMonth = earliest !== null && earliest <= new Date(lastMonth.getFullYear(), lastMonth.getMonth(), 3);
  const hasLastWeek = earliest !== null && earliest <= lastWeekStart;
  const change = (nowV, before, min) => {
    if (before < min) return null;
    const c = (nowV - before) / before;
    return Math.abs(c) > 9.99 ? null : c;
  };

  const insights = [];
  if (hasLastWeek) {
    let best = null;
    for (const id of new Set([...thisWeekByCategory.keys(), ...lastWeekByCategory.keys()])) {
      const before = lastWeekByCategory.get(id) ?? 0;
      const after = thisWeekByCategory.get(id) ?? 0;
      if (before < MIN_BASELINE || Math.abs(after - before) < MIN_CHANGE) continue;
      if (!best || Math.abs(after - before) > Math.abs(best.thisWeek - best.lastWeek)) {
        best = { kind: 'category', categoryId: id, thisWeek: after, lastWeek: before, change: (after - before) / before };
      }
    }
    if (best) insights.push(best);
  }
  if (latestIn) insights.push({ kind: 'moneyIn', transaction: latestIn });
  if (week.some((v) => v > 0)) {
    let top = 0;
    for (let i = 1; i < 7; i++) if (week[i] > week[top]) top = i;
    insights.push({
      kind: 'biggestDay',
      day: new Date(today.getFullYear(), today.getMonth(), today.getDate() - (6 - top)),
      paise: week[top],
      count: weekCounts[top],
    });
  }

  return {
    month,
    lastMonth,
    dayOfMonth: now.getDate(),
    daysInMonth,
    spent,
    received,
    count,
    dailyAverage: Math.floor(spent / now.getDate()),
    changeVsLastMonth: hasLastMonth ? change(spent, lastMonthToDate, 50000) : null,
    insights,
  };
}
