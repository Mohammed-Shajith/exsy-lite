// Sample payments for trying exsylite before Google sign-in exists:
// two spaces, three accounts and about six months of payments.
// Marked with the setting "lite_sample"; signing in puts your own records in their place.

import { CATEGORY, DEFAULT_CATEGORIES } from './categories.js';

/** The same random numbers every time, so the sample looks the same. */
function seeded(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const PAYEES = [
  ['Swiggy', CATEGORY.food, 180, 650],
  ['Zomato', CATEGORY.food, 150, 700],
  ['Murugan Idli Shop', CATEGORY.food, 60, 240],
  ['BigBasket', CATEGORY.groceries, 400, 2400],
  ['Reliance Fresh', CATEGORY.groceries, 150, 1200],
  ['Rapido', CATEGORY.transport, 40, 220],
  ['Uber', CATEGORY.transport, 120, 480],
  ['Indian Oil', CATEGORY.transport, 300, 900],
  ['Amazon', CATEGORY.shopping, 250, 3500],
  ['Myntra', CATEGORY.shopping, 600, 2800],
  ['Airtel', CATEGORY.bills, 299, 299],
  ['TNEB', CATEGORY.bills, 600, 1800],
  ['BookMyShow', CATEGORY.entertainment, 180, 650],
  ['Apollo Pharmacy', CATEGORY.health, 90, 900],
  ['Ravi Kumar', CATEGORY.transfers, 200, 2000],
  ['Tea Kadai', CATEGORY.food, 15, 40],
];

export function sampleData(now = new Date()) {
  const random = seeded(25);
  const pick = (n) => Math.floor(random() * n);
  const created = now.getTime();

  const spaces = [
    { id: 'personal', name: 'Personal', createdAt: created },
    { id: 'shop', name: 'Shop', createdAt: created },
  ];
  const bankAccounts = [
    ['sbi', 'SBI', '4421', 'personal'],
    ['hdfc', 'HDFC', '0150', 'personal'],
    ['icici', 'ICICI', '7788', 'shop'],
  ].map(([id, bank, digits, spaceId]) => ({ id, bank, digits, spaceId, pending: false, createdAt: created }));

  const transactions = [];
  let n = 0;
  const row = (fields) => ({
    clientId: `sample-${n++}`,
    serverId: null,
    rawText: null,
    synced: true,
    appPackage: null,
    note: null,
    ...fields,
  });

  for (let day = 0; day < 180; day++) {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() - day);
    const count = 1 + pick(3);
    for (let i = 0; i < count; i++) {
      const [merchant, categoryId, low, high] = PAYEES[pick(PAYEES.length)];
      const rupees = low + pick(high - low + 1);
      const shop = pick(6) === 0;
      let at = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 8 + pick(14), pick(60));
      if (at > now) at = new Date(now.getTime() - (i + 1) * 600000);
      transactions.push(row({
        amountPaise: rupees * 100,
        direction: 'debit',
        merchant,
        categoryId,
        source: pick(4) === 0 ? 'manual' : 'bank_sms',
        occurredAt: at.getTime(),
        createdAt: at.getTime(),
        spaceId: shop ? 'shop' : 'personal',
        bankAccountId: shop ? 'icici' : i % 2 === 0 ? 'sbi' : 'hdfc',
      }));
    }
    if (date.getDate() === 1) {
      const at = new Date(date.getFullYear(), date.getMonth(), 1, 10).getTime();
      transactions.push(row({
        amountPaise: 4500000,
        direction: 'credit',
        merchant: 'Salary',
        categoryId: null,
        source: 'bank_sms',
        occurredAt: at,
        createdAt: at,
        spaceId: 'personal',
        bankAccountId: 'sbi',
      }));
    }
  }

  const settings = [
    ['current_space', 'personal'],
    ['setup_done', '1'],
    ['theme_choice', 'light'],
    ['lite_sample', '1'],
  ].map(([key, value]) => ({ key, value }));

  return { transactions, spaces, bankAccounts, categories: DEFAULT_CATEGORIES, settings };
}
