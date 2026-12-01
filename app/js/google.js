// Google sign-in and the Drive app folder.
//
// Sign-in goes to Google's own page and comes back to exsylite with a short
// access token (about an hour) for exsy's hidden app folder only - the same
// folder and file the exsy app uses (same Google Cloud project). exsylite
// never sees the password. A full-page redirect, not a popup, so it also
// works from the iPhone Home Screen.

import { FILE_NAME } from './backup.js';

// Your own Google OAuth web client ID (Google Cloud console, Drive API enabled).
const CLIENT_ID = 'YOUR_CLIENT_ID.apps.googleusercontent.com';
const SCOPE = 'https://www.googleapis.com/auth/drive.appdata';
const TOKEN = 'exsylite-token';
const PENDING = 'exsylite-signin';
export const SAFETY_COPY = 'exsy-backup-before-exsylite.json.gz';

export class NeedsSignIn extends Error {
  constructor() { super('Google needs you to sign in again'); }
}

const redirectUri = () => location.origin;

// Checks on the Mac only: a stand-in Google and Drive (checks/fake-drive.js).
const FAKE = location.hostname === '127.0.0.1' && new URLSearchParams(location.search).has('fake');
const fake = FAKE ? import('../../checks/fake-drive.js') : null;

function readJson(key, storage = localStorage) {
  try { return JSON.parse(storage.getItem(key) ?? 'null'); } catch { return null; }
}

/** The access token, if there's one that hasn't run out. */
export function token() {
  const t = readJson(TOKEN);
  return t && t.expiresAt > Date.now() + 60_000 ? t.value : null;
}

export function forgetToken() {
  try { localStorage.removeItem(TOKEN); } catch {}
}

/**
 * Off to Google's page. [after] is what to do on the way back ('signin' or
 * 'backup'). With [hint] (the account's email) and [quiet], Google skips its
 * screens when it can.
 */
export function goToGoogle({ after, hint, quiet = false }) {
  const state = crypto.randomUUID?.() ?? String(Math.random()).slice(2);
  try { localStorage.setItem(PENDING, JSON.stringify({ state, after, hint, quiet, at: Date.now() })); } catch {}
  const params = new URLSearchParams({
    client_id: CLIENT_ID,
    redirect_uri: redirectUri(),
    response_type: 'token',
    scope: SCOPE,
    include_granted_scopes: 'true',
    state,
  });
  if (hint) params.set('login_hint', hint);
  if (quiet) params.set('prompt', 'none');
  else if (!hint) params.set('prompt', 'select_account');
  if (fake) return fake.then((f) => f.signInHere(state));
  location.assign(`https://accounts.google.com/o/oauth2/v2/auth?${params}`);
}

/**
 * Back from Google: keeps the token and says what was asked for -
 * { after, hint } - or { after, error } when Google said no; null when this
 * isn't a return from Google.
 */
export function takeReturn() {
  const hash = location.hash.startsWith('#') ? location.hash.slice(1) : '';
  if (!hash.includes('access_token=') && !hash.includes('error=')) return null;
  const p = new URLSearchParams(hash);
  history.replaceState(null, '', location.pathname + location.search);
  const pending = readJson(PENDING);
  try { localStorage.removeItem(PENDING); } catch {}
  if (!pending || pending.state !== p.get('state')) return { after: null, error: 'stale' };
  if (p.get('error')) return { after: pending.after, hint: pending.hint, quiet: pending.quiet, error: p.get('error') };
  const value = p.get('access_token');
  const expiresIn = Number(p.get('expires_in') ?? 3600);
  const granted = (p.get('scope') ?? '').split(' ');
  if (!granted.includes(SCOPE)) return { after: pending.after, error: 'no_drive' };
  try { localStorage.setItem(TOKEN, JSON.stringify({ value, expiresAt: Date.now() + expiresIn * 1000 })); } catch {}
  return { after: pending.after, hint: pending.hint };
}

// ---------- Drive ----------

async function drive(path, { method = 'GET', body, headers = {}, upload = false, raw = false } = {}) {
  const t = token();
  if (!t) throw new NeedsSignIn();
  if (fake) return (await fake).drive(path, { method, body });
  const base = upload ? 'https://www.googleapis.com/upload/drive/v3' : 'https://www.googleapis.com/drive/v3';
  const res = await fetch(base + path, { method, body, headers: { Authorization: `Bearer ${t}`, ...headers } });
  if (res.status === 401) {
    forgetToken();
    throw new NeedsSignIn();
  }
  if (!res.ok) {
    let why = '';
    try { why = (await res.json()).error?.message ?? ''; } catch {}
    throw new Error(`Google Drive answered ${res.status}${why ? `: ${why}` : ''}`);
  }
  return raw ? new Uint8Array(await res.arrayBuffer()) : res.json();
}

/** Who's signed in: { email, name }. Needs no more than the app folder. */
export async function whoAmI() {
  const r = await drive('/about?fields=user(displayName,emailAddress)');
  return { email: r.user?.emailAddress ?? '', name: r.user?.displayName ?? '' };
}

/** A file in the app folder by name, newest first: { id, modifiedTime, size } or null. */
export async function find(name = FILE_NAME) {
  const q = new URLSearchParams({
    spaces: 'appDataFolder',
    q: `name = '${name}' and trashed = false`,
    fields: 'files(id,modifiedTime,size)',
    orderBy: 'modifiedTime desc',
    pageSize: '5',
  });
  const r = await drive(`/files?${q}`);
  return r.files?.[0] ?? null;
}

export const download = (id) => drive(`/files/${encodeURIComponent(id)}?alt=media`, { raw: true });

/** Puts [bytes] over file [id], or as a new file called [name]. */
export async function upload(bytes, { id, name = FILE_NAME } = {}) {
  const fields = 'id,modifiedTime,size';
  if (id) {
    return drive(`/files/${encodeURIComponent(id)}?uploadType=media&fields=${fields}`, {
      method: 'PATCH', upload: true, body: bytes, headers: { 'Content-Type': 'application/gzip' },
    });
  }
  const boundary = `exsylite${Date.now()}`;
  const meta = JSON.stringify({ name, parents: ['appDataFolder'], mimeType: 'application/gzip' });
  const body = new Blob([
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${meta}\r\n`,
    `--${boundary}\r\nContent-Type: application/gzip\r\n\r\n`,
    bytes,
    `\r\n--${boundary}--`,
  ]);
  return drive(`/files?uploadType=multipart&fields=${fields}`, {
    method: 'POST', upload: true, body, headers: { 'Content-Type': `multipart/related; boundary=${boundary}` },
  });
}
