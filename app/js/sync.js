// Your records and your Drive: signing in brings exsy's backup into
// exsylite, and every change goes back up a moment later - the same file
// the exsy app uses, read and merged first so nothing on either side is
// lost (exsy's own rule).

import * as store from './store.js';
import * as google from './google.js';
import * as b from './backup.js';
import { DEFAULT_CATEGORIES } from './categories.js';
import { sampleData } from './sample.js';
import { openSheet, closeSheet } from './sheet.js';
import { icon, toast } from './ui.js';
import { esc } from './format.js';
import { state, reloadState } from './main.js';

// ---------- status, for Settings and the Home chip ----------

export const status = { busy: false, problem: null, needsSignIn: false, offline: false };
const listeners = new Set();
export const onStatus = (fn) => listeners.add(fn);
function setStatus(patch) {
  Object.assign(status, patch);
  for (const fn of listeners) fn(status);
}

const setting = (k) => state.settings.get(k) ?? null;
async function set(k, v) {
  state.settings.set(k, String(v));
  await store.setSetting(k, v);
}
async function unset(...keys) {
  for (const k of keys) state.settings.delete(k);
  await store.deleteSettings(keys);
}

export const signedInEmail = () => setting('account_email');
export const isSample = () =>
  setting('lite_sample') === '1' || state.transactions.some((t) => t.clientId.startsWith('sample-'));
export const isDirty = () => setting('lite_dirty') === '1';

// ---------- exsy's lock ----------

let argon2Loading;
function loadArgon2() {
  argon2Loading ??= new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'vendor/hash-wasm-argon2-4.12.0.min.js';
    s.onload = () => {
      b.useArgon2(globalThis.hashwasm.argon2id);
      resolve();
    };
    s.onerror = () => reject(new Error("Couldn't load the unlock code"));
    document.head.append(s);
  });
  return argon2Loading;
}

/** Asks for the spare code until it opens [file]; null if the user backs out. */
function askSpareCode(file, email) {
  const own = file.envelope.kind === 'own';
  return new Promise((resolve) => {
    let settled = false;
    const finish = (v) => {
      if (settled) return;
      settled = true;
      resolve(v);
    };
    openSheet(
      `<form class="add" novalidate autocomplete="off">
        <div class="sheet-head">
          <div><span class="eyebrow">exsy's own lock</span><h2>Your spare code</h2></div>
          <button type="button" class="icon-btn" data-close aria-label="Close">${icon('x')}</button>
        </div>
        <p class="sheet-text">Your exsy backup is locked with your spare code. Type it to open it here -
          ${own ? 'the code you made, exactly as you typed it.' : "the 25 letters and numbers exsy gave you; spaces and dashes don't matter."}</p>
        <label class="field"><span>Spare code</span>
          <input name="code" type="text" autocapitalize="${own ? 'off' : 'characters'}" autocomplete="off" spellcheck="false" enterkeyhint="go"
            placeholder="${own ? 'Your spare code' : 'XXXXX-XXXXX-XXXXX-XXXXX-XXXXX'}">
        </label>
        <p class="form-error" data-error hidden></p>
        <button type="submit" class="btn-primary" data-submit>Open my backup ${icon('arrowUpRight')}</button>
        <p class="saving-to">For ${esc(email)}. exsylite keeps the opened key in this browser, never the code.</p>
      </form>`,
      (el) => {
        const form = el.querySelector('form');
        const input = form.elements.code;
        const error = el.querySelector('[data-error]');
        const submit = el.querySelector('[data-submit]');
        el.parentElement.querySelectorAll('[data-close]').forEach((c) => c.addEventListener('click', () => finish(null)));
        form.addEventListener('submit', async (e) => {
          e.preventDefault();
          if (!input.value.trim()) return;
          submit.disabled = true;
          submit.textContent = 'Opening…';
          error.hidden = true;
          try {
            await loadArgon2();
            const key = await b.unlockKey(file.envelope, input.value);
            const snapshot = await b.openLocked(file, key);
            await store.writeKey(email, key);
            finish({ key, snapshot });
            closeSheet();
          } catch (err) {
            error.textContent = err instanceof b.WrongSpareCode ? "That code didn't open it. Check it and try again." : err.message;
            error.hidden = false;
            submit.disabled = false;
            submit.innerHTML = `Open my backup ${icon('arrowUpRight')}`;
          }
        });
        input.focus();
      },
    );
  });
}

/** A locked file's records with the key kept for [email], else the spare code. */
async function openWithKey(file, email, { canAsk }) {
  const kept = await store.readKey(email);
  if (kept) {
    try {
      return { key: kept.key, snapshot: await b.openLocked(file, kept.key) };
    } catch (e) {
      if (!(e instanceof b.WrongSpareCode)) throw e;
      // The code was changed elsewhere since.
    }
  }
  if (!canAsk) return null;
  return askSpareCode(file, email);
}

// ---------- signing in ----------

export function signIn() {
  if (!navigator.onLine) return toast("You're offline - sign in once you have a signal");
  google.goToGoogle({ after: 'signin' });
}

/** Back from Google's page. */
export async function handleReturn(ret) {
  if (ret.error) {
    const quietRefused = ret.quiet && /required/.test(ret.error);
    if (quietRefused) return google.goToGoogle({ after: ret.after, hint: ret.hint });
    if (ret.error === 'access_denied') return toast('Sign-in was cancelled');
    if (ret.error === 'no_drive') return toast('exsylite needs Drive access to bring your records - try again and tick it');
    if (ret.error !== 'stale') toast(`Google sign-in didn't finish (${ret.error})`);
    return;
  }
  if (ret.after === 'signin') return finishSignIn();
  if (ret.after === 'backup') return backUpNow({ interactive: false });
}

async function finishSignIn() {
  setStatus({ busy: true, problem: null, needsSignIn: false });
  try {
    const me = await google.whoAmI();
    if (!me.email) throw new Error("Google didn't say which account this is");
    const remote = await google.find();
    if (!remote) {
      await startFresh(me);
      toast('Signed in. No exsy backup yet - your payments will be backed up from now on.');
      await backUpNow({ interactive: false });
      return;
    }
    const bytes = await google.download(remote.id);
    const file = await b.readFile(bytes);
    let snapshot, lock = 'google', envelope = null;
    if (file.kind === 'open') {
      snapshot = file.snapshot;
    } else {
      setStatus({ busy: false });
      const opened = await openWithKey(file, me.email, { canAsk: true });
      if (!opened) {
        google.forgetToken();
        toast('Not signed in - the backup stays locked');
        return;
      }
      setStatus({ busy: true });
      snapshot = opened.snapshot;
      lock = 'exsy';
      envelope = file.envelope;
    }
    const count = await restore(me, snapshot, { remote, lock, envelope });
    toast(`Your exsy records are here - ${count} payments`);
    if (isDirty()) await backUpNow({ interactive: false });
  } catch (e) {
    console.error(e);
    setStatus({ problem: e.message });
    toast(e instanceof google.NeedsSignIn ? 'Google needs you to sign in again' : `Couldn't sign in: ${e.message}`);
  } finally {
    setStatus({ busy: false });
  }
}

async function accountSettings(me, extra = {}) {
  await set('account_email', me.email);
  if (me.name) await set('account_name', me.name);
  for (const [k, v] of Object.entries(extra)) if (v != null) await set(k, v);
}

/** A Google account with no exsy backup: sample payments go, one space to start. */
async function startFresh(me) {
  if (isSample()) {
    await store.replaceRecords(
      {
        categories: DEFAULT_CATEGORIES,
        spaces: [{ id: crypto.randomUUID(), name: 'Personal', createdAt: Date.now() }],
        settings: [{ key: 'setup_done', value: '1' }],
      },
      ['theme_choice'],
    );
  }
  await reloadState();
  await unset('lite_sample', 'sample_data', 'lite_file_id', 'lite_remote_modified', 'lite_envelope');
  await accountSettings(me, { lite_lock: 'google', lite_dirty: '1' });
}

/** Puts the backup's records here: in place of sample data, or merged with records already here. */
async function restore(me, snapshot, { remote, lock, envelope }) {
  const tables = snapshot.tables;
  tables.settings = (tables.settings ?? []).filter((s) => !b.isDeviceSetting(s.key));
  if (!tables.categories?.length) tables.categories = DEFAULT_CATEGORIES;
  let dirty = false;
  if (isSample() || state.transactions.length === 0) {
    await store.replaceRecords(tables, ['theme_choice']);
  } else {
    const rows = await store.loadRows();
    b.mergeInto(rows, tables);
    await store.putRows(rows);
    dirty = true; // the backup should now hold what was here too
  }
  await reloadState();
  await unset('lite_sample', 'sample_data');
  await accountSettings(me, {
    lite_file_id: remote.id,
    lite_remote_modified: remote.modifiedTime,
    lite_backup_at: Date.parse(remote.modifiedTime) || Date.now(),
    lite_backup_count: tables.transactions?.length ?? 0,
    lite_backup_size: remote.size,
    lite_lock: lock,
    lite_envelope: envelope ? JSON.stringify(envelope) : null,
    lite_dirty: dirty ? '1' : null,
  });
  if (!envelope) await unset('lite_envelope');
  return state.transactions.length;
}

// ---------- backing up ----------

let timer;
/** A change was made: back it up in a moment (a burst goes up as one). */
export async function changed() {
  if (!signedInEmail()) return;
  await set('lite_dirty', '1');
  clearTimeout(timer);
  timer = setTimeout(() => backUpNow({ interactive: false }), 2500);
  setStatus({});
}

let running = null;
/**
 * Reads Drive's copy, adds anything new from it, and puts the whole set
 * back. [interactive]: the user tapped, so going to Google's page is fine.
 */
export function backUpNow({ interactive = false } = {}) {
  running ??= backUp(interactive).finally(() => (running = null));
  return running;
}

/** A fetch that never reached Google: no signal. */
const isOffline = (e) => !navigator.onLine || (e instanceof TypeError && /fetch|network|load/i.test(e.message));

// Back online: whatever waited goes up.
window.addEventListener('online', () => {
  setStatus({ offline: false });
  if (isDirty() && google.token()) backUpNow();
});
window.addEventListener('offline', () => setStatus({ offline: true }));

async function backUp(interactive) {
  const email = signedInEmail();
  if (!email) return false;
  if (!navigator.onLine) {
    setStatus({ offline: true });
    return false;
  }
  if (!google.token()) {
    setStatus({ needsSignIn: true });
    if (interactive) google.goToGoogle({ after: 'backup', hint: email, quiet: true });
    return false;
  }
  setStatus({ busy: true, problem: null, needsSignIn: false });
  try {
    const remote = await google.find();
    const rows = await store.loadRows();
    let lock = setting('lite_lock') ?? 'google';
    let envelope = setting('lite_envelope') ? JSON.parse(setting('lite_envelope')) : null;
    let key = null;
    let remoteBytes = null;
    let remoteCount = Number(setting('lite_backup_count') ?? 0);

    // Drive's copy changed since we last saw it (another device): take in what it has.
    if (remote && remote.modifiedTime !== setting('lite_remote_modified')) {
      remoteBytes = await google.download(remote.id);
      const file = await b.readFile(remoteBytes);
      let snapshot;
      if (file.kind === 'locked') {
        const opened = await openWithKey(file, email, { canAsk: interactive });
        if (!opened) throw new Error('Your backup was locked with a new spare code - tap Back up now to type it');
        snapshot = opened.snapshot;
        key = opened.key;
        lock = 'exsy';
        envelope = file.envelope;
      } else {
        snapshot = file.snapshot;
        lock = 'google';
        envelope = null;
      }
      remoteCount = snapshot.tables.transactions?.length ?? 0;
      if (b.mergeInto(rows, snapshot.tables) > 0) {
        await store.putRows(rows);
        await reloadState();
      }
    }

    // Never an empty copy over a backup with payments.
    if ((rows.transactions ?? []).length === 0 && remoteCount > 0) {
      throw new Error(`Not backed up: nothing here, and your backup has ${remoteCount} payments - it's kept as it is`);
    }

    // The first time exsylite writes over exsy's file, the original is kept beside it.
    if (remote && setting('lite_safety_copy') !== '1') {
      if (!(await google.find(google.SAFETY_COPY))) {
        remoteBytes ??= await google.download(remote.id);
        await google.upload(remoteBytes, { name: google.SAFETY_COPY });
      }
      await set('lite_safety_copy', '1');
    }

    if (lock === 'exsy') {
      key ??= (await store.readKey(email))?.key ?? null;
      if (!key || !envelope) throw new Error("exsy's lock is on, but this browser has no key for it - sign in again");
    }
    const tables = { ...rows, settings: rows.settings.filter((s) => !b.isDeviceSetting(s.key)) };
    const bytes = await b.writeFile(tables, lock === 'exsy' ? { key, envelope } : {});
    const saved = await google.upload(bytes, { id: remote?.id });

    await set('lite_file_id', saved.id);
    await set('lite_remote_modified', saved.modifiedTime);
    await set('lite_backup_at', Date.now());
    await set('lite_backup_count', tables.transactions.length);
    await set('lite_backup_size', saved.size ?? bytes.length);
    await set('lite_lock', lock);
    if (envelope) await set('lite_envelope', JSON.stringify(envelope));
    await unset('lite_dirty');
    setStatus({ busy: false, problem: null, needsSignIn: false, offline: false });
    return true;
  } catch (e) {
    console.error(e);
    if (e instanceof google.NeedsSignIn) {
      setStatus({ busy: false, needsSignIn: true });
      if (interactive) google.goToGoogle({ after: 'backup', hint: email, quiet: true });
    } else if (isOffline(e)) {
      setStatus({ busy: false, offline: true, problem: null });
    } else {
      setStatus({ busy: false, problem: e.message });
    }
    return false;
  }
}

// ---------- signing out ----------

/** Backs up, then takes this account's records off this browser (they stay in Drive). */
export async function signOut() {
  const email = signedInEmail();
  if (!email) return;
  if (isDirty()) {
    const ok = await backUpNow({ interactive: false });
    if (!ok) {
      toast(status.needsSignIn ? 'Back up first - tap Back up now' : "Couldn't back up - nothing was removed");
      return false;
    }
  }
  google.forgetToken();
  await store.replaceRecords(sampleData(), ['theme_choice']);
  await store.deleteKey(email);
  await reloadState();
  setStatus({ busy: false, problem: null, needsSignIn: false });
  toast("Signed out - your records are in your Drive");
  return true;
}
