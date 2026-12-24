/* خانة استرجاع ستريك سناب
   الإضافة للموقع: <script src="streak.js" defer></script>
   زر 🔥 صغير باهت أسفل الهيدر يفتح الخانة. وإذا فيه <div id="streak-box"></div> تظهر الخانة داخله مباشرة.
   بياناتك تنحفظ في حسابك على الموقع وتتزامن بين أجهزتك، وما هي مكتوبة في هذا الملف. */
(() => {
  const KEY = 'streakBox.v1';
  const FORM = 'https://help.snapchat.com/hc/en-us/requests/new';
  const WAIT = 2 * 60 * 60 * 1000; // سناب يطلب انتظار ساعتين قبل طلب ثاني

  let mem = { me: null, friends: [] };
  const load = () => {
    try {
      const d = JSON.parse(localStorage.getItem(KEY));
      if (d && Array.isArray(d.friends)) mem = d;
    } catch (e) {}
  };
  const store = () => { try { localStorage.setItem(KEY, JSON.stringify(mem)); return true; } catch (e) { return false; } };

  // المزامنة: settings/streak في قاعدة بيانات الموقع، والأحدث هو اللي يعتمد
  let ref = null, synced = false;
  const push = async () => {
    if (!synced) return false;
    try { await ref.set({ me: mem.me, friends: mem.friends, t: mem.t }); return true; } catch (e) { return false; }
  };
  const save = () => { mem.t = Date.now(); const kept = store(); return push().then(up => up ? 'cloud' : kept ? 'local' : ''); };
  const pull = snap => {
    synced = true;
    const c = snap.exists ? snap.data() : null, mine = mem.t || 0;
    if (c && c.t === mine) return;
    const old = !mem.t; // محفوظات قبل المزامنة: ندمجها بدل ما تضيع
    if (c && c.t > mine) {
      const local = mem;
      mem = { me: c.me || local.me, friends: c.friends || [], t: c.t };
      const extra = old ? local.friends.filter(f => !mem.friends.some(g => g.user === f.user)) : [];
      if (extra.length || (!c.me && local.me)) { mem.friends = [...mem.friends, ...extra].slice(0, 12); save(); } else store();
    } else if (mem.me || mem.friends.length) {
      if (c && !mem.me) mem.me = c.me;
      save();
    }
    if ($('me').hidden) chips();
    else if (mem.me && !$('u').value && !$('e').value && !$('p').value) { say('لقيت بياناتك محفوظة في حسابك.'); view(false); }
  };
  const connect = async () => {
    try {
      const db = window.claude && await window.claude.use('db');
      if (!db) return;
      ref = db.doc('settings/streak');
      ref.onSnapshot(pull);
    } catch (e) {}
  };

  const digits = s => s.replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d));
  const strip = s => digits(s).replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '').trim();
  const cleanUser = s => strip(s).replace(/^(https?:\/\/)?(www\.)?snapchat\.com\/(add|@)?\/?/i, '').replace(/^@/, '').replace(/[/?#].*$/, '').toLowerCase();
  const okUser = u => /^[a-z][a-z0-9._-]{1,14}$/.test(u);
  const cleanPhone = s => {
    let p = strip(s).replace(/[^\d+]/g, '');
    if (p.startsWith('00')) p = '+' + p.slice(2);
    if (/^05\d{8}$/.test(p)) p = '+966' + p.slice(1);
    else if (/^5\d{8}$/.test(p)) p = '+966' + p;
    else if (/^966\d{9}$/.test(p)) p = '+' + p;
    return p;
  };
  const link = friend => FORM + '?' + new URLSearchParams({
    co: 'true', ticket_form_id: '149423',
    tf_24281229: mem.me.user,
    tf_24335325: mem.me.email,
    tf_anonymous_requester_email: mem.me.email,
    tf_24369716: mem.me.phone,
    tf_24369736: friend
  });

  const host = document.createElement('div');
  const root = host.attachShadow({ mode: 'open' });
  root.innerHTML = `
<style>
*{box-sizing:border-box}
[hidden]{display:none!important}
.box{direction:rtl;max-width:520px;background:var(--card,light-dark(#fff,#151c30));color:var(--ink,light-dark(#141a2e,#eef0f6));border:1px solid var(--line,light-dark(#e4dfd4,#252e48));border-radius:var(--r,16px);padding:14px 16px;font:500 16px/1.6 var(--fb,system-ui,sans-serif)}
.open{width:44px;height:44px;padding:0;font-size:16px;line-height:1;opacity:.3;filter:grayscale(1);transition:opacity .15s}
.open:hover,.open:focus-visible{opacity:1;filter:none}
dialog{width:min(440px,calc(100vw - 32px));padding:0;border:0;background:none;color:inherit;margin:12vh auto auto}
dialog::backdrop{background:rgba(5,8,20,.6)}
dialog .box{max-width:none;background:linear-gradient(var(--card,light-dark(#fff,#151c30)),var(--card,light-dark(#fff,#151c30))),var(--bg,light-dark(#f4f1ea,#0c1120))}
.acts{display:flex;gap:12px}
.top{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:10px}
h2{margin:0;font:700 18px/1.4 var(--fd,inherit)}
form{margin:0}
.go{display:flex;gap:8px}
input{width:100%;min-width:0;min-height:46px;padding:8px 12px;font:inherit;color:inherit;background:var(--soft,light-dark(#eeeae0,#1c2440));border:1px solid var(--line,light-dark(#e4dfd4,#252e48));border-radius:min(var(--r,16px),12px);direction:ltr;text-align:left}
#f::placeholder{direction:rtl;text-align:right}
button{font:inherit;color:inherit;cursor:pointer;background:none;border:0}
.main{flex:none;min-height:46px;padding:8px 20px;font-weight:700;background:var(--ink,light-dark(#141a2e,#eef0f6));color:var(--bg,light-dark(#f4f1ea,#0c1120));border-radius:min(var(--r,16px),12px)}
.link{min-height:44px;padding:0 4px;font-size:15px;text-decoration:underline;text-underline-offset:4px}
:focus-visible{outline:2px solid currentColor;outline-offset:2px}
.chips{display:flex;overflow-x:auto;gap:8px;margin-top:10px}
.chips:empty{display:none}
.chip{display:inline-flex;flex:none;align-items:center;border:1px solid var(--line,light-dark(#e4dfd4,#252e48));border-radius:min(var(--r,16px),12px)}
.chip button{min-height:44px;padding:0 12px}
.chip .x{min-width:40px;padding:0;color:var(--mute,light-dark(#5f6680,#98a0b8));font-size:18px}
.msg{margin:10px 0 0;font-size:15px}
.msg:empty{display:none}
.hint{margin:0 0 10px;font-size:15px;color:var(--mute,light-dark(#5f6680,#98a0b8))}
label{display:block;margin-bottom:10px;font-size:15px}
label input{margin-top:4px;font-size:16px}
</style>
<button class="open" id="open" type="button" aria-label="استرجاع الستريك" title="استرجاع الستريك">🔥</button>
<dialog id="dlg" aria-labelledby="t">
<section class="box" aria-labelledby="t">
  <div class="top"><h2 id="t">🔥 استرجاع الستريك</h2><span class="acts"><button class="link" id="edit" type="button">بياناتي</button><button class="link" id="close" type="button">إغلاق</button></span></div>
  <form id="me" hidden novalidate>
    <p class="hint">تعبيها مرة وحدة، وتطلع لك في كل أجهزتك.</p>
    <label>يوزرك في سناب<input id="u" autocomplete="off" autocapitalize="none" spellcheck="false"></label>
    <label>إيميل حسابك في سناب<input id="e" type="email" autocomplete="email" autocapitalize="none"></label>
    <label>جوالك<input id="p" type="tel" autocomplete="tel" placeholder="05xxxxxxxx"></label>
    <button class="main" type="submit">حفظ</button>
  </form>
  <div id="use" hidden>
    <form class="go" id="gof" novalidate>
      <input id="f" aria-label="يوزر صديقك" placeholder="يوزر اللي ضاع ستريكك معه" autocomplete="off" autocapitalize="none" spellcheck="false" enterkeyhint="go">
      <button class="main" type="submit">استرجاع</button>
    </form>
    <div class="chips" id="chips"></div>
  </div>
  <p class="msg" id="msg" role="status"></p>
</section>
</dialog>`;
  const $ = id => root.getElementById(id);
  const say = t => { $('msg').textContent = t; };

  const chips = () => {
    $('chips').replaceChildren(...mem.friends.map(({ user }) => {
      const c = document.createElement('span'); c.className = 'chip';
      const b = document.createElement('button'); b.type = 'button'; b.dir = 'ltr'; b.textContent = user;
      b.onclick = () => { $('f').value = user; say(waiting(user)); $('f').focus(); };
      const x = document.createElement('button'); x.type = 'button'; x.className = 'x'; x.textContent = '×';
      x.setAttribute('aria-label', 'حذف ' + user);
      x.onclick = () => { load(); mem.friends = mem.friends.filter(f => f.user !== user); save(); chips(); };
      c.append(b, x); return c;
    }));
  };
  const waiting = user => {
    const f = mem.friends.find(f => f.user === user);
    const left = f ? f.at + WAIT - Date.now() : 0;
    return left > 0 ? `فتحت الفورم لـ ${user} قبل شوي. إذا أرسلته، سناب يطلب تنتظر ${Math.ceil(left / 60000)} دقيقة قبل طلب ثاني.` : '';
  };
  const view = editing => {
    $('me').hidden = !editing; $('use').hidden = editing;
    $('edit').textContent = editing ? 'رجوع' : 'بياناتي';
    if (editing && mem.me) { $('u').value = mem.me.user; $('e').value = mem.me.email; $('p').value = mem.me.phone; }
    chips();
  };

  $('edit').onclick = () => { say(''); view($('me').hidden); };
  $('me').onsubmit = async ev => {
    ev.preventDefault();
    const user = cleanUser($('u').value), email = strip($('e').value), phone = cleanPhone($('p').value);
    if (!okUser(user)) { say('تأكد من يوزرك: حروف إنجليزية وأرقام بدون مسافات.'); return $('u').focus(); }
    if (!/^\S+@\S+\.\S+$/.test(email)) { say('تأكد من الإيميل.'); return $('e').focus(); }
    if (!/^\+\d{8,15}$/.test(phone)) { say('تأكد من الجوال، مثل 05xxxxxxxx أو مع مفتاح الدولة.'); return $('p').focus(); }
    load(); mem.me = { user, email, phone };
    const saving = save(); view(false);
    const kept = await saving;
    say(kept === 'cloud' ? 'انحفظت بياناتك في حسابك. اضغط استرجاع.' : kept ? 'انحفظت على هذا الجهاز، وتتزامن مع أجهزتك إذا اتصل الموقع بحسابك.' : 'المتصفح ما سمح بالحفظ، فبتحتاج تعبيها مرة ثانية إذا قفلت الصفحة.');
  };
  $('gof').onsubmit = ev => {
    ev.preventDefault();
    const user = cleanUser($('f').value);
    if (!okUser(user)) { say('تأكد من يوزر صديقك: حروف إنجليزية وأرقام بدون مسافات.'); return $('f').focus(); }
    load();
    if (!mem.me) { view(true); say('عبّ بياناتك أول مرة، وبعدها ترجع تضغط استرجاع.'); return $('u').focus(); }
    const a = document.createElement('a');
    a.href = link(user); a.target = '_blank'; a.rel = 'noopener noreferrer'; a.click();
    mem.friends = [{ user, at: Date.now() }, ...mem.friends.filter(f => f.user !== user)].slice(0, 12);
    save(); chips(); $('f').value = '';
    say('انفتح فورم سناب معبّى. راجعه واضغط Submit، والرد يوصلك على الإيميل.');
  };

  const mount = () => {
    load();
    const slot = document.getElementById('streak-box');
    if (slot) { $('open').remove(); $('close').remove(); $('dlg').replaceWith(root.querySelector('.box')); slot.append(host); }
    else {
      const hero = document.querySelector('.hero');
      host.style.cssText = `position:absolute;left:4px;bottom:4px;z-index:3;color:${hero ? 'inherit' : 'var(--ink)'}`;
      (hero || document.body).append(host);
      const dlg = $('dlg');
      $('open').onclick = () => { say(''); view(false); dlg.showModal(); $('f').focus(); };
      $('close').onclick = () => dlg.close();
      dlg.onclick = e => { if (e.target === dlg) dlg.close(); };
    }
    view(false);
    connect();
  };
  document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', mount) : mount();
})();
