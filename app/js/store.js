// The records, kept in the browser (IndexedDB). Tables and field names are
// the same as exsy's backup file (BackupSnapshot in the exsy app), with
// dates as milliseconds - so the Drive backup can be read and written
// as it is.

// 0.1 (Flutter) kept its sample data in a database called "exsylite", with
// other tables - so the records live under their own name.
const DB_NAME = 'exsylite-records';
const OLD_DB = 'exsylite';

/** The backup's tables (exsy's names), and "keys": exsy's lock key per Google account. */
export const RECORD_TABLES = ['transactions', 'spaces', 'bankAccounts', 'categories', 'merchantAliases', 'upiAppAccounts', 'settings'];
export const TABLES = [...RECORD_TABLES, 'keys'];
const KEYS = {
  transactions: 'clientId',
  spaces: 'id',
  bankAccounts: 'id',
  categories: 'id',
  merchantAliases: 'rawMerchant',
  upiAppAccounts: 'packageName',
  settings: 'key',
  keys: 'email',
};

let dbPromise;

function openAt(version) {
  return new Promise((resolve, reject) => {
    const req = version ? indexedDB.open(DB_NAME, version) : indexedDB.open(DB_NAME);
    req.onupgradeneeded = () => {
      const db = req.result;
      for (const t of TABLES) {
        if (!db.objectStoreNames.contains(t)) db.createObjectStore(t, { keyPath: KEYS[t] });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
    req.onblocked = () => reject(new Error('exsylite is open in another tab - close it and reload'));
  });
}

/** Opens the records; if a table is missing, adds it (one version up). */
async function openChecked() {
  let db = await openAt();
  if (TABLES.some((t) => !db.objectStoreNames.contains(t))) {
    const next = db.version + 1;
    db.close();
    db = await openAt(next);
  }
  db.onversionchange = () => db.close();
  // 0.1's sample data, no longer used.
  try { indexedDB.deleteDatabase(OLD_DB); } catch {}
  return db;
}

function open() {
  dbPromise ??= openChecked();
  return dbPromise;
}

function done(tx) {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error ?? new Error('Saving was cancelled'));
  });
}

/** Every record table, read at once: { transactions: [...], ..., settings: Map } */
export async function loadAll() {
  const out = await loadRows();
  out.settings = new Map(out.settings.map((s) => [s.key, s.value]));
  return out;
}

/** Every record table as rows, the way the backup holds them. */
export async function loadRows() {
  const db = await open();
  const tx = db.transaction(RECORD_TABLES, 'readonly');
  const out = {};
  await Promise.all(
    RECORD_TABLES.map(
      (t) =>
        new Promise((resolve, reject) => {
          const req = tx.objectStore(t).getAll();
          req.onsuccess = () => resolve((out[t] = req.result));
          req.onerror = () => reject(req.error);
        }),
    ),
  );
  return out;
}

/** Swaps every record table for [byTable]'s rows (a restore onto sample data),
 *  keeping the settings named in [keepSettings]. */
export async function replaceRecords(byTable, keepSettings = []) {
  const db = await open();
  const tx = db.transaction(RECORD_TABLES, 'readwrite');
  const kept = await new Promise((resolve, reject) => {
    const req = tx.objectStore('settings').getAll();
    req.onsuccess = () => resolve(req.result.filter((s) => keepSettings.includes(s.key)));
    req.onerror = () => reject(req.error);
  });
  for (const t of RECORD_TABLES) {
    const store = tx.objectStore(t);
    store.clear();
    for (const row of byTable[t] ?? []) store.put(row);
  }
  for (const s of kept) tx.objectStore('settings').put(s);
  return done(tx);
}

export async function deleteSettings(keys) {
  const db = await open();
  const tx = db.transaction(['settings'], 'readwrite');
  for (const k of keys) tx.objectStore('settings').delete(k);
  return done(tx);
}

/** exsy's lock key for a Google account (a CryptoKey that can't be read out). */
export async function readKey(email) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const req = db.transaction(['keys'], 'readonly').objectStore('keys').get(email.toLowerCase());
    req.onsuccess = () => resolve(req.result ?? null);
    req.onerror = () => reject(req.error);
  });
}

export async function deleteKey(email) {
  const db = await open();
  const tx = db.transaction(['keys'], 'readwrite');
  tx.objectStore('keys').delete(email.toLowerCase());
  return done(tx);
}

/** The spare code itself is never kept - only the key it opened. */
export const writeKey = (email, key) => put('keys', { email: email.toLowerCase(), key });

/** Writes rows into tables in one go: { transactions: [...], settings: [...] } */
export async function putRows(byTable) {
  const db = await open();
  const names = Object.keys(byTable);
  const tx = db.transaction(names, 'readwrite');
  for (const t of names) {
    const store = tx.objectStore(t);
    for (const row of byTable[t]) store.put(row);
  }
  return done(tx);
}

export const put = (table, row) => putRows({ [table]: [row] });

export const setSetting = (key, value) => put('settings', { key, value: String(value) });
