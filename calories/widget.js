// سعراتي widget for Scriptable. The small loader pasted in Scriptable downloads this file, so the widget updates with the site.
// Uses the same account and the same rows as the site (see db.js). `macros` mirrors goal.js: change both together.
const BASE = 'https://frxmcluxpsodngngkfop.supabase.co', KEY = 'sb_publishable_XIJIxxKrw6_FrFANt6eCFQ_NlvlDwV0';
const SAVED = 'saarati-session', LINK = 'saarati-link', SITE = 'https://moath.space/calories/';
const LRI = '\u2066', PDI = '\u2069';

const n0 = (x) => Math.round(x).toLocaleString('en-US');
const ymd = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const read = (k) => (Keychain.contains(k) ? Keychain.get(k) : null);

async function call(path, { method = 'GET', body, token, prefer } = {}) {
  const r = new Request(BASE + path);
  r.method = method;
  r.timeoutInterval = 15;
  r.headers = { apikey: KEY, 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(prefer ? { Prefer: prefer } : {}) };
  if (body) r.body = JSON.stringify(body);
  const text = await r.loadString(), status = r.response.statusCode;
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { /* not JSON */ }
  return { status, data };
}
function keep(d) {
  const s = { access: d.access_token, refresh: d.refresh_token, until: Date.now() + (d.expires_in - 120) * 1000, uid: d.user.id };
  Keychain.set(SAVED, JSON.stringify(s));
  return s;
}
// Only the session is kept, never the password.
async function session() {
  const s = JSON.parse(read(SAVED) || 'null');
  if (!s) throw new Error('signin');
  if (Date.now() < s.until) return s;
  const { status, data } = await call('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: { refresh_token: s.refresh } });
  if (status === 200) return keep(data);
  // Another run may have renewed it a moment ago.
  const now = JSON.parse(read(SAVED) || 'null');
  if (now && now.refresh !== s.refresh) return now;
  if (status === 400 || status === 401 || status === 403) { Keychain.remove(SAVED); throw new Error('signin'); }
  throw new Error('server');
}
async function signIn() {
  const a = new Alert();
  a.title = 'سعراتي';
  a.message = 'ادخل بحساب محاضراتي';
  a.addTextField('الإيميل');
  a.addSecureTextField('كلمة السر');
  a.addAction('دخول');
  a.addCancelAction('إلغاء');
  if (await a.present() === -1) return false;
  const { status, data } = await call('/auth/v1/token?grant_type=password', { method: 'POST', body: { email: a.textFieldValue(0).trim(), password: a.textFieldValue(1) } });
  if (status === 200) { keep(data); return true; }
  await tell(status === 400 ? 'الإيميل أو كلمة السر غلط.' : status === 429 ? 'محاولات كثيرة. انتظر شوي وجرّب.' : 'صار خطأ. جرّب مرة ثانية.');
  return signIn();
}
async function tell(text) {
  const a = new Alert();
  a.message = text;
  a.addAction('تمام');
  await a.present();
}

function macros(kcal, kg, cm, pins = []) {
  const K = { p: 4, c: 4, f: 9 }, lean = Math.min(kg, 25 * (cm / 100) ** 2), usual = { p: Math.min(1.6 * lean * 4, kcal * 0.35), f: kcal * 0.28 };
  usual.c = Math.max(0, kcal - usual.p - usual.f);
  let kept = pins.slice(-2);
  const spent = () => kept.reduce((a, [k, g]) => a + g * K[k], 0);
  while (kept.length > 1 && spent() > kcal) kept = kept.slice(1);
  const out = Object.fromEntries(kept), open = ['p', 'f', 'c'].filter((k) => !(k in out));
  let rest = Math.max(0, kcal - spent()), parts = open.reduce((a, k) => a + usual[k], 0);
  open.forEach((k, i) => {
    out[k] = Math.round((i === open.length - 1 ? rest : rest * usual[k] / parts) / K[k]);
    rest = Math.max(0, rest - out[k] * K[k]); parts -= usual[k];
  });
  return out;
}

async function rows(s, query) {
  const { status, data } = await call(`/rest/v1/items?select=id,data&user_id=eq.${s.uid}&${query}`, { token: s.access });
  if (status !== 200) throw new Error(status === 401 ? 'signin' : 'server');
  return data;
}
async function today() {
  const s = await session(), d = ymd();
  // Fetches the newest Fitbit numbers first, if a band is linked. The widget still draws without them.
  try {
    if ((await rows(s, 'col=eq.cal-fitbit&id=eq.me')).some((r) => !r.data.dead)) await call('/functions/v1/fitbit', { method: 'POST', token: s.access, body: { action: 'sync', day: d } });
  } catch (e) { console.log(String(e)); }
  const [set, log, kg, water, steps] = await Promise.all([
    rows(s, 'col=eq.cal-set&id=eq.me'), rows(s, `col=eq.cal-log&data-%3E%3Ed=eq.${d}`), rows(s, 'col=eq.cal-weight&order=id.desc&limit=1'),
    rows(s, `col=eq.cal-water&id=eq.${d}`), rows(s, `col=eq.cal-steps&id=eq.${d}`),
  ]);
  if (!set.length) throw new Error('goal');
  const me = set[0].data, out = { d, goal: me.goal, food: 0, burned: 0, p: 0, c: 0, f: 0, ml: water[0]?.data.ml || 0, cups: me.cups || 8, steps: steps[0]?.data.n ?? null };
  for (const { data: x } of log) {
    if (x.meal === 'ex') { out.burned += x.k || 0; continue; }
    out.food += x.k || 0; out.p += x.p || 0; out.c += x.c || 0; out.f += x.f || 0;
  }
  out.want = macros(me.goal, kg[0]?.data.kg || me.kg || 70, me.cm, me.pins);
  return out;
}
// Arabic digits, separators and units such as "6,240 count" are all accepted.
function count(v) {
  const t = String(typeof v === 'object' && v ? v.steps ?? v.value ?? '' : v).replace(/[٠-٩]/g, (c) => '٠١٢٣٤٥٦٧٨٩'.indexOf(c)).replace(/٫/g, '.').replace(/[٬,\s\u00A0\u202F]/g, '');
  const n = Math.round(parseFloat(t));
  return n >= 0 && n <= 200000 ? n : null;
}
async function saveSteps(v) {
  const n = count(v);
  if (n == null) throw new Error('steps');
  const s = await session(), d = ymd(), had = (await rows(s, `col=eq.cal-steps&id=eq.${d}`))[0]?.data.n || 0;
  // Steps only grow during a day, so a smaller number is an incomplete reading.
  if (n > had || !had) {
    const { status } = await call('/rest/v1/items', { method: 'POST', token: s.access, prefer: 'resolution=merge-duplicates,return=minimal', body: [{ user_id: s.uid, col: 'cal-steps', id: d, data: { n }, updated_at: new Date().toISOString() }] });
    if (status >= 300) throw new Error('server');
  }
  return Math.max(n, had);
}

// Drawing
const C = { night: '#0B0C10', shade: '#2A3040', halo: '#9FB2DC', light: '#F2F5FF', hot: '#FFF6E6' };
const color = (k, a = 1) => new Color(C[k], a);
function ring(part, size, width, plain) {
  const x = new DrawContext(), r = (size - width * 3) / 2, m = size / 2;
  x.size = new Size(size, size);
  x.opaque = false;
  x.respectScreenScale = true;
  const at = (q) => new Point(m + r * Math.sin(q * 2 * Math.PI), m - r * Math.cos(q * 2 * Math.PI));
  const arc = (w, c) => {
    const path = new Path(), steps = Math.max(2, Math.ceil(90 * part));
    path.move(at(0));
    for (let i = 1; i <= steps; i++) path.addLine(at(part * i / steps));
    x.addPath(path); x.setStrokeColor(c); x.setLineWidth(w); x.strokePath();
  };
  const dot = (q, d, c) => { const p = at(q); x.setFillColor(c); x.fillEllipse(new Rect(p.x - d / 2, p.y - d / 2, d, d)); };
  x.setStrokeColor(plain ? new Color('#FFFFFF', 0.3) : color('shade'));
  x.setLineWidth(plain ? width : width / 2);
  x.strokeEllipse(new Rect(m - r, m - r, 2 * r, 2 * r));
  if (part > 0.005) {
    if (!plain) { arc(width * 2.6, color('halo', 0.14)); arc(width * 1.8, color('halo', 0.2)); }
    arc(width, color('light'));
    dot(0, width, color('light'));
    if (!plain) dot(part, width * 2.6, color('hot', 0.25));
    dot(part, plain ? width : width * 1.5, color(plain ? 'light' : 'hot'));
  }
  return x.getImage();
}
function bar(part, w) {
  const x = new DrawContext();
  x.size = new Size(w, 4); x.opaque = false; x.respectScreenScale = true;
  const fill = (a, b, c) => { const p = new Path(); p.addRoundedRect(new Rect(a, 0, b, 4), 2, 2); x.addPath(p); x.setFillColor(c); x.fillPath(); };
  fill(0, w, color('shade'));
  const on = Math.min(1, Math.max(0, part)) * w;
  // Fills from the right, as Arabic reads.
  if (on >= 1) fill(w - on, on, color('light'));
  return x.getImage();
}
function label(box, text, size, k = 'light', weight = 'regularSystemFont') {
  const t = box.addText(text);
  t.font = Font[weight](size); t.textColor = color(k); t.lineLimit = 1; t.minimumScaleFactor = 0.6;
  return t;
}
const leftOf = (v) => Math.round(v.goal + v.burned - v.food);
const partOf = (v) => Math.min(1, v.food / Math.max(1, v.goal + v.burned));
function dial(box, v, size) {
  const s = box.addStack(), left = leftOf(v);
  s.size = new Size(size, size);
  s.backgroundImage = ring(partOf(v), size, size / 26);
  s.layoutVertically();
  s.addSpacer();
  const line = (text, px, k, w) => { const row = s.addStack(); row.size = new Size(size, 0); row.addSpacer(); label(row, text, px, k, w).centerAlignText(); row.addSpacer(); };
  line(n0(Math.abs(left)), size * 0.25, 'light', 'lightSystemFont');
  line(left < 0 ? 'فوق الهدف' : 'سعرة باقية', size * 0.1, 'halo');
  s.addSpacer();
}
function draw(v, old) {
  const w = new ListWidget(), family = config.widgetFamily || 'medium', left = leftOf(v);
  if (family.startsWith('accessory')) {
    if (family === 'accessoryCircular') {
      w.addAccessoryWidgetBackground = true;
      const s = w.addStack();
      s.size = new Size(58, 58); s.backgroundImage = ring(partOf(v), 58, 4, true); s.centerAlignContent();
      const t = label(s, n0(left), 15, 'light', 'semiboldSystemFont');
      t.centerAlignText();
    } else if (family === 'accessoryInline') w.addText(left < 0 ? `فوق الهدف ${n0(-left)} سعرة` : `باقي ${n0(left)} سعرة`);
    else {
      label(w, left < 0 ? `فوق الهدف ${n0(-left)} سعرة` : `باقي ${n0(left)} سعرة`, 16, 'light', 'semiboldSystemFont').rightAlignText();
      label(w, `بروتين ${n0(v.p)} من ${n0(v.want.p)} جم`, 13).rightAlignText();
      label(w, v.steps == null ? `موية ${v.ml / 250} من ${v.cups}` : `الخطوات ${n0(v.steps)}`, 13).rightAlignText();
    }
    return w;
  }
  w.backgroundColor = color('night');
  if (family === 'small') {
    w.setPadding(8, 8, 8, 8);
    const row = w.addStack();
    row.addSpacer(); dial(row, v, 122); row.addSpacer();
    const foot = w.addStack();
    foot.addSpacer(); label(foot, old || `بروتين ${n0(v.p)} من ${n0(v.want.p)} جم`, 11, 'halo'); foot.addSpacer();
    return w;
  }
  w.setPadding(12, 14, 12, 14);
  const row = w.addStack();
  row.centerAlignContent();
  const side = row.addStack();
  side.layoutVertically();
  const W = 150;
  for (const [k, name] of [['p', 'بروتين'], ['c', 'كارب'], ['f', 'دهون']]) {
    const top = side.addStack();
    top.size = new Size(W, 17);
    label(top, `${LRI}${n0(v[k])} / ${n0(v.want[k])}${PDI}`, 12); top.addSpacer(); label(top, name, 12, 'halo');
    side.addSpacer(2);
    side.addImage(bar(v.want[k] ? v[k] / v.want[k] : 0, W)).imageSize = new Size(W, 4);
    side.addSpacer(7);
  }
  const foot = side.addStack();
  foot.size = new Size(W, 17);
  if (v.steps != null) label(foot, `${n0(v.steps)} خطوة`, 12);
  foot.addSpacer();
  label(foot, `موية ${v.ml / 250} من ${v.cups}`, 12);
  if (old) { const o = side.addStack(); o.size = new Size(W, 14); o.addSpacer(); label(o, old, 10, 'halo'); }
  row.addSpacer();
  dial(row, v, 130);
  return w;
}
function message(text) {
  const w = new ListWidget();
  w.backgroundColor = color('night');
  const t = label(w, text, 14);
  t.lineLimit = 4; t.centerAlignText();
  return w;
}

const WHY = { signin: 'افتح Scriptable وشغّل سكربت سعراتي عشان تدخل حسابك.', goal: 'افتح سعراتي وحدد هدفك اليومي أول.', steps: 'ما وصلني عدد الخطوات. تأكد من الاختصار.', server: 'ما قدرت أوصل لبياناتك. بيحاول مرة ثانية لحاله.' };
async function build() {
  const fm = FileManager.local(), file = fm.joinPath(fm.cacheDirectory(), 'saarati-last.json');
  let w;
  try {
    const v = await today();
    fm.writeString(file, JSON.stringify({ at: Date.now(), v }));
    w = draw(v);
  } catch (e) {
    console.log(String(e));
    let last = null;
    try { last = fm.fileExists(file) ? JSON.parse(fm.readString(file)) : null; } catch { /* unreadable */ }
    const at = last && new Date(last.at);
    // Offline: today's last numbers with their time. Never yesterday's.
    if (last && last.v.d === ymd() && !WHY_STOPS.includes(e.message)) w = draw(last.v, `آخر تحديث ${at.getHours()}:${String(at.getMinutes()).padStart(2, '0')}`);
    else w = message(WHY[e.message] || WHY.server);
  }
  w.url = read(LINK) || SITE;
  const next = new Date(Date.now() + 15 * 60e3), midnight = new Date();
  midnight.setHours(24, 1, 0, 0);
  w.refreshAfterDate = next < midnight ? next : midnight;
  return w;
}
const WHY_STOPS = ['signin', 'goal'];

async function menu() {
  if (!read(SAVED) && !(await signIn())) return;
  for (;;) {
    const a = new Alert();
    a.title = 'سعراتي';
    a.message = 'حسابك مربوط. أضف ودجت Scriptable للشاشة الرئيسية واختر هذا السكربت.';
    a.addAction('شوف الودجت');
    a.addAction('وش يفتح الودجت؟');
    a.addDestructiveAction('تسجيل الخروج');
    a.addCancelAction('إغلاق');
    const i = await a.present();
    if (i === 0) await (await build()).presentMedium();
    else if (i === 1) {
      const b = new Alert();
      b.title = 'وش يفتح الودجت؟';
      b.message = 'الصق رابط التشغيل من لايف كونتينر (Copy Launch URL). اتركه فاضي عشان يفتح الموقع.';
      b.addTextField('livecontainer://', read(LINK) || '');
      b.addAction('احفظ');
      b.addCancelAction('إلغاء');
      if (await b.present() === 0) {
        const v = b.textFieldValue(0).trim();
        if (!v) { if (Keychain.contains(LINK)) Keychain.remove(LINK); } else if (/^[a-z][a-z0-9+.-]*:\/\//i.test(v)) Keychain.set(LINK, v); else await tell('هذا مو رابط.');
      }
    } else if (i === 2) { Keychain.remove(SAVED); return; } else return;
  }
}

module.exports.run = async (input) => {
  if (input != null && input !== '') {
    // From Shortcuts: save the steps and hand back a short line.
    try { Script.setShortcutOutput(`انحفظت ${n0(await saveSteps(input))} خطوة.`); } catch (e) { Script.setShortcutOutput(WHY[e.message] || WHY.server); }
  } else if (config.runsInWidget) Script.setWidget(await build());
  else if (config.runsInApp) await menu();
  else Script.setShortcutOutput(WHY.steps);
  Script.complete();
};
