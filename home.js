{
const $ = id => document.getElementById(id), demo = 'demo' in document.documentElement.dataset;
const SB_URL = 'https://frxmcluxpsodngngkfop.supabase.co', SB_KEY = 'sb_publishable_XIJIxxKrw6_FrFANt6eCFQ_NlvlDwV0';
const el = (t, p = {}, ...k) => { const e = Object.assign(document.createElement(t), p); e.append(...k); return e };
const pad = n => String(n).padStart(2, '0'), ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`, TODAY = () => ymd(new Date());
const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d) }, diff = s => Math.round((parse(s) - parse(TODAY())) / 864e5);
const okUrl = u => { try { const x = new URL(/^[a-z]+:/i.test(u) ? u : 'https://' + u); return /^https?:$/.test(x.protocol) && x.hostname.includes('.') ? x.href : '' } catch (e) { return '' } };
let tm; const toast = t => { $('toast').textContent = t; $('toast').classList.add('on'); clearTimeout(tm); tm = setTimeout(() => $('toast').classList.remove('on'), 3000) };

/* ===== المشاهد: الخلفية ولون الكلام وألوان النقاط ===== */
const SCENES = [
  ['home', 'name', '#1f3bd8', '#ffffff', ['#ffffff', '#ff6a45', '#ffffff']],
  ['today', 'today', '#ff6a45', '#1a1030', ['#1f2fae', '#ffffff', '#ffffff']],
  ['lectures', 'heart', '#ffd9d6', '#43071a', ['#c5152f', '#ff5a4a', '#2c55d8']],
  ['sahra', 'moon', '#1b1445', '#fff3d6', ['#fff0c4', '#dcbf84', '#ffffff']],
  ['jaldah', 'tally', '#f5f6fb', '#17309c', ['#2447c9', '#e8243c', '#e8243c']],
  ['qatra', 'drop', '#8fe0ee', '#04364a', ['#0b84c6', '#e9fbff', '#ffffff']],
  ['notch', 'bars', '#ffcb2e', '#1c1400', ['#1c1400', '#e8243c', '#1c1400']],
  ['desk', 'floor', '#1f3bd8', '#ffffff', ['#4f69f5', '#ff6a45', '#ffffff']]
].map(([id, shape, bg, ink, dots]) => { const e = $(id); e.style.setProperty('--ink', ink); e.style.setProperty('--on', bg); e.style.setProperty('--sbg', bg); e.style.color = ink; return { el: e, shape, bg, ink, dots } });
SPACE.start($('sky'), SCENES, i => {
  SCENES.forEach((s, k) => s.el.classList.toggle('now', k === i)); const s = SCENES[i], r = document.documentElement.style;
  r.setProperty('--ink', s.ink); r.setProperty('--on', s.bg); r.setProperty('--bg', s.bg); document.querySelector('meta[name=theme-color]').content = s.bg;
});
const hour = new Date().getHours(); $('hi').textContent = (hour < 12 ? 'صباح الخير' : hour < 18 ? 'هلا' : 'مساء الخير') + ' يا معاذ';
{ const f = c => new Date().toLocaleDateString('ar-SA-u-nu-latn-ca-' + c, { weekday: c === 'gregory' ? 'long' : undefined, day: 'numeric', month: 'long', year: c === 'gregory' ? undefined : 'numeric' }); $('date').textContent = f('gregory') + '، ' + f('islamic-umalqura') }

/* ===== البيانات: نفس جدول محاضراتي (items)، وأقسام الصفحة الجديدة tasks وlinks وsettings/home ===== */
let sb = null, uid = null; const D = { lectures: {}, lists: {}, cards: {}, exams: {}, notes: {}, tasks: {}, links: {}, settings: {} }, vals = c => Object.entries(D[c]).map(([id, d]) => ({ id, ...d }));
async function loadCol(col) { const rows = []; for (let from = 0; ; from += 1000) { const { data, error } = await sb.from('items').select('id,data').eq('col', col).order('id').range(from, from + 999); if (error) throw error; rows.push(...data); if (data.length < 1000) break } D[col] = Object.fromEntries(rows.map(r => [r.id, r.data])) }
async function save(col, id, d) { const old = D[col][id]; D[col][id] = d; draw(); if (demo) return true; const { error } = await sb.from('items').upsert({ user_id: uid, col, id, data: d, updated_at: new Date().toISOString() }).then(r => r, error => ({ error })); if (error) { old ? D[col][id] = old : delete D[col][id]; draw(); toast('ما انحفظ. تأكد من الإنترنت وحاول مرة ثانية.'); return false } return true }
async function drop(col, id) { const old = D[col][id]; delete D[col][id]; draw(); if (demo) return; const { error } = await sb.from('items').delete().eq('col', col).eq('id', id).then(r => r, error => ({ error })); if (error) { D[col][id] = old; draw(); toast('ما انحذف. حاول مرة ثانية.') } }
const nid = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
async function loadAll() { try { await Promise.all(Object.keys(D).map(loadCol)); draw(); return true } catch (e) { console.error(e); $('tText').textContent = 'ما قدرت أجيب بياناتك. تأكد من الإنترنت وحدّث الصفحة.'; return false } }

/* ===== الرسم ===== */
const cardsWord = n => n === 1 ? 'بطاقة تنتظرك' : n === 2 ? 'بطاقتين تنتظرك' : n <= 10 ? 'بطاقات تنتظرك' : 'بطاقة تنتظرك', daysWord = n => n === 0 ? 'اليوم' : n === 1 ? 'بكرة' : n === 2 ? 'بعد يومين' : n <= 10 ? `بعد ${n} أيام` : `بعد ${n} يوم`;
function draw() {
  const t = TODAY(), lec = vals('lectures'), due = vals('cards').filter(c => c.due <= t).length, ex = vals('exams').filter(x => x.date && diff(x.date) >= 0).sort((a, b) => a.date.localeCompare(b.date));
  const now = lec.filter(i => !i.done && i.due === t), late = lec.filter(i => !i.done && i.due && i.due < t), rows = [];
  if (due) { SPACE.setText(due); $('tTitle').textContent = cardsWord(due); $('tText').textContent = 'هذا المستحق اليوم من كل قوائمك.' }
  else if (ex[0]) { const n = diff(ex[0].date); SPACE.setText(n); $('tTitle').textContent = n === 0 ? 'اختبارك اليوم' : n === 1 ? 'يوم على الاختبار' : n === 2 ? 'يومين على الاختبار' : n <= 10 ? 'أيام على الاختبار' : 'يوم على الاختبار'; $('tText').textContent = 'ما عليك بطاقات اليوم.' }
  else { SPACE.setText('0'); $('tTitle').textContent = 'ما عليك شي'; $('tText').textContent = 'لا بطاقات ولا اختبارات قريبة.' }
  $('tGo').textContent = due ? 'راجع البطاقات' : 'البطاقات';
  for (const x of ex.slice(0, 2)) rows.push([x.name, daysWord(diff(x.date))]);
  if (now.length) rows.push(['محاضرات اليوم', now.length]); if (late.length) rows.push(['محاضرات متأخرة', late.length]);
  $('tList').replaceChildren(...rows.map(([a, b]) => el('li', {}, el('span', { textContent: a, dir: 'auto' }), el('b', { textContent: b }))));

  const lists = vals('lists'); if (!D.lists.main) lists.unshift({ id: 'main', name: 'محاضراتي', order: 0 });
  const bars = lists.filter(l => !l.hidden).sort((a, b) => (a.order ?? 0) - (b.order ?? 0)).map(l => { const m = lec.filter(i => (i.list || 'main') === l.id); return { n: l.name, all: m.length, done: m.filter(i => i.done).length } }).filter(l => l.all);
  $('lBars').replaceChildren(...bars.slice(0, 4).map(l => { const i = el('i'); i.style.setProperty('--p', l.done / l.all * 100 + '%'); return el('div', {}, el('span', { textContent: l.n, dir: 'auto' }), el('b', { textContent: `${l.done} من ${l.all}` }), i) }));

  const saved = (D.settings.home || {}).links || {};
  document.querySelectorAll('[data-proj]').forEach(b => { const k = b.dataset.proj, u = okUrl(saved[k] || DEFAULT[k] || ''), n = NAME[k];
    b.replaceChildren(...(u ? [el('a', { className: 'btn', href: u, target: '_blank', rel: 'noopener', textContent: 'افتح ' + n }), el('button', { className: 'text', type: 'button', textContent: 'غيّر الرابط', onclick: () => askLink(k, u) })] : [el('button', { className: 'btn', type: 'button', textContent: 'أضف رابط ' + n, onclick: () => askLink(k, '') })])) });

  const del = (c, id) => { const b = el('button', { type: 'button', textContent: 'حذف' }); b.onclick = () => { if (b.classList.contains('sure')) return drop(c, id); b.classList.add('sure'); b.textContent = 'أكيد؟'; setTimeout(() => { b.classList.remove('sure'); b.textContent = 'حذف' }, 3000) }; return b };
  const none = s => [el('li', { className: 'none', textContent: s })], late1 = (a, b) => String(b.created).localeCompare(String(a.created));
  const ts = vals('tasks').sort((a, b) => (a.done - b.done) || late1(a, b));
  $('tasks').replaceChildren(...(ts.length ? ts.slice(0, 30).map(x => el('li', { className: x.done ? 'done' : '' }, el('input', { type: 'checkbox', checked: x.done, ariaLabel: 'تم: ' + x.text, onchange: e => { const { id, ...d } = x; save('tasks', id, { ...d, done: e.target.checked }) } }), el('span', { textContent: x.text, dir: 'auto' }), del('tasks', x.id))) : none('ما عليك مهام. اكتب أول وحدة فوق.')));
  const ns = vals('notes').sort((a, b) => (b.pin ? 1 : 0) - (a.pin ? 1 : 0) || late1(a, b));
  $('notes').replaceChildren(...(ns.length ? ns.slice(0, 4).map(x => el('li', {}, el('span', { textContent: String(x.text).slice(0, 180), dir: 'auto' }))) : none('أي نوت تكتبها هنا تلقاها في محاضراتي بعد.')));
  const ls = vals('links').filter(x => okUrl(x.url)).sort(late1);
  $('links').replaceChildren(...(ls.length ? ls.map(x => el('li', {}, el('a', { href: okUrl(x.url), target: '_blank', rel: 'noopener', textContent: x.name, dir: 'auto' }), del('links', x.id))) : none('ضف المواقع اللي تفتحها كل يوم.')));
}
const NAME = { sahra: 'سهرة', jaldah: 'جلدة', qatra: 'قطرة', notch: 'نوتش' }, DEFAULT = { qatra: 'https://github.com/DevolperMoath/Qatra-Releases/releases' };
let asking = null; function askLink(k, u) { asking = k; $('dLinkT').textContent = 'رابط ' + NAME[k]; $('dLinkI').value = u; $('dLink').showModal() }
$('dLinkX').onclick = () => $('dLink').close();
$('dLinkF').onsubmit = async e => { e.preventDefault(); const u = okUrl($('dLinkI').value.trim()); if (!u) return toast('الرابط ناقص. انسخه كامل من المتصفح.'); const h = D.settings.home || {}; $('dLink').close(); if (await save('settings', 'home', { ...h, links: { ...h.links, [asking]: u } })) toast('انحفظ الرابط') };
$('taskF').onsubmit = async e => { e.preventDefault(); const v = $('taskI').value.trim(); if (!v) return; $('taskI').value = ''; if (!await save('tasks', nid('t'), { text: v, done: false, created: new Date().toISOString() })) $('taskI').value = v };
$('noteF').onsubmit = async e => { e.preventDefault(); const v = $('noteI').value.trim(); if (!v) return; $('noteI').value = ''; if (!await save('notes', nid('n'), { text: v, created: new Date().toISOString(), day: TODAY(), pin: false })) $('noteI').value = v };
$('linkF').onsubmit = async e => { e.preventDefault(); const n = $('linkN').value.trim(), u = okUrl($('linkU').value.trim()); if (!u) return toast('الرابط ناقص. انسخه كامل من المتصفح.'); if (await save('links', nid('l'), { name: n || new URL(u).hostname, url: u, created: new Date().toISOString() })) $('linkN').value = $('linkU').value = '' };
document.addEventListener('click', e => { const a = e.target.closest('[data-lec]'); if (!a) return; if (demo) { e.preventDefault(); return toast('هذي نسخة تجربة. في موقعك يفتح لك محاضراتي.') } try { localStorage.setItem('view', a.dataset.lec) } catch (x) {} });

/* ===== الدخول: نفس حساب محاضراتي ===== */
const msg = t => $('aMsg').textContent = t;
function open_() { document.body.classList.remove('locked'); $('login').hidden = true; SPACE.measure(); draw(); if (location.hash.length > 1 && !location.hash.includes('=')) { const g = $(location.hash.slice(1)); g && g.scrollIntoView() } }
async function start(session) {
  if (uid) return; uid = session.user.id; $('who').textContent = session.user.email; open_(); $('tText').textContent = 'أجيب بياناتك…'; await loadAll();
  sb.channel('home-' + uid).on('postgres_changes', { event: '*', schema: 'public', table: 'items' }, p => { const gone = p.eventType === 'DELETE', r = gone ? p.old : p.new; if (!r || !D[r.col] || (r.user_id && r.user_id !== uid)) return; gone ? delete D[r.col][r.id] : D[r.col][r.id] = r.data; draw() }).subscribe();
  document.addEventListener('visibilitychange', () => { if (!document.hidden) loadAll() });
}
if (demo) { Object.assign(D, window.DEMO); $('who').textContent = 'نسخة تجربة ببيانات وهمية'; $('out').hidden = true; open_() }
else if (!window.supabase) { $('login').hidden = false; msg('ما قدرت أتصل. تأكد من الإنترنت وحدّث الصفحة.') }
else {
  sb = window.supabase.createClient(SB_URL, SB_KEY, { auth: { persistSession: true, autoRefreshToken: true } });
  sb.auth.onAuthStateChange((ev, s) => { if (ev === 'SIGNED_IN' && s) setTimeout(() => start(s)); if (ev === 'PASSWORD_RECOVERY') setTimeout(async () => { const np = prompt('اكتب كلمة المرور الجديدة'); if (np) { const r = await sb.auth.updateUser({ password: np }); toast(r.error ? 'ما تغيرت كلمة المرور' : 'تغيرت كلمة المرور') } }) });
  sb.auth.getSession().then(({ data }) => { if (data.session) start(data.session); else $('login').hidden = false });
  $('login').onsubmit = async e => { e.preventDefault(); msg('لحظة…'); const { error } = await sb.auth.signInWithPassword({ email: $('aEmail').value.trim(), password: $('aPass').value }); msg(!error ? '' : /confirm/i.test(error.message) ? 'أكّد إيميلك أول من الرسالة اللي وصلتك.' : /fetch|network/i.test(error.message) ? 'ما قدرت أتصل. تأكد من الإنترنت.' : 'الإيميل أو كلمة المرور غلط.') };
  $('aReset').onclick = async () => { const m = $('aEmail').value.trim(); if (!m) return msg('اكتب إيميلك أول.'); await sb.auth.resetPasswordForEmail(m, { redirectTo: location.origin }); msg('إذا الإيميل مسجل، بتوصلك رسالة لتغيير كلمة المرور.') };
  $('out').onclick = async () => { await sb.auth.signOut(); location.href = location.pathname };
}
setInterval(() => { if (!document.body.classList.contains('locked') && !document.activeElement?.closest?.('.pane')) draw() }, 60000);
}
