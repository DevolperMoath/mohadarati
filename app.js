import { dim, draw, rise } from './sky.js';
import { api, receive } from './vault.js';
import { clear, lectures } from './lectures.js';

const $ = (id) => document.getElementById(id);
let sites = [], version = null, editing = false, at = -1, code = '', undo;

const TEXT = {
  wrong: 'كلمة السر غلط.',
  code: 'رابط الإعداد مو صحيح. افتح الرابط اللي وصلك كامل.',
  password: 'لازم تكون 10 خانات أو أكثر.',
  done: 'كلمة السر محددة من قبل. حدّث الصفحة وادخل فيها.',
  url: 'الرابط مو صحيح.',
};
const say = (e) => TEXT[e.message] || 'صار خطأ. جرّب مرة ثانية.';

// Views
function gate(mode) {
  sites = []; version = null;
  $('sites').replaceChildren();
  document.querySelectorAll('dialog[open]').forEach((d) => d.close());
  // Without the owner's link and without a saved list there is nothing here to open.
  const shut = mode === 'setup' && !code, setup = mode === 'setup' && !shut;
  $('home').hidden = $('lec').hidden = $('shelf').hidden = $('bar').hidden = true;
  clear();
  $('gate').hidden = false;
  $('gate').dataset.mode = mode;
  $('gate-title').textContent = shut ? 'هذي مساحة خاصة.' : setup ? 'اختر كلمة السر.' : mode === 'signin' ? 'أهلًا بك في مساحتي.' : 'انقل مواقعك لهذا الجهاز.';
  $('gate-label').textContent = setup ? '10 خانات أو أكثر' : 'كلمة السر';
  $('gate-go').textContent = setup ? 'احفظها' : 'دخول';
  $('pw').autocomplete = setup ? 'new-password' : 'current-password';
  $('gate-label').hidden = $('pw').parentElement.hidden = shut;
  $('gate-note').textContent = mode === 'replace' ? 'المواقع المحفوظة هنا بتتبدل باللي في الرابط.' : '';
  peek(false);
  dim();
  $('pw').focus();
}
function home() {
  $('gate').hidden = true;
  $('home').hidden = $('lec').hidden = $('shelf').hidden = $('bar').hidden = false;
  tick(); list(); draw(); lectures();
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
document.addEventListener('visibilitychange', () => { if (!document.hidden && version) lectures(); });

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
async function save(next, done) {
  const old = sites;
  sites = next; list();
  try {
    take(await api({ do: 'save', sites: next, version }));
    list(); done?.();
    return true;
  } catch (e) {
    if (e.status === 401) { gate('signin'); return false; }
    sites = old;
    if (e.status === 409) {
      try { take(await api()); } catch { /* keep the old list */ }
      toast('القائمة تغيّرت من تبويب ثاني وحدّثتها لك. أعد التعديل.');
    } else toast(say(e));
    list();
    return false;
  }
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

// Search
$('q').oninput = () => { $('q').dir = $('q').value ? 'auto' : 'rtl'; };
$('find').onsubmit = (e) => {
  e.preventDefault();
  const q = $('q').value.trim();
  if (q) location.href = parse(q) || `https://www.google.com/search?q=${encodeURIComponent(q)}`;
};

// Password and settings
$('gate').onsubmit = async (e) => {
  e.preventDefault();
  const setup = $('gate').dataset.mode === 'setup';
  $('gate-go').disabled = true;
  $('gate-note').textContent = '';
  try {
    take(await api(setup ? { do: 'setup', code, password: $('pw').value } : { do: 'signin', password: $('pw').value }));
    $('pw').value = '';
    home(); rise(); wanted();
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
$('set').onclick = () => { $('pw-form').reset(); $('pw-note').textContent = ''; $('set-box').showModal(); };
$('mark').href = `javascript:location.href='${location.origin}${location.pathname}#add='+encodeURIComponent(location.href)+'&name='+encodeURIComponent(document.title)`;
$('mark').onclick = (e) => { e.preventDefault(); toast('اسحبه لشريط المفضلة بدل ما تضغطه.'); };
$('pw-form').onsubmit = async (e) => {
  e.preventDefault();
  try {
    take(await api({ do: 'password', old: $('p-old').value, password: $('p-new').value }));
    $('set-box').close();
    toast('تغيّرت كلمة السر.');
  } catch (err) {
    if (err.status === 401) return gate('signin');
    $('pw-note').textContent = say(err);
  }
};
$('carry').onclick = async () => {
  try {
    const { text } = await api({ do: 'move' });
    await navigator.clipboard.writeText(`${location.origin}${location.pathname}#move=${text}`);
    toast('انتسخ الرابط. افتحه في الجهاز الثاني واكتب نفس كلمة السر.');
  } catch (e) { toast(say(e)); }
};
$('out').onclick = async () => {
  try { await api({ do: 'signout' }); } catch (e) { if (e.status !== 401) return ($('pw-note').textContent = say(e)); }
  gate('signin');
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

// "#setup=…" is the owner's link; "#move=…" carries the encrypted list to another device; "#add=…" comes from the bookmark button.
let add;
function readHash() {
  const h = new URLSearchParams(location.hash.slice(1));
  if (h.has('setup')) code = h.get('setup');
  if (h.has('add')) add = { url: h.get('add'), name: h.get('name') || '' };
  if (h.has('move') && !receive(h.get('move'))) toast('رابط النقل ناقص. انسخه من جديد.');
  if (h.has('add') || h.has('move')) history.replaceState(null, '', location.pathname);
}
function wanted() {
  if (code) { code = ''; history.replaceState(null, '', location.pathname); }
  if (!add) return;
  const { url, name } = add;
  add = null;
  if (parse(url) && !$('site-box').open) openSite(-1, url, name.slice(0, 60));
}
addEventListener('hashchange', () => { readHash(); load(); });

async function load() {
  try {
    take(await api());
    home(); wanted();
  } catch (e) {
    gate(e.status === 401 ? e.message : 'signin');
    if (e.status !== 401) $('gate-note').textContent = say(e);
  }
}
readHash();
load();
