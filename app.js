import { dim, draw, rise } from './sky.js';
import { load, oldLists, openOld, quick, receive, save as store, shelve, signIn, signOut } from './store.js';
import { clear, lectures as panel } from './lectures.js';
import { calories, fitness } from './cal.js?2';
import { lens } from './glass.js';

const lectures = () => { panel(); calories(); fitness(); };
const $ = (id) => document.getElementById(id);
let sites = [], version = null, editing = false, at = -1, undo;

const TEXT = {
  wrong: 'الإيميل أو كلمة السر غلط.',
  busy: 'محاولات كثيرة. انتظر شوي وجرّب.',
  offline: 'ما فيه اتصال. جرّب مرة ثانية.',
};
const say = (e) => TEXT[e.message] || 'صار خطأ. جرّب مرة ثانية.';

// Views
function gate() {
  sites = []; version = null; editing = false;
  $('sites').replaceChildren();
  document.querySelectorAll('dialog[open]').forEach((d) => d.close());
  $('home').hidden = $('lec').hidden = $('cal').hidden = $('fit').hidden = $('shelf').hidden = $('bar').hidden = true;
  clear();
  $('gate').hidden = false;
  $('gate-note').textContent = '';
  $('pw').value = '';
  peek(false);
  dim();
  $('mail').focus();
}
function home() {
  $('gate').hidden = true;
  $('home').hidden = $('lec').hidden = $('cal').hidden = $('fit').hidden = $('shelf').hidden = $('bar').hidden = false;
  tick(); list(); draw();
}
function take(data) {
  sites = data.sites; version = data.version;
}

// Clock
const day = new Intl.DateTimeFormat('ar-u-nu-latn-ca-gregory', { weekday: 'long', day: 'numeric', month: 'long' });
function tick() {
  const now = new Date(), h = now.getHours() % 12 || 12;
  $('clock').textContent = `${h}:${String(now.getMinutes()).padStart(2, '0')}`;
  $('date').textContent = `${now.getHours() < 12 ? 'صباح الخير' : 'مساء الخير'}، ${day.format(now)}`;
}
setInterval(tick, 1000);
document.addEventListener('visibilitychange', () => { if (!document.hidden && version) refresh(); });

// Sites
const host = (url) => new URL(url).hostname.replace(/^www\./, '');
function parse(text) {
  const t = text.trim();
  if (!t || /\s/.test(t)) return null;
  try {
    const u = new URL(/^[a-z][a-z\d+.-]*:\/\//i.test(t) ? t : `https://${t}`);
    const ok = /^https?:$/.test(u.protocol) && !u.username && (/\.[^.\d][^.]*$/.test(u.hostname) || u.hostname === 'localhost' || /^\d+(\.\d+){3}$/.test(u.hostname));
    return ok ? u.href : null;
  } catch { return null; }
}
function list() {
  $('empty').hidden = sites.length > 0;
  $('edit').hidden = !sites.length;
  if (!sites.length) editing = false;
  document.body.classList.toggle('editing', editing);
  $('edit').setAttribute('aria-pressed', editing);
  $('edit').textContent = editing ? 'تم' : 'تعديل';
  $('sites').replaceChildren(...sites.map((s, i) => {
    const li = document.createElement('li'), a = document.createElement('a');
    const ico = document.createElement('span'), name = document.createElement('span'), img = new Image();
    a.href = s.url; a.title = host(s.url);
    ico.className = 'ico'; ico.ariaHidden = 'true'; ico.textContent = [...s.name][0].toUpperCase();
    name.textContent = s.name; name.dir = 'auto';
    img.alt = ''; img.referrerPolicy = 'no-referrer';
    img.onload = () => img.naturalWidth > 1 && ico.replaceChildren(img);
    img.src = new URL('/favicon.ico', s.url).href;
    a.append(ico, name); li.append(a);
    li.draggable = editing; a.draggable = false;
    a.onclick = (e) => { if (editing) { e.preventDefault(); openSite(i); } };
    if (editing) {
      li.ondragstart = (e) => { at = i; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', s.name); li.classList.add('drag'); };
      li.ondragend = () => list();
      li.ondragover = (e) => { e.preventDefault(); li.classList.add('over'); };
      li.ondragleave = () => li.classList.remove('over');
      li.ondrop = (e) => { e.preventDefault(); if (at !== i) move(at, i); };
    }
    return li;
  }));
}
// Saves run one after another, each on top of the one before.
let line = Promise.resolve(), waiting = 0, round = 0;
function save(next, done) {
  const mine = round;
  sites = next; list(); waiting++;
  return line = line.then(async () => {
    if (mine !== round) return false;
    try {
      version = (await store(next, version)).version;
      done?.();
      return true;
    } catch (e) {
      round++;
      if (e.status === 401) { gate(); return false; }
      const other = e.status === 409;
      try { take(await load()); } catch { const c = quick(); if (c) take(c); }
      list();
      toast(other ? 'القائمة تغيّرت من جهاز ثاني وحدّثتها لك. أعد التعديل.' : `ما انحفظ التعديل. ${say(e)}`);
      return false;
    }
  }).finally(() => { waiting--; });
}
function move(from, to) {
  const next = [...sites];
  next.splice(to, 0, ...next.splice(from, 1));
  return save(next);
}

function openSite(i = -1, url = '', name = '') {
  at = i;
  const s = sites[i];
  $('site-title').textContent = s ? 'عدّل الموقع' : 'أضف موقع';
  $('s-url').value = s ? s.url : url;
  $('s-name').value = s ? s.name : name;
  $('s-url').oninput();
  $('site-note').textContent = '';
  $('move').hidden = !s;
  $('up').hidden = i <= 0; $('down').hidden = i === sites.length - 1;
  $('site-box').showModal();
  (url ? $('s-name') : $('s-url')).focus();
}
// youtube.com gives "youtube", stc.com.sa gives "stc".
function guess(url) {
  if (!url) return '';
  const p = host(url).split('.');
  if (p.length < 2 || /^\d+$/.test(p.at(-1))) return host(url);
  p.pop();
  if (p.length > 1 && /^(com|co|net|org|gov|edu|ac)$/.test(p.at(-1))) p.pop();
  return p.at(-1);
}
$('s-url').oninput = () => { $('s-name').placeholder = guess(parse($('s-url').value)); };
$('site-form').onsubmit = async (e) => {
  e.preventDefault();
  const url = parse($('s-url').value);
  if (!url) { $('site-note').textContent = 'اكتب رابط صحيح، مثل example.com'; return $('s-url').focus(); }
  const site = { url, name: $('s-name').value.trim() || guess(url).slice(0, 60) };
  const next = at < 0 ? [...sites, site] : sites.map((s, i) => (i === at ? site : s));
  const isNew = at < 0;
  $('site-box').close();
  if (!(await save(next)) && isNew && version) openSite(-1, site.url, site.name);
};
$('up').onclick = () => { $('site-box').close(); move(at, at - 1); };
$('down').onclick = () => { $('site-box').close(); move(at, at + 1); };
$('gone').onclick = () => {
  const i = at, gone = sites[i];
  $('site-box').close();
  save(sites.filter((_, n) => n !== i), () => toast(`حذفت ${gone.name}.`, () => {
    const next = [...sites];
    next.splice(i, 0, gone);
    save(next);
  }));
};
$('add').onclick = $('first').onclick = () => openSite();
$('edit').onclick = () => { editing = !editing; list(); };

// Search: a click on any empty spot, or just typing, opens it with the cursor ready.
const canFind = () => !$('home').hidden && !editing && !document.querySelector('dialog[open]');
function openFind() {
  $('find').reset(); $('q').dir = 'rtl';
  $('find-box').showModal();
  $('q').focus();
  lens($('find-box'));
}
// On header and main, not document: iPhone sends no click to document from plain areas.
document.querySelectorAll('header, main').forEach((el) => {
  el.onclick = (e) => {
    if (e.target.closest('a, button, input, label') || !getSelection().isCollapsed) return;
    if (canFind()) openFind();
  };
});
document.addEventListener('keydown', (e) => {
  if ([...e.key].length !== 1 || e.key === ' ' || e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
  if (canFind()) openFind();
});
addEventListener('resize', () => lens($('find-box')));
let outside = false;
$('find-box').onpointerdown = (e) => { outside = e.target === $('find-box'); };
$('find-box').onclick = (e) => { if (outside && e.target === $('find-box')) $('find-box').close(); };
$('find-box').onclose = () => wanted();
$('q').oninput = () => { $('q').dir = $('q').value ? 'auto' : 'rtl'; };
$('find').onsubmit = (e) => {
  e.preventDefault();
  const q = $('q').value.trim();
  if (!q) return;
  $('find-box').close();
  location.href = parse(q) || `https://www.google.com/search?q=${encodeURIComponent(q)}`;
};

// Sign-in and settings
$('gate').onsubmit = async (e) => {
  e.preventDefault();
  $('gate-go').disabled = true;
  $('gate-note').textContent = '';
  try {
    take(await signIn($('mail').value.trim(), $('pw').value));
    $('pw').value = '';
    home(); rise(); lectures(); carry(); wanted();
  } catch (err) {
    $('gate-note').textContent = say(err);
    $('pw').select();
  }
  $('gate-go').disabled = false;
};
function peek(on) {
  $('pw').type = on ? 'text' : 'password';
  $('peek').textContent = on ? 'أخفها' : 'أظهرها';
  $('peek').setAttribute('aria-pressed', on);
}
$('peek').onclick = () => peek($('pw').type === 'password');
$('set').onclick = () => $('set-box').showModal();
$('mark').href = `javascript:location.href='${location.origin}${location.pathname}#add='+encodeURIComponent(location.href)+'&name='+encodeURIComponent(document.title)`;
$('mark').onclick = (e) => { e.preventDefault(); toast('اسحبه لشريط المفضلة بدل ما تضغطه.'); };
$('out').onclick = async () => {
  try { await signOut(); } catch { /* signed out here either way */ }
  gate();
};
document.querySelectorAll('[data-close]').forEach((b) => { b.onclick = () => b.closest('dialog').close(); });

let timer;
function toast(text, back) {
  clearTimeout(timer);
  undo = back;
  $('toast').firstElementChild.textContent = text;
  $('toast').lastElementChild.hidden = !back;
  $('toast').hidePopover(); $('toast').showPopover();
  timer = setTimeout(() => $('toast').hidePopover(), back ? 8000 : 5000);
}
$('toast').lastElementChild.onclick = () => { $('toast').hidePopover(); undo?.(); };

// "#add=…" comes from the bookmark button; "#move=…" is an older encrypted list.
let add;
function readHash() {
  const h = new URLSearchParams(location.hash.slice(1));
  if (h.has('add')) add = { url: h.get('add'), name: h.get('name') || '' };
  if (h.has('move') && !receive(h.get('move'))) toast('رابط النقل ناقص. انسخه من جديد.');
  if (location.hash) history.replaceState(null, '', location.pathname);
}
function wanted() {
  if (!add || document.querySelector('dialog[open]')) return;
  const { url, name } = add;
  add = null;
  if (parse(url)) openSite(-1, url, name.slice(0, 60));
}

// Lists saved in this browser before the account: add what is missing, once.
async function merge(name, found) {
  const have = new Set(sites.map((s) => s.url)), extra = found.filter((s) => !have.has(s.url));
  if (extra.length && !(await save([...sites, ...extra]))) return false;
  shelve(name);
  if (extra.length) toast('نقلت مواقعك المحفوظة هنا إلى حسابك.');
  return true;
}
async function carry() {
  for (const name of oldLists()) {
    const found = await openOld(name);
    if (found) await merge(name, found);
  }
  if (oldLists().length && !document.querySelector('dialog[open]')) {
    $('old-form').reset(); $('old-note').textContent = '';
    $('old-box').showModal();
  }
}
$('old-form').onsubmit = async (e) => {
  e.preventDefault();
  $('old-go').disabled = true;
  let opened = 0;
  for (const name of oldLists()) {
    const found = await openOld(name, $('old-pw').value);
    if (found) { opened++; if (!(await merge(name, found))) break; }
  }
  $('old-go').disabled = false;
  if (opened) $('old-box').close(); else { $('old-note').textContent = 'كلمة السر غلط.'; $('old-pw').select(); }
};
$('old-skip').onclick = () => { oldLists().forEach(shelve); $('old-box').close(); };
$('old-box').onclose = wanted;

async function refresh() {
  if (waiting || editing || $('site-box').open) return;
  lectures();
  const r = round;
  try {
    const data = await load();
    if (!waiting && !editing && r === round && !$('site-box').open && data.version !== version) { take(data); list(); }
  } catch (e) { if (e.status === 401) gate(); }
}
async function open() {
  const c = quick();
  if (c) { take(c); home(); lectures(); }
  try {
    const data = await load();
    if (!waiting) take(data);
    home();
    if (!c) lectures();
    await carry();
    wanted();
  } catch (e) {
    if (e.status === 401) gate();
    else if (c) { toast('ما فيه اتصال. هذي آخر نسخة من مواقعك.'); wanted(); }
    else { gate(); $('gate-note').textContent = say(e); }
  }
}
addEventListener('hashchange', () => { readHash(); if (version) { carry(); wanted(); } });
readHash();
open();
