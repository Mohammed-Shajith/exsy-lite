// exsy's nine categories - same ids on every phone and in every backup.

const id = (n) => `00000000-0000-0000-0000-${String(n).padStart(12, '0')}`;

export const DEFAULT_CATEGORIES = [
  ['Food & Dining', '🍔', '#F59E0B'],
  ['Groceries', '🛒', '#10B981'],
  ['Transport', '🚕', '#3B82F6'],
  ['Shopping', '🛍️', '#EC4899'],
  ['Bills & Utilities', '🧾', '#EF4444'],
  ['Entertainment', '🎬', '#8B5CF6'],
  ['Health', '💊', '#14B8A6'],
  ['Transfers', '🔁', '#6B7280'],
  ['Other', '📦', '#9CA3AF'],
].map(([name, icon, color], i) => ({ id: id(i + 1), name, icon, color }));

export const CATEGORY = {
  food: id(1), groceries: id(2), transport: id(3), shopping: id(4), bills: id(5),
  entertainment: id(6), health: id(7), transfers: id(8), other: id(9),
};

/** How exsy shows a category: short label, Lucide icon, gradient slot (1-6). */
const STYLE = {
  'Food & Dining': { label: 'Food', icon: 'utensilsCrossed', tone: 1 },
  Groceries: { label: 'Groceries', icon: 'shoppingCart', tone: 2 },
  Shopping: { label: 'Shopping', icon: 'shoppingBag', tone: 5 },
  'Bills & Utilities': { label: 'Bills', icon: 'receiptText', tone: 3 },
  Transport: { label: 'Transport', icon: 'car', tone: 4 },
  Entertainment: { label: 'Entertainment', icon: 'clapperboard', tone: 6 },
  Health: { label: 'Health', icon: 'heartPulse', tone: 6 },
  Transfers: { label: 'Transfers', icon: 'arrowLeftRight', tone: 4 },
  Other: { label: 'Other', icon: 'sparkles', tone: 3 },
};
const NONE = { label: 'Uncategorized', icon: 'sparkles', tone: 3 };
const MONEY_IN = { label: 'Money in', icon: 'arrowDownLeft', tone: 2 };

export function styleOf(category) {
  if (!category) return NONE;
  return STYLE[category.name] ?? { label: category.name, icon: 'sparkles', tone: 3 };
}

/** The style a payment shows: money in has its own. */
export const styleFor = (t, categories) =>
  t.direction === 'credit' ? MONEY_IN : styleOf(categories.get(t.categoryId));

/** "Groceries are", "Food is". */
export const verbFor = (label) => (['Groceries', 'Bills', 'Transfers'].includes(label) ? 'are' : 'is');
