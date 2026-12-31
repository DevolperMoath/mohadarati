// GitHub Pages has no server, so the list never leaves this browser.
// It is kept encrypted with the password (PBKDF2 + AES-GCM). Opening this page anywhere else shows nothing.
const CODE_HASH = '3e605dc855043631ca8e1db9cc4046d4322e24432f364cd43b79f497861db3ca';
const KEY = 'moath-space';
const ROUNDS = 600000;
const enc = new TextEncoder(), dec = new TextDecoder();
const b64 = (buf) => btoa(Array.from(new Uint8Array(buf), (c) => String.fromCharCode(c)).join('')).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const raw = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const fail = (status, code) => Object.assign(new Error(code), { status });
let incoming = null;

// The unlocked key stays in this browser until sign-out. It can be used but not exported.
function keys(mode, run) {
  return new Promise((done, bad) => {
    const open = indexedDB.open(KEY, 1);
    open.onupgradeneeded = () => open.result.createObjectStore('k');
    open.onerror = () => bad(open.error);
    open.onsuccess = () => {
      const tx = open.result.transaction('k', mode), req = run(tx.objectStore('k'));
      tx.oncomplete = () => { open.result.close(); done(req.result); };
      tx.onerror = tx.onabort = () => bad(tx.error);
    };
  });
}
const keep = (key) => keys('readwrite', (s) => s.put(key, 'key'));
const kept = () => keys('readonly', (s) => s.get('key'));
const forget = () => keys('readwrite', (s) => s.delete('key'));

function parse(text) {
  try {
    const v = JSON.parse(text);
    return v && [v.salt, v.iv, v.data, v.id].every((x) => typeof x === 'string') ? v : null;
  } catch { return null; }
}
const stored = () => parse(localStorage.getItem(KEY));

async function derive(password, salt) {
  const base = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: raw(salt), iterations: ROUNDS }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
async function unlock(v, key) {
  try { return JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: raw(v.iv) }, key, raw(v.data)))); } catch { return null; }
}
async function lock(sites, key, salt) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(JSON.stringify(sites)));
  const v = { salt, iv: b64(iv), data: b64(data), id: b64(crypto.getRandomValues(new Uint8Array(9))) };
  localStorage.setItem(KEY, JSON.stringify(v));
  return { sites, version: v.id };
}
async function fresh(password, sites) {
  if (password.length < 10) throw fail(400, 'password');
  const salt = b64(crypto.getRandomValues(new Uint8Array(16)));
  const key = await derive(password, salt);
  const out = await lock(sites, key, salt);
  await keep(key);
  return out;
}

export function receive(text) {
  try { incoming = parse(dec.decode(raw(text))); } catch { incoming = null; }
  return !!incoming;
}

export async function api(body = {}) {
  const v = stored();
  if (body.do === 'setup') {
    if (v) throw fail(409, 'done');
    if (b2h(await crypto.subtle.digest('SHA-256', enc.encode(body.code))) !== CODE_HASH) throw fail(403, 'code');
    navigator.storage?.persist?.();
    return fresh(body.password, []);
  }
  if (body.do === 'signin') {
    const from = incoming || v;
    if (!from) throw fail(403, 'wrong');
    const key = await derive(body.password, from.salt), sites = await unlock(from, key);
    if (!sites) throw fail(403, 'wrong');
    await keep(key);
    if (incoming) { localStorage.setItem(KEY, JSON.stringify(from)); incoming = null; navigator.storage?.persist?.(); }
    return { sites, version: from.id };
  }
  if (body.do === 'signout') { await forget(); return {}; }
  if (incoming) throw fail(401, v ? 'replace' : 'move');
  if (!v) throw fail(401, 'setup');
  const key = await kept(), sites = key && await unlock(v, key);
  if (!sites) throw fail(401, 'signin');
  if (body.do === 'save') {
    if (body.version !== v.id) throw fail(409, 'conflict');
    return lock(body.sites, key, v.salt);
  }
  if (body.do === 'password') {
    if (!(await unlock(v, await derive(body.old, v.salt)))) throw fail(403, 'wrong');
    return fresh(body.password, sites);
  }
  if (body.do === 'move') return { text: b64(enc.encode(JSON.stringify(v))) };
  return { sites, version: v.id };
}
const b2h = (buf) => Array.from(new Uint8Array(buf), (c) => c.toString(16).padStart(2, '0')).join('');
