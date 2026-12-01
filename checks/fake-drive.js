// A stand-in for Google and Drive, for checking sign-in and backups on the
// Mac without a real account. Only used at 127.0.0.1 with ?fake in the
// address (see google.js); never on the live site. Starts with the real
// locked exsy file in checks/vectors (spare code K7Q2M-4XD9P-LB3TF-8WNVR-Q2JHC).
// Files live in localStorage under "fake-drive".

import { toBase64, fromBase64 } from '../app/js/backup.js';

const KEY = 'fake-drive';
const load = () => JSON.parse(localStorage.getItem(KEY) ?? 'null');
const save = (files) => localStorage.setItem(KEY, JSON.stringify(files));

async function files() {
  let f = load();
  if (!f) {
    const bytes = new Uint8Array(await (await fetch('../checks/vectors/locked-exsy.json.gz')).arrayBuffer());
    f = { 'exsy-backup.json.gz': { id: 'file-1', data: toBase64(bytes), modifiedTime: '2026-11-20T10:00:00.000Z' } };
    save(f);
  }
  return f;
}

export function signInHere(state) {
  const scope = 'https://www.googleapis.com/auth/drive.appdata';
  location.replace(`${location.pathname}${location.search}#access_token=fake&expires_in=3600&scope=${encodeURIComponent(scope)}&state=${state}`);
  location.reload();
}

export async function drive(path, { method = 'GET', body } = {}) {
  const f = await files();
  const meta = (name) => ({ id: f[name].id, modifiedTime: f[name].modifiedTime, size: String(fromBase64(f[name].data).length) });
  if (path.startsWith('/about')) return { user: { emailAddress: 'tester@example.com', displayName: 'Test Person' } };
  if (path.startsWith('/files?') && method === 'GET') {
    const name = /name = '([^']+)'/.exec(decodeURIComponent(path.replace(/\+/g, ' ')))[1];
    return { files: f[name] ? [meta(name)] : [] };
  }
  const idMatch = /^\/files\/([^?]+)/.exec(path);
  const nameOf = (id) => Object.keys(f).find((n) => f[n].id === id);
  if (idMatch && method === 'GET') return fromBase64(f[nameOf(decodeURIComponent(idMatch[1]))].data);
  if (idMatch && method === 'PATCH') {
    const name = nameOf(decodeURIComponent(idMatch[1]));
    f[name] = { ...f[name], data: toBase64(new Uint8Array(await new Response(body).arrayBuffer())), modifiedTime: new Date().toISOString() };
    save(f);
    return meta(name);
  }
  if (path.startsWith('/files?uploadType=multipart')) {
    const text = await new Response(body).arrayBuffer();
    const all = new Uint8Array(text);
    const s = new TextDecoder('latin1').decode(all);
    const name = /"name":"([^"]+)"/.exec(s)[1];
    const start = s.indexOf('Content-Type: application/gzip\r\n\r\n') + 'Content-Type: application/gzip\r\n\r\n'.length;
    const end = s.lastIndexOf('\r\n--');
    f[name] = { id: `file-${Object.keys(f).length + 1}`, data: toBase64(all.subarray(start, end)), modifiedTime: new Date().toISOString() };
    save(f);
    return meta(name);
  }
  throw new Error(`fake drive: ${method} ${path}`);
}
