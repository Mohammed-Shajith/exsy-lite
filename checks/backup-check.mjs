// Checks exsylite's backup code against real exsy backup files.
//
//   node checks/backup-check.mjs [vectors folder]
//
// checks/vectors/ holds files made by exsy's own Dart code (open, locked with
// an exsy code, locked with an own code) and the tables exsy read from them.
// This reads each one and must get the same tables; then it writes
// from-js-open.json.gz and from-js-locked.json.gz for the Dart side to read.

import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import * as b from '../app/js/backup.js';

const here = fileURLToPath(new URL('.', import.meta.url));
const dir = process.argv[2] ?? `${here}vectors`;
const require = createRequire(import.meta.url);
globalThis.self ??= globalThis;
require('../app/vendor/hash-wasm-argon2-4.12.0.min.js');
b.useArgon2(globalThis.hashwasm?.argon2id ?? require('../app/vendor/hash-wasm-argon2-4.12.0.min.js').argon2id);

const EXSY_CODE = 'K7Q2M-4XD9P-LB3TF-8WNVR-Q2JHC';
const OWN_CODE = 'my own spare code 2026';
let failed = 0;
const check = (ok, what) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`);
  if (!ok) failed++;
};
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

const expected = JSON.parse(readFileSync(`${dir}/expected.json`, 'utf8'));

// 1. The open file.
const open = await b.readFile(readFileSync(`${dir}/open.json.gz`));
check(open.kind === 'open', 'open file reads as open');
check(same(open.snapshot.tables, expected), 'open file: every table the same as exsy read it');

// 2. Locked with an exsy-made code - typed loosely, as exsy allows.
const locked = await b.readFile(readFileSync(`${dir}/locked-exsy.json.gz`));
check(locked.kind === 'locked', 'locked file reads as locked');
let t0 = Date.now();
const key = await b.unlockKey(locked.envelope, 'k7q2m 4xd9p lb3tf 8wnvr q2jhc'.replace('0', 'O'));
console.log(`     (Argon2id took ${Date.now() - t0} ms)`);
const fromLocked = await b.openLocked(locked, key);
check(same(fromLocked.tables, expected), 'locked (exsy code): every table the same');

let wrong = false;
try { await b.unlockKey(locked.envelope, 'AAAAA-BBBBB-CCCCC-DDDDD-EEEEE'); } catch (e) { wrong = e instanceof b.WrongSpareCode; }
check(wrong, 'a wrong code is refused');

// 3. Locked with the user's own code.
const own = await b.readFile(readFileSync(`${dir}/locked-own.json.gz`));
const ownKey = await b.unlockKey(own.envelope, `  ${OWN_CODE} `);
check(same((await b.openLocked(own, ownKey)).tables, expected), 'locked (own code): every table the same');
let caseMatters = false;
try { await b.unlockKey(own.envelope, OWN_CODE.toUpperCase()); } catch (e) { caseMatters = e instanceof b.WrongSpareCode; }
check(caseMatters, "an own code must match its case");

// 4. Merging: adds only what's missing, leaves device settings out.
const local = { transactions: [{ ...expected.transactions[0], note: 'changed here' }], settings: [] };
const added = b.mergeInto(local, expected);
check(added === expected.transactions.length - 1, 'merge adds only the missing payments');
check(local.transactions[0].note === 'changed here', "merge keeps this device's version");
check(!local.settings.some((s) => s.key === 'account_email'), 'merge leaves device settings out');

// 5. Files for exsy to read back: one more payment, added here by hand.
const tables = structuredClone(expected);
tables.transactions.push({
  clientId: 'js-1', serverId: null, amountPaise: 3000, direction: 'debit', merchant: 'Tea Kadai',
  categoryId: '00000000-0000-0000-0000-000000000001', source: 'manual', rawText: null,
  occurredAt: Date.UTC(2026, 10, 25, 12, 30), createdAt: Date.UTC(2026, 10, 25, 12, 31),
  synced: false, spaceId: 'sp-1', bankAccountId: null, appPackage: null, note: 'from exsylite',
});
writeFileSync(`${dir}/from-js-open.json.gz`, await b.writeFile(tables));
writeFileSync(`${dir}/from-js-locked.json.gz`, await b.writeFile(tables, { key, envelope: locked.envelope }));
const back = await b.readFile(readFileSync(`${dir}/from-js-locked.json.gz`));
check(same((await b.openLocked(back, key)).tables, tables), 'a file written here opens here');
console.log('     wrote from-js-open.json.gz and from-js-locked.json.gz for exsy to read');

console.log(failed ? `\n${failed} FAILED` : '\nall passed');
process.exit(failed ? 1 : 0);
