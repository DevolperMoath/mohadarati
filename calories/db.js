// Everything here lives in the same database table as محاضراتي (items), under its own names:
// cal-log (one row per food or exercise), cal-meal (saved meals), cal-weight, cal-water and cal-steps (one row per day; steps are written by widget.js from Shortcuts and by the fitbit function), cal-burn (calories Fitbit measured, one row per day), cal-fitbit (the Fitbit link), cal-food (saved products and recipes), cal-set (profile).
// نشاطي (../fitness/) uses this file too, for fit-day, fit-sleep and fit-ex (one row per day, written by the fitbit function) and fit-set (its goals).
import { client, signIn as enter } from '../store.js?2';

const BASE = 'https://frxmcluxpsodngngkfop.supabase.co', KEY = 'sb_publishable_XIJIxxKrw6_FrFANt6eCFQ_NlvlDwV0';
const fail = (code) => new Error(code);
let sb, uid;

export async function open() {
  sb = await client();
  const { data } = await sb.auth.getSession();
  if (!data?.session) throw fail(navigator.onLine ? 'signin' : 'offline');
  return uid = data.session.user.id;
}
export async function signIn(mail, pw) { await enter(mail, pw); return open(); }

const check = ({ data, error, status }) => {
  if (!error) return data;
  throw fail(status === 401 ? 'signin' : status ? 'server' : 'offline');
};
async function rows(col, tune = (q) => q) {
  const out = [];
  for (let from = 0; ; from += 1000) {
    const got = check(await tune(sb.from('items').select('id,data').eq('user_id', uid).eq('col', col)).order('id').range(from, from + 999));
    out.push(...got.map((r) => ({ ...r.data, id: r.id })));
    if (got.length < 1000) return out;
  }
}
export const log = (from, to) => rows('cal-log', (q) => q.gte('data->>d', from).lte('data->>d', to));
export const weights = () => rows('cal-weight');
export const water = () => rows('cal-water');
export const steps = () => rows('cal-steps');
export const burn = () => rows('cal-burn');
export const link = async () => (await rows('cal-fitbit'))[0] || null;
export const foods = () => rows('cal-food');
export const meals = () => rows('cal-meal');
export const profile = async () => (await rows('cal-set'))[0] || null;
export const fit = (col, from) => rows(col, (q) => q.gte('id', from));
export const fitSet = async () => (await rows('fit-set'))[0] || null;
export async function put(col, { id, ...data }) {
  check(await sb.from('items').upsert({ user_id: uid, col, id, data, updated_at: new Date().toISOString() }));
}
// All or nothing, for a meal of several foods.
export async function putAll(col, list) {
  check(await sb.from('items').upsert(list.map(({ id, ...data }) => ({ user_id: uid, col, id, data, updated_at: new Date().toISOString() }))));
}
export async function delAll(col, ids) {
  check(await sb.from('items').delete().match({ user_id: uid, col }).in('id', ids));
}
export async function del(col, id) {
  check(await sb.from('items').delete().match({ user_id: uid, col, id }));
}

// Fitbit: start, finish, sync and unlink. Google's keys stay in the function.
export async function fitbit(action, more = {}) {
  const { data: { session } } = await sb.auth.getSession();
  if (!session) throw fail('signin');
  let r;
  try {
    r = await fetch(`${BASE}/functions/v1/fitbit`, {
      method: 'POST', signal: AbortSignal.timeout(45000),
      headers: { 'Content-Type': 'application/json', apikey: KEY, Authorization: `Bearer ${session.access_token}` },
      body: JSON.stringify({ action, ...more }),
    });
  } catch { throw fail(navigator.onLine ? 'band' : 'offline'); }
  const j = await r.json().catch(() => ({}));
  if (r.ok) return j;
  throw fail({ expired: 'bandOld', scope: 'bandScope', denied: 'bandSetup', setup: 'bandSetup', bad_request: 'bandSetup' }[j.error] || (r.status === 404 ? 'bandSetup' : 'band'));
}

// The same two AI functions محاضراتي uses: Gemini first, then the backup.
async function call(fn, prompt, images, ms) {
  const { data: { session } } = await sb.auth.getSession();
  if (!session) throw fail('signin');
  let r;
  try {
    r = await fetch(`${BASE}/functions/v1/${fn}`, {
      method: 'POST', signal: AbortSignal.timeout(ms),
      headers: { 'Content-Type': 'application/json', apikey: KEY, Authorization: `Bearer ${session.access_token}` },
      body: JSON.stringify({ prompt, images }),
    });
  } catch { throw fail(navigator.onLine ? 'ai' : 'offline'); }
  const j = await r.json().catch(() => ({}));
  if (r.status === 429 || j.error === 'rate_limited') throw fail('busy');
  if (!r.ok || !Array.isArray(j.result)) throw fail('ai');
  return j.result;
}
export async function ask(prompt, images = []) {
  try { return await call('ai', prompt, images, 60000); }
  catch (e) {
    if (['offline', 'signin'].includes(e.message)) throw e;
    try { return await call('ai-backup', prompt, images, 145000); } catch { throw e; }
  }
}
