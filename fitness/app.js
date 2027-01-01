// نشاطي: what the Fitbit band records, shown in moath space. The fitbit function brings it from Google and saves it; this page only reads the saved rows.
import * as db from '../calories/db.js?6';
import { lang, setLang } from '../calories/text.js?8';
import { sport, t, why } from './text.js?1';

const $ = (id) => document.getElementById(id), app = $('app'), sheet = $('sheet');
const IN_APP = navigator.userAgent.includes('Nashati/');

function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === 'aria-pressed') { el.setAttribute(k, !!v); continue; }
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k.startsWith('--')) el.style.setProperty(k, v);
    else if (['value', 'disabled', 'hidden'].includes(k)) el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kids.flat().filter((x) => x != null && x !== false));
  return el;
}
function svg(tag, props = {}, ...kids) {
  const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [k, v] of Object.entries(props)) el.setAttribute(k, v);
  el.append(...kids);
  return el;
}
const n0 = (x) => Math.round(x).toLocaleString('en-US'), n1 = (x) => String(Math.round(x * 10) / 10);
// Accepts Arabic digits, the Arabic decimal mark and a thousands comma.
const num = (s) => { const v = parseFloat(String(s).replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[,٬](?=\d{3}\b)/g, '').replace(/[٫,]/g, '.')); return isFinite(v) ? v : NaN; };
const ymd = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const date = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const shift = (s, n) => { const d = date(s); d.setDate(d.getDate() + n); return ymd(d); };
const locale = () => (lang === 'ar' ? 'ar-u-nu-latn-ca-gregory' : 'en-GB');
const fmt = (s, o) => new Intl.DateTimeFormat(locale(), o).format(date(s));
const clock = (iso) => new Intl.DateTimeFormat(locale(), { hour: 'numeric', minute: '2-digit', hour12: true }).format(new Date(iso));
const hour = (n) => new Intl.DateTimeFormat(locale(), { hour: 'numeric', hour12: true }).format(new Date(2026, 0, 1, n));
const span = (min) => { const a = Math.floor(min / 60), b = Math.round(min % 60); return [a && `${a} ${t('h')}`, (b || !a) && `${b} ${t('m')}`].filter(Boolean).join(' '); };
const middle = (list) => { const a = [...list].sort((x, y) => x - y), i = a.length >> 1; return a.length % 2 ? a[i] : (a[i - 1] + a[i]) / 2; };
const mean = (list) => list.reduce((a, x) => a + x, 0) / list.length;
const store = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch { /* private mode */ } return null; };

// Data
let days = new Map(), sleep = new Map(), ex = new Map(), counted = new Map(), goal = { n: 8000, min: 420 }, link = null, ready = false;
let day = ymd(), now = day, view = 'day', shown = 0, busy = false, need = [];
const SINCE = 400;
const byId = (list) => new Map(list.map((x) => [x.id, x]));
async function load() {
  await db.open();
  const from = shift(ymd(), -SINCE);
  const [d, s, e, c, g, k] = await Promise.all([db.fit('fit-day', from), db.fit('fit-sleep', from), db.fit('fit-ex', from), db.fit('cal-steps', from), db.fitSet(), db.link()]);
  days = byId(d); sleep = byId(s); ex = byId(e); counted = byId(c); link = k; ready = true;
  if (g) goal = { n: g.n, min: g.min };
  try { need = JSON.parse(store('fit-need') || '[]'); } catch { need = []; }
}
// سعراتي may hold a higher count, from the phone.
const stepsOn = (d) => Math.max(days.get(d)?.n || 0, counted.get(d)?.n || 0);
const nights = (d) => {
  const list = [...(sleep.get(d)?.list || [])].sort((a, b) => b.asleep - a.asleep);
  const main = list.find((x) => x.main) || list.find((x) => !x.nap) || list[0];
  return { main, naps: list.filter((x) => x !== main).sort((a, b) => a.s.localeCompare(b.s)) };
};
const sleptOn = (d) => (sleep.get(d)?.list || []).reduce((a, x) => a + x.asleep, 0);

let timer;
function toast(text) {
  clearTimeout(timer);
  $('toast').firstElementChild.textContent = text;
  $('toast').hidePopover(); $('toast').showPopover();
  timer = setTimeout(() => $('toast').hidePopover(), 5000);
}

// Band
const WAIT = 'fit-fitbit-state', LAST = 'fit-last';
let code = null;
{
  const q = new URLSearchParams(location.search), state = q.get('state');
  if (state) {
    history.replaceState(null, '', location.pathname);
    // Only a reply to a link started in this browser counts.
    if (state === store(WAIT) && q.get('code')) code = q.get('code');
    store(WAIT, null);
  }
}
async function sync(loud) {
  if (busy || !link || link.dead || (!loud && Date.now() - (Number(store(LAST)) || 0) < 10 * 60e3)) return;
  busy = true; draw();
  try {
    const today = ymd(), got = await db.fitbit('health', { day: today, midnight: date(today).toISOString(), days: days.size < 14 ? 30 : 7 });
    store(LAST, Date.now());
    if (!got.linked) link = null;
    else {
      for (const [id, v] of Object.entries(got.days)) days.set(id, { ...v, id });
      for (const [id, list] of Object.entries(got.sleep)) sleep.set(id, { id, list });
      for (const [id, list] of Object.entries(got.ex)) ex.set(id, { id, list });
      need = got.need; store('fit-need', JSON.stringify(need));
      if (loud) toast(t(got.failed.length ? 'partial' : 'done'));
    }
  } catch (e) {
    console.warn(e);
    if (e.message === 'bandOld') link = { dead: true };
    if (e.message === 'signin') { busy = false; return gate(); }
    if (loud || e.message === 'bandOld') toast(why(e));
  } finally { busy = false; }
  draw();
}
async function connect(e) {
  const b = e.currentTarget;
  b.disabled = true;
  try {
    const state = crypto.randomUUID(), { url } = await db.fitbit('start', { state });
    store(WAIT, state); location.assign(url);
  } catch (err) { b.disabled = false; if (err.message === 'signin') gate(); else toast(why(err)); }
}
async function finish() {
  const c = code;
  code = null;
  try { await db.fitbit('finish', { code: c }); link = { id: 'me' }; need = []; await sync(true); }
  catch (e) { toast(why(e)); }
}
const askBox = (text, button) => h('div', { class: 'ask' }, h('p', {}, t(text)), IN_APP ? h('p', { class: 'quiet' }, t('inApp')) : h('button', { class: 'main', onclick: connect }, t(button)));

// Pages
const top = (main) => h('header', {},
  IN_APP ? h('span', { class: 'home' }, t('title')) : h('a', { href: '../', class: 'home' }, 'moath space'),
  h('nav', {}, main && h('button', { onclick: goalSheet }, t('goals')),
    h('button', { lang: lang === 'ar' ? 'en' : 'ar', onclick: () => { setLang(lang === 'ar' ? 'en' : 'ar'); dress(); redraw(); } }, t('other'))));
let redraw = () => {};
function dress() {
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  document.title = t('title');
}
function draw() {
  if (!ready) return;
  redraw = draw;
  const y = scrollY;
  app.replaceChildren(top(true), view === 'day' ? dayPage() : monthPage(), tabs());
  scrollTo(0, y);
}
const show = (v) => () => { view = v; draw(); scrollTo(0, 0); };
const open = (d) => { day = d; view = 'day'; draw(); scrollTo(0, 0); };
const tabs = () => h('div', { class: 'tabs' },
  h('button', { 'aria-pressed': view === 'day', onclick: show('day') }, t('today')),
  h('button', { class: 'main', disabled: busy || !link || link.dead, onclick: () => sync(true) }, t(busy ? 'syncing' : 'sync')),
  h('button', { 'aria-pressed': view === 'month', onclick: show('month') }, t('month')));
const chevron = () => svg('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }, svg('path', { d: 'M9 5l7 7-7 7' }));

// The same ring as سعراتي.
function ring(part, big, small) {
  const c = 2 * Math.PI * 128, arc = (cls) => svg('circle', { class: cls, cx: 160, cy: 160, r: 128, 'stroke-dasharray': `${c * shown} ${c}`, transform: 'rotate(-90 160 160)' });
  const glow = arc('glow'), line = arc('arc'), a = part * 2 * Math.PI - Math.PI / 2, x = 160 + 128 * Math.cos(a), y = 160 + 128 * Math.sin(a);
  const box = svg('svg', { viewBox: '0 0 320 320', 'aria-hidden': 'true' }, svg('circle', { class: 'track', cx: 160, cy: 160, r: 128 }), glow, line);
  if (part > 0.01) box.append(svg('circle', { class: 'flare', cx: x, cy: y, r: 11 }), svg('circle', { class: 'bead', cx: x, cy: y, r: 5 }));
  shown = part;
  requestAnimationFrame(() => requestAnimationFrame(() => [glow, line].forEach((l) => l.setAttribute('stroke-dasharray', `${c * part} ${c}`))));
  return h('div', { class: 'ring' }, box, h('p', {}, h('b', {}, big), h('span', {}, small)));
}
const LANES = ['AWAKE', 'REM', 'LIGHT', 'DEEP', 'RESTLESS', 'ASLEEP'];
function sleepPart() {
  const { main, naps } = nights(day), box = (...kids) => h('section', { class: 'part' }, h('h2', {}, t('sleep')), ...kids);
  if (!main) return box(need.includes('sleep') ? askBox('askSleep', 'addSleep') : h('p', { class: 'quiet' }, t(day === ymd() && link ? 'noSleepNow' : 'noSleep')));
  const all = sleptOn(day), less = goal.min - all, hh = Math.floor(main.asleep / 60), mm = main.asleep % 60;
  const lanes = LANES.filter((k) => main.parts.some((p) => p[2] === k));
  return box(
    h('p', { class: 'big slept' }, h('b', {}, hh), h('i', {}, t('h')), h('b', {}, mm), h('i', {}, t('m')),
      h('small', {}, `${t('range', { a: clock(main.s), b: clock(main.e) })}${lang === 'ar' ? '، ' : ', '}${less > 0 ? t('short', { x: span(less) }) : t('met')}`), naps.length > 0 && h('small', {}, t('withNaps', { x: span(all) }))),
    lanes.length > 0 && h('div', { class: 'night' }, lanes.map((k) => h('div', { class: `lane ${k}` }, h('span', {}, t(k)),
      h('div', { class: 'bars', 'aria-hidden': 'true' }, main.parts.filter((p) => p[2] === k).map(([x, w]) => h('i', { '--x': x / main.total, '--w': w / main.total }))),
      h('span', {}, span(main.by[k] || 0)))), h('div', { class: 'ends' }, h('span', {}, clock(main.s)), h('span', {}, clock(main.e)))),
    naps.length > 0 && h('ul', { class: 'list' }, naps.map((x) => h('li', {}, h('span', { class: 'what' }, t('nap'), h('small', {}, t('range', { a: clock(x.s), b: clock(x.e) }))), h('b', {}, span(x.asleep))))));
}
function hoursPart(list) {
  if (!list?.some(Boolean)) return null;
  const max = Math.max(...list), at = list.indexOf(max);
  return h('section', { class: 'part' }, h('h2', {}, t('hours')),
    h('div', {}, h('div', { class: 'hours', 'aria-hidden': 'true' }, list.map((n, i) => h('i', { class: i === at && 'top', '--at': n / max }))), h('div', { class: 'marks', 'aria-hidden': 'true' }, [0, 6, 12, 18].map((n) => h('span', {}, hour(n))))),
    h('p', { class: 'quiet' }, t('best', { h: hour(at), x: n0(max) })));
}
function weekPart(title, value, text, want, key) {
  const list = Array.from({ length: 7 }, (_, i) => shift(day, i - 6)), all = list.map(value);
  if (all.filter(Boolean).length < 2) return null;
  const max = Math.max(...all, want) * 1.05;
  return h('section', { class: 'part' }, h('h2', {}, t(title)),
    h('div', { class: 'week', '--goal': want / max }, list.map((d, i) => h('button', { 'aria-pressed': d === day, 'aria-label': `${fmt(d, { weekday: 'long', day: 'numeric', month: 'long' })}: ${all[i] ? text(all[i]) : 0}`, onclick: () => go(d) },
      h('b', {}, all[i] ? text(all[i]) : ''), h('span', { class: 'col' }, h('i', { '--at': all[i] / max })), h('small', {}, fmt(d, { weekday: lang === 'ar' ? 'long' : 'short' }).replace(/^ال/, ''))))),
    h('p', { class: 'quiet key' }, t('goalKey', { x: key })));
}
const BODY = [['rhr', 'bpm', n0], ['hrv', 'ms', n0], ['br', 'rpm', n1], ['ox', null, n1]];
function bodyPart() {
  const d = days.get(day) || {}, some = BODY.filter(([k]) => d[k]);
  if (!some.length) return need.includes('body') && !need.includes('sleep') ? h('section', { class: 'part' }, h('h2', {}, t('heart')), askBox('askBody', 'addBody')) : null;
  return h('section', { class: 'part' }, h('h2', {}, t('heart')), h('ul', { class: 'list' }, some.map(([k, unit, f]) => {
    const past = []; for (let i = 1; i <= 30; i++) { const v = days.get(shift(day, -i))?.[k]; if (v) past.push(v); }
    return h('li', {}, h('span', { class: 'what' }, t(k), past.length >= 7 && h('small', {}, t('usual', { x: f(middle(past)) + (unit ? '' : '%') }))), h('b', {}, f(d[k]) + (unit ? '' : '%'), unit && h('small', {}, t(unit))));
  })), h('p', { class: 'quiet' }, t('heartHow')));
}
function exPart() {
  const list = ex.get(day)?.list || [];
  return list.length > 0 && h('section', { class: 'part' }, h('h2', {}, t('ex')), h('ul', { class: 'list' }, [...list].sort((a, b) => a.s.localeCompare(b.s)).map((x) => h('li', {},
    h('span', { class: 'what' }, h('bdi', {}, sport(x)), h('small', {}, [clock(x.s), x.m > 0 && `${n1(x.m / 1000)} ${t('km')}`, x.k > 0 && `${n0(x.k)} ${t('kcal')}`, x.hr > 0 && `${x.hr} ${t('bpm')}`].filter(Boolean).join(lang === 'ar' ? '، ' : ', '))), h('b', {}, n0(x.min), h('small', {}, t('min')))))));
}
const go = (d) => { day = d; draw(); };
function dayPage() {
  const d = days.get(day) || {}, n = stepsOn(day), today = ymd();
  const label = day === today ? t('today') : day === shift(today, -1) ? t('yesterday') : fmt(day, { weekday: 'long' });
  const fact = (k, v) => h('div', {}, h('dt', {}, t(k)), h('dd', {}, v));
  return h('main', {},
    h('div', { class: 'days' },
      h('button', { class: 'step', 'aria-label': t('prev'), onclick: () => go(shift(day, -1)) }, chevron()),
      h('h1', {}, label, h('small', {}, fmt(day, { day: 'numeric', month: 'long' }))),
      h('button', { class: 'step next', 'aria-label': t('next'), disabled: day >= today, onclick: () => go(shift(day, 1)) }, chevron())),
    !link ? askBox('askLink', 'link') : link.dead && askBox('dead', 'link'),
    h('div', { class: 'sum' }, ring(Math.min(1, n / goal.n), n0(n), t('ofGoal', { x: n0(goal.n) })),
      h('div', { class: 'side' }, h('dl', { class: 'facts' }, fact('dist', d.m ? `${n1(d.m / 1000)} ${t('km')}` : '–'), fact('active', d.z ? n0(d.z) : '–'), fact('burned', d.k ? n0(d.k) : '–')),
        d.fl > 0 && h('p', { class: 'micro quiet' }, t('floors', { x: d.fl })))),
    sleepPart(), hoursPart(d.h), exPart(),
    weekPart('stepsWeek', stepsOn, n0, goal.n, n0(goal.n)),
    weekPart('sleepWeek', sleptOn, (x) => `${Math.floor(x / 60)}:${String(x % 60).padStart(2, '0')}`, goal.min, span(goal.min)),
    bodyPart());
}
function monthPage() {
  const list = Array.from({ length: 30 }, (_, i) => shift(ymd(), i - 29));
  const block = (title, value, text, want) => {
    const all = list.map(value), some = all.filter(Boolean), max = Math.max(...all, want) * 1.05;
    return h('section', { class: 'panel' }, h('h2', {}, t(title)), some.length < 2 ? h('p', { class: 'quiet' }, t('noMonth')) : [
      h('p', { class: 'big' }, h('b', {}, text(mean(some))), h('small', {}, `${t('avg')}${lang === 'ar' ? '، ' : ', '}${t('hits', { x: some.filter((x) => x >= want).length, y: some.length })}`)),
      h('div', {}, h('div', { class: 'month', '--goal': want / max }, list.map((d, i) => h('button', { class: all[i] >= want && 'hit', 'aria-label': `${fmt(d, { day: 'numeric', month: 'long' })}: ${text(all[i])}`, onclick: () => open(d) }, h('i', { '--at': all[i] / max })))),
        h('div', { class: 'acts marksEnds' }, h('small', {}, fmt(list[0], { day: 'numeric', month: 'long' })), h('small', {}, t('today')))),
      h('p', { class: 'quiet key' }, t('goalKey', { x: text(want) }))]);
  };
  return h('main', {}, h('div', { class: 'days' }, h('h1', {}, t('month'), h('small', {}, t('tap')))), block('monthSteps', stepsOn, n0, goal.n), block('monthSleep', sleptOn, span, goal.min));
}
function goalSheet() {
  const input = (v) => h('input', { type: 'text', inputmode: 'decimal', dir: 'ltr', autocomplete: 'off', maxlength: 7, value: v });
  const a = input(goal.n), b = input(n1(goal.min / 60)), note = h('p', { class: 'note', role: 'alert' }), button = h('button', { class: 'main' }, t('save'));
  const save = async (e) => {
    e.preventDefault();
    const n = Math.round(num(a.value)), min = Math.round(num(b.value) * 60);
    if (!(n >= 1000 && n <= 50000 && min >= 240 && min <= 720)) { note.textContent = t('badGoal'); return; }
    button.disabled = true;
    try { await db.put('fit-set', { id: 'me', n, min }); goal = { n, min }; sheet.close(); draw(); toast(t('saved')); }
    catch (err) { button.disabled = false; if (err.message === 'signin') gate(); else note.textContent = why(err); }
  };
  const field = (k, el) => h('label', {}, h('span', {}, t(k)), el);
  sheet.replaceChildren(h('div', { class: 'body' }, h('div', { class: 'bar' }, h('h2', {}, t('goals')), h('button', { onclick: () => sheet.close() }, t('close'))),
    h('form', { onsubmit: save }, field('gSteps', a), field('gSleep', b), note, h('div', { class: 'acts' }, button)),
    link && !link.dead && h('section', { class: 'band' }, h('h3', {}, t('band')), h('p', { class: 'quiet' }, t('bandHow')))));
  sheet.showModal();
}
sheet.addEventListener('click', (e) => { if (e.target === sheet) sheet.close(); });

function gate() {
  ready = false; redraw = gate;
  if (sheet.open) sheet.close();
  const mail = h('input', { type: 'email', name: 'email', autocomplete: 'username', dir: 'ltr', required: true }), pw = h('input', { type: 'password', name: 'password', autocomplete: 'current-password', dir: 'ltr', required: true });
  const note = h('p', { class: 'note', role: 'alert' }), b = h('button', { class: 'main' }, t('enter'));
  app.replaceChildren(top(), h('main', { class: 'narrow' }, h('h1', {}, t('title')), h('p', { class: 'quiet' }, t('signin')), h('form', { onsubmit: async (e) => {
    e.preventDefault(); b.disabled = true; note.textContent = '';
    try { await db.signIn(mail.value.trim(), pw.value); start(); } catch (err) { b.disabled = false; note.textContent = why(err); }
  } }, h('label', {}, h('span', {}, t('mail')), mail), h('label', {}, h('span', {}, t('pw')), pw), note, h('div', { class: 'acts' }, b))));
}
async function start() {
  redraw = () => app.replaceChildren(top(), h('main', { class: 'narrow' }, h('p', { class: 'quiet', role: 'status' }, t('loading'))));
  redraw();
  try { await load(); draw(); if (code) finish(); else sync(); } catch (e) {
    if (e.message === 'signin') return gate();
    redraw = () => app.replaceChildren(top(), h('main', { class: 'narrow' }, h('p', { role: 'alert' }, why(e)), h('button', { class: 'main', onclick: start }, t('again'))));
    redraw();
  }
}
// Loads the new version of the site when there is one, but never while something is open.
const files = (text) => (text.match(/(app\.js|\.css)\?\d+/g) || []).sort().join();
const running = files([...document.querySelectorAll('script[src],link[rel=stylesheet]')].map((x) => x.getAttribute('src') || x.getAttribute('href')).join());
async function freshen() {
  try {
    const r = await fetch('./', { cache: 'no-store' }), latest = r.ok ? files(await r.text()) : '';
    if (!latest || latest === running || sessionStorage.getItem('fit-tried') === latest || document.hidden || !ready || busy || sheet.open) return;
    sessionStorage.setItem('fit-tried', latest);
    location.reload();
  } catch { /* offline: the next check will do */ }
}
document.addEventListener('visibilitychange', async () => {
  if (document.hidden || !ready) return;
  const d = ymd();
  if (d !== now) { if (day === now) day = d; now = d; }
  freshen();
  if (sheet.open || busy) return;
  try { await load(); draw(); sync(); } catch (e) { if (e.message === 'signin') gate(); }
});
dress();
start();
