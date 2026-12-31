// The site list lives in the محاضراتي database (table items, settings/start) under Moath's account.
// The database only gives a row to the account that owns it, and new accounts are switched off.
const URL_ = 'https://frxmcluxpsodngngkfop.supabase.co', KEY = 'sb_publishable_XIJIxxKrw6_FrFANt6eCFQ_NlvlDwV0';
const SESSION = 'sb-frxmcluxpsodngngkfop-auth-token';
const CACHE = 'moath-space-cache';
const ROW = { col: 'settings', id: 'start' };
const fail = (status, code) => Object.assign(new Error(code), { status });
const json = (text) => { try { return JSON.parse(text); } catch { return null; } };
let sb;

export async function client() {
  if (!window.supabase) {
    await new Promise((ok, no) => {
      const s = document.createElement('script');
      s.src = new URL('./supabase.js', import.meta.url).href; s.onload = ok; s.onerror = () => { s.remove(); no(fail(0, 'offline')); };
      document.head.append(s);
    });
  }
  return sb ??= window.supabase.createClient(URL_, KEY, { auth: { detectSessionInUrl: false } });
}
async function user() {
  if (!localStorage.getItem(SESSION)) throw fail(401, 'signin');
  const { data, error } = await (await client()).auth.getSession();
  if (error && !navigator.onLine) throw fail(0, 'offline');
  if (!data?.session) {
    // A dropped connection leaves the saved sign-in in place; a refused one removes it.
    throw localStorage.getItem(SESSION) ? fail(0, 'offline') : fail(401, 'signin');
  }
  return data.session.user;
}
const check = ({ data, error, status }) => {
  if (!error) return data;
  throw status === 401 ? fail(401, 'signin') : fail(status, status ? 'server' : 'offline');
};
function keep(uid, sites, version) {
  localStorage.setItem(CACHE, JSON.stringify({ uid, sites, version }));
  return { sites, version };
}

// The last list seen on this device, so a new tab opens at once.
export function quick() {
  const c = json(localStorage.getItem(CACHE)), s = json(localStorage.getItem(SESSION));
  return c && s?.user?.id === c.uid ? { sites: c.sites, version: c.version } : null;
}
export async function load() {
  const { id } = await user();
  const row = check(await sb.from('items').select('data').match({ ...ROW, user_id: id }).maybeSingle());
  return keep(id, row?.data?.sites || [], row?.data?.v || 'new');
}
// Saves only if no other device has saved since `version`.
export async function save(sites, version) {
  const { id } = await user(), v = crypto.randomUUID();
  const change = { data: { sites, v }, updated_at: new Date().toISOString() };
  if (version === 'new') {
    const { error, status } = await sb.from('items').insert({ ...ROW, user_id: id, ...change });
    if (status === 409) throw fail(409, 'conflict');
    check({ error, status });
  } else {
    const rows = check(await sb.from('items').update(change).match({ ...ROW, user_id: id }).eq('data->>v', version).select('id'));
    if (!rows.length) throw fail(409, 'conflict');
  }
  return keep(id, sites, v);
}
export async function signIn(email, password) {
  const { error } = await (await client()).auth.signInWithPassword({ email, password });
  if (error) throw error.status === 400 ? fail(403, 'wrong') : error.status === 429 ? fail(429, 'busy') : fail(0, navigator.onLine ? 'server' : 'offline');
  return load();
}
export async function signOut() {
  localStorage.removeItem(CACHE);
  await (await client()).auth.signOut({ scope: 'local' });
}

// Lists saved before accounts: encrypted in this browser with the old start-page password.
const OLD = ['moath-space', 'moath-space-in'];
const raw = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const vault = (text) => { const v = json(text); return v && [v.salt, v.iv, v.data].every((x) => typeof x === 'string') ? v : null; };
const oldKey = () => new Promise((done) => {
  const open = indexedDB.open('moath-space', 1);
  open.onupgradeneeded = () => open.result.createObjectStore('k');
  open.onerror = () => done(null);
  open.onsuccess = () => {
    try {
      const req = open.result.transaction('k').objectStore('k').get('key');
      req.onsuccess = () => { open.result.close(); done(req.result); };
      req.onerror = () => { open.result.close(); done(null); };
    } catch { open.result.close(); done(null); }
  };
});
async function derive(password, salt) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: raw(salt), iterations: 600000 }, base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
}
export function receive(text) {
  try {
    const list = new TextDecoder().decode(raw(text));
    if (vault(list)) localStorage.setItem('moath-space-in', list);
    return !!vault(list);
  } catch { return false; }
}
export const oldLists = () => OLD.filter((k) => vault(localStorage.getItem(k)));
export async function openOld(name, password) {
  const v = vault(localStorage.getItem(name));
  try {
    const key = password === undefined ? await oldKey() : await derive(password, v.salt);
    return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: raw(v.iv) }, key, raw(v.data))));
  } catch { return null; }
}
// Set aside, not deleted.
export function shelve(name) {
  localStorage.setItem(`${name}-old`, localStorage.getItem(name));
  localStorage.removeItem(name);
}
