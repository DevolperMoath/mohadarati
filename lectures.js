// The محاضراتي panel. That app lives at /mohadarati/ on this same address, so its sign-in is shared.
const URL_ = 'https://frxmcluxpsodngngkfop.supabase.co', KEY = 'sb_publishable_XIJIxxKrw6_FrFANt6eCFQ_NlvlDwV0';
const SESSION = 'sb-frxmcluxpsodngngkfop-auth-token';
const $ = (id) => document.getElementById(id);
let client, run = 0;

function library() {
  return window.supabase ? Promise.resolve() : new Promise((ok, no) => {
    const s = document.createElement('script');
    s.src = './supabase.js'; s.onload = ok; s.onerror = no;
    document.head.append(s);
  });
}
async function rows(col) {
  const out = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await client.from('items').select('id,data').eq('col', col).order('id').range(from, from + 999);
    if (error) throw error;
    out.push(...data.map((r) => ({ id: r.id, ...r.data })));
    if (data.length < 1000) return out;
  }
}
const days = (s) => {
  const [y, m, d] = s.split('-').map(Number), n = new Date();
  return Math.round((new Date(y, m - 1, d) - new Date(n.getFullYear(), n.getMonth(), n.getDate())) / 864e5);
};
function when(n) {
  if (n === 0) return 'اليوم';
  if (n === 1) return 'بكرة';
  if (n === 2) return 'بعد يومين';
  if (n > 2) return `بعد ${n} ${n <= 10 ? 'أيام' : 'يوم'}`;
  if (n === -1) return 'متأخر يوم';
  if (n === -2) return 'متأخر يومين';
  return `متأخر ${-n} ${n >= -10 ? 'أيام' : 'يوم'}`;
}
const cell = (title, sub) => {
  const el = document.createElement('div'), b = document.createElement('b'), s = document.createElement('span');
  b.textContent = title; b.dir = 'auto'; s.textContent = sub;
  el.append(b, s);
  return el;
};
const show = (note, cells = []) => { $('lec-note').textContent = note; $('lec-list').replaceChildren(...cells); };

export function clear() { run++; show(''); }

export async function lectures() {
  const mine = ++run;
  if (!localStorage.getItem(SESSION)) return show('سجّل دخولك فيه ويطلع ملخصه هنا.');
  try {
    await library();
    client ??= window.supabase.createClient(URL_, KEY, { auth: { detectSessionInUrl: false } });
    const { data } = await client.auth.getSession();
    if (!data.session) return mine === run && show('سجّل دخولك فيه ويطلع ملخصه هنا.');
    const [items, lists, exams] = await Promise.all(['lectures', 'lists', 'exams'].map(rows));
    if (mine !== run) return;
    const gone = new Set(lists.filter((l) => l.hidden).map((l) => l.id));
    const left = items.filter((i) => !i.done && !gone.has(i.list || 'main'))
      .sort((a, b) => (a.due || '9').localeCompare(b.due || '9') || !!b.star - !!a.star || (a.num ?? 1e9) - (b.num ?? 1e9));
    const exam = exams.filter((x) => x.date && days(x.date) >= 0).sort((a, b) => a.date.localeCompare(b.date))[0];
    const cells = left.slice(0, exam ? 2 : 3).map((i) => cell(i.title || 'بدون عنوان', i.due ? when(days(i.due)) : i.section || 'بدون موعد'));
    if (exam) cells.unshift(cell(exam.name || 'اختبار', `اختبار ${when(days(exam.date))}`));
    show(left.length ? `باقي ${left.length}` : items.length ? 'خلصت كل اللي عندك.' : 'ما أضفت شي للحين.', cells);
  } catch (e) {
    console.warn(e);
    if (mine === run) show('ما قدرت أجيب الملخص الحين.');
  }
}
