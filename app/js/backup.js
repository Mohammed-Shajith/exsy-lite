// exsy's Drive backup file, read and written exactly as the exsy app does
// (lib/data/backup/backup_snapshot.dart and backup_lock.dart):
//
//   open ("Google's lock"):  gzip(JSON {app:"exsy", format:1, exportedAt, tables})
//   locked ("exsy's lock"):  gzip(JSON {app:"exsy", format:2, lock:"exsy", exportedAt,
//                              envelope, payload: {nonce, data, mac}})
//     payload = AES-256-GCM(data key, the open file's bytes)
//     envelope = the data key, AES-256-GCM sealed with Argon2id(spare code)
//
// No browser or app state here, so it runs the same in Node for checks.

export const FILE_NAME = 'exsy-backup.json.gz';
export const FORMAT_OPEN = 1;
export const FORMAT_LOCKED = 2;

/** Each table and the field that names a row. */
export const BACKUP_TABLES = {
  transactions: 'clientId',
  spaces: 'id',
  bankAccounts: 'id',
  categories: 'id',
  merchantAliases: 'rawMerchant',
  upiAppAccounts: 'packageName',
  settings: 'key',
};

/** Settings about one device's sign-in and backups - never backed up (as exsy),
 *  plus exsylite's own ("lite_"). */
export const isDeviceSetting = (key) =>
  key.startsWith('account_') || key.startsWith('backup_') || key.startsWith('lite_');

export class WrongSpareCode extends Error {
  constructor() { super("That spare code didn't open the backup"); }
}
export class NotABackup extends Error {}

// ---------- bytes ----------

async function pipe(bytes, stream) {
  const out = new Response(new Blob([bytes]).stream().pipeThrough(stream));
  return new Uint8Array(await out.arrayBuffer());
}
export const gzip = (bytes) => pipe(bytes, new CompressionStream('gzip'));
export async function gunzip(bytes) {
  // Already unpacked on the way (a server that sent it compressed)?
  if (!(bytes[0] === 0x1f && bytes[1] === 0x8b)) return bytes;
  return pipe(bytes, new DecompressionStream('gzip'));
}
const utf8 = new TextEncoder();
const fromUtf8 = new TextDecoder();

export function toBase64(bytes) {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}
export const fromBase64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

// ---------- files ----------

async function parseJson(bytes) {
  let map;
  try {
    map = JSON.parse(fromUtf8.decode(await gunzip(bytes)));
  } catch (e) {
    throw new NotABackup(`Not an exsy backup: ${e.message}`);
  }
  if (!map || typeof map !== 'object' || map.app !== 'exsy') throw new NotABackup('Not an exsy backup');
  return map;
}

function snapshotFrom(map) {
  if (typeof map.format !== 'number' || map.format > FORMAT_OPEN) {
    throw new NotABackup(`Made by a newer exsy (format ${map.format})`);
  }
  return { exportedAt: map.exportedAt, tables: map.tables ?? {} };
}

/** A backup file from Drive: { kind: 'open', snapshot } or { kind: 'locked', envelope, payload }. */
export async function readFile(bytes) {
  const map = await parseJson(bytes);
  if (map.lock == null) return { kind: 'open', snapshot: snapshotFrom(map) };
  if (map.lock !== 'exsy' || typeof map.format !== 'number' || map.format > FORMAT_LOCKED) {
    throw new NotABackup(`Locked in a way exsylite can't open (format ${map.format})`);
  }
  return { kind: 'locked', envelope: map.envelope, payload: map.payload };
}

/** The open file's bytes for these tables (exsy's BackupSnapshot.encode). */
export function encodeSnapshot(tables, exportedAt = new Date()) {
  return gzip(utf8.encode(JSON.stringify({
    app: 'exsy',
    format: FORMAT_OPEN,
    exportedAt: exportedAt.toISOString(),
    tables,
  })));
}

/** The file to upload: open, or - with the data key and envelope - locked. */
export async function writeFile(tables, { key, envelope } = {}) {
  const exportedAt = new Date();
  const plain = await encodeSnapshot(tables, exportedAt);
  if (!key || !envelope) return plain;
  return gzip(utf8.encode(JSON.stringify({
    app: 'exsy',
    format: FORMAT_LOCKED,
    lock: 'exsy',
    exportedAt: exportedAt.toISOString(),
    envelope,
    payload: await seal(key, plain),
  })));
}

/** A locked file's records, with its data key. Throws WrongSpareCode for another key. */
export async function openLocked(file, key) {
  const plain = await unseal(key, file.payload);
  const map = await parseJson(plain);
  return snapshotFrom(map);
}

// ---------- exsy's own lock ----------

let argon2id;
/** Argon2id from hash-wasm: Node passes it in; the page loads it when first needed. */
export function useArgon2(fn) { argon2id = fn; }

/** How a code is matched: exsy's ignoring case, spaces and dashes, O as 0, I and L as 1;
 *  the user's own as typed, but for the ends. */
export function normalizeCode(code, kind) {
  if (kind === 'own') return code.trim();
  return code.toUpperCase().replace(/[\s-]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1');
}

async function codeKey(code, envelope) {
  if (!argon2id) throw new Error('Argon2 is not loaded');
  const raw = await argon2id({
    password: utf8.encode(normalizeCode(code, envelope.kind)),
    salt: fromBase64(envelope.salt),
    parallelism: envelope.parallelism,
    iterations: envelope.iterations,
    memorySize: envelope.memory,
    hashLength: 32,
    outputType: 'binary',
  });
  return crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt']);
}

async function decrypt(key, nonce, data, mac) {
  const joined = new Uint8Array(data.length + mac.length);
  joined.set(data);
  joined.set(mac, data.length);
  try {
    return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: nonce }, key, joined));
  } catch {
    throw new WrongSpareCode();
  }
}

/** The backup's data key, if [code] is the spare code it was locked with. */
export async function unlockKey(envelope, code) {
  const raw = await decrypt(
    await codeKey(code, envelope),
    fromBase64(envelope.nonce),
    fromBase64(envelope.key),
    fromBase64(envelope.mac),
  );
  return crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);
}

async function seal(key, plain) {
  const nonce = crypto.getRandomValues(new Uint8Array(12));
  const sealed = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, key, plain));
  return {
    nonce: toBase64(nonce),
    data: toBase64(sealed.subarray(0, sealed.length - 16)),
    mac: toBase64(sealed.subarray(sealed.length - 16)),
  };
}

const unseal = (key, sealed) =>
  decrypt(key, fromBase64(sealed.nonce), fromBase64(sealed.data), fromBase64(sealed.mac));

// ---------- merging ----------

/** Adds what [from] has and [into] doesn't - nothing on either side is lost
 *  (exsy's restore onto a phone that has records). Returns how many rows came in. */
export function mergeInto(into, from) {
  let added = 0;
  for (const [table, keyField] of Object.entries(BACKUP_TABLES)) {
    const rows = from[table] ?? [];
    const have = new Set((into[table] ?? []).map((r) => r[keyField]));
    into[table] ??= [];
    for (const row of rows) {
      if (table === 'settings' && isDeviceSetting(row.key)) continue;
      if (have.has(row[keyField])) continue;
      into[table].push(row);
      have.add(row[keyField]);
      if (table === 'transactions') added++;
    }
  }
  return added;
}
