/* معاذ سبيس: كل الأشكال من نفس النقاط، والسكرول ينقلها من شكل لشكل.
   SPACE.start(canvas, scenes) ثم SPACE.setText('today', '12') لتغيير الرقم. */
window.SPACE = (() => {
const small = Math.min(screen.width, innerWidth) < 700, N = small ? 15000 : 26000;
const still = matchMedia('(prefers-reduced-motion:reduce)').matches;
const R = Math.random, mix = (a, b, t) => a + (b - a) * t, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);

/* ---------- الأشكال: كل نقطة x,y,z ورقم لون 0..2 ---------- */
function shuffle(a) { for (let i = N - 1; i > 0; i--) { const j = R() * (i + 1) | 0; for (let k = 0; k < 4; k++) { const t = a[i * 4 + k]; a[i * 4 + k] = a[j * 4 + k]; a[j * 4 + k] = t } } return a }
function fromFn(f) { const o = new Float32Array(N * 4); for (let i = 0; i < N; i++) o.set(f(i / N, i), i * 4); return shuffle(o) }
function textShape(lines, width, depth = .22) {
  const c = document.createElement('canvas'), W = c.width = 900, fs = 240, lh = 270, H = c.height = lh * lines.length + 130, x = c.getContext('2d', { willReadFrequently: true });
  x.textAlign = 'center'; x.direction = 'rtl'; x.textBaseline = 'middle';
  x.font = `800 ${fs}px Alexandria, "IBM Plex Sans Arabic", sans-serif`;
  const wide = Math.max(...lines.map(l => x.measureText(l).width)), k = Math.min(1.35, (W - 40) / wide);
  x.font = `800 ${fs * k}px Alexandria, "IBM Plex Sans Arabic", sans-serif`;
  lines.forEach((l, i) => x.fillText(l, W / 2, 65 + lh * (i + .5)));
  const d = x.getImageData(0, 0, W, H).data, w = W >> 1, h = H >> 1, lab = new Int32Array(w * h), area = [0], px = [], st = [];
  const on = i => d[((i / w | 0) * 2 * W + (i % w) * 2) * 4 + 3] > 110;
  // نفصل القطع المتصلة: النقط الصغيرة (نقاط الحروف) تاخذ لون ثاني
  for (let i = 0; i < w * h; i++) { if (!on(i)) continue; if (!lab[i]) { const id = area.length; area.push(0); lab[i] = id; st.push(i); while (st.length) { const p = st.pop(); area[id]++; for (const q of [p - 1, p + 1, p - w, p + w]) if (q >= 0 && q < w * h && !lab[q] && on(q)) { lab[q] = id; st.push(q) } } } px.push(i) }
  const big = Math.max(...area); let x0 = 1e9, x1 = 0, y0 = 1e9, y1 = 0;
  for (const p of px) { const a = p % w, b = p / w | 0; if (a < x0) x0 = a; if (a > x1) x1 = a; if (b < y0) y0 = b; if (b > y1) y1 = b }
  const s = width / Math.max(x1 - x0, (y1 - y0) * .9, 1), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  return fromFn(t => { const p = px[Math.min(px.length - 1, t * px.length + R() * 2 | 0)] || 0; return [(p % w + R() - cx) * s, -((p / w | 0) + R() - cy) * s, (R() - .5) * depth * 2, area[lab[p]] < big * .1 ? 1 : 0] });
}
const cone = (p, a, b, r1, r2 = r1) => { const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], x = p[0] - a[0], y = p[1] - a[1], z = p[2] - a[2], t = clamp((x * bx + y * by + z * bz) / (bx * bx + by * by + bz * bz)); return Math.hypot(x - bx * t, y - by * t, z - bz * t) - mix(r1, r2, t) };
const smin = (a, b, k) => { const h = clamp(.5 + .5 * (b - a) / k); return mix(b, a, h) - k * h * (1 - h) };
function fromSDF(f, box, color) { // نرمي نقاط عشوائية ثم نسحبها لسطح الشكل
  return fromFn(() => { for (let n = 0; n < 30; n++) { const p = box.map(b => mix(-b, b, R())); let d = 1;
    for (let k = 0; k < 7; k++) { d = f(p); if (Math.abs(d) < .008) break; const e = .01, g = [0, 1, 2].map(i => { const q = p.slice(); q[i] += e; return (f(q) - d) / e }), l = Math.hypot(...g) || 1; for (let i = 0; i < 3; i++) p[i] -= g[i] / l * d }
    if (Math.abs(d) < .03) return [...p, color(p)] } return [0, 0, 0, 0] });
}
const chain = (p, pts, r) => { let d = 9; for (let i = 1; i < pts.length; i++) d = Math.min(d, cone(p, pts[i - 1], pts[i], r)); return d };
const H = {
  muscle: p => { let d = smin(cone(p, [-.2, .2, 0], [.8, -1.6, .2], 1.2, .5), cone(p, [-.75, .1, .4], [.4, -1.2, .4], .9, .45), .35); d = smin(d, Math.hypot(p[0] + 1.35, p[1] - .65, p[2]) - .62, .16); return smin(d, Math.hypot(p[0] - .85, p[1] - .9, p[2] + .35) - .6, .16) },
  red: p => Math.min(chain(p, [[-.1, .9, .1], [-.3, 1.75, .1], [-.05, 2.3, 0], [.5, 2.4, -.25], [.95, 2.0, -.5], [1.05, 1.2, -.7]], .31), cone(p, [-.15, 2.4, 0], [-.35, 3.05, 0], .13), cone(p, [.2, 2.5, -.1], [.2, 3.15, -.1], .12), cone(p, [.55, 2.5, -.25], [.75, 3.05, -.25], .12)),
  blue: p => Math.min(chain(p, [[.3, .8, .65], [.42, 1.45, .5], [.8, 1.75, .15], [1.6, 1.85, -.1]], .27), cone(p, [.5, 1.6, .2], [-1.0, 1.5, -.45], .2), cone(p, [-1.3, .8, 0], [-1.25, 2.55, 0], .25), cone(p, [-1.25, .4, -.2], [-1.15, -1.25, -.3], .25))
};
const LAD = [[.25, .85], [.42, .1], [.72, -.7], [.9, -1.6]], RCA = [[-.35, .8], [-1.0, .3], [-1.15, -.35], [-.7, -.95]], DIA = [[.42, .1], [.95, -.25], [1.15, -.65]];
const near = (p, l) => { let d = 9; for (let i = 1; i < l.length; i++) d = Math.min(d, cone([p[0], p[1], 0], [...l[i - 1], 0], [...l[i], 0], 0)); return d };
const MAKE = {
  name: tall => tall ? textShape(['معاذ', 'سبيس'], 4.1) : textShape(['معاذ سبيس'], 11),
  today: () => textShape([SHAPE.todayText], 4.2, .3),
  heart: () => fromSDF(p => Math.min(H.muscle(p), H.red(p), H.blue(p)), [2, 3.3, 1.5], p => { const m = H.muscle(p), r = H.red(p), b = H.blue(p); if (m <= r && m <= b) return p[2] > .1 && Math.min(near(p, LAD), near(p, RCA), near(p, DIA)) < .06 ? 1 : 0; return r < b ? 1 : 2 }),
  moon: () => { // هلال: سطح كرة ناقص كرة ثانية، والبقع فوهات
    const crat = [[-1.5, .9, 1.4, .5], [-1.9, -.5, 1, .42], [-.9, -1.6, 1.3, .5], [-1.2, .1, 1.9, .3], [-.6, 1.9, 1, .32]], c = [1.15, .4, 0], big = 2.35, cut = 2.05;
    return fromFn(t => { if (t < .012) return [(R() - .5) * 15, (R() - .5) * 11, -1 - R() * 3, 2];
      for (;;) { const a = R() * 6.283, z = R() * 2 - 1, q = Math.sqrt(1 - z * z), n = [Math.cos(a) * q, Math.sin(a) * q, z];
        if (R() < big * big / (big * big + cut * cut * 1.7)) { const p = n.map(v => v * big); if (Math.hypot(p[0] - c[0], p[1] - c[1], p[2] * .5) > cut) return [...p, crat.some(k => Math.hypot(p[0] - k[0], p[1] - k[1], p[2] - k[2]) < k[3]) ? 1 : 0] }
        else { const p = n.map((v, i) => v * cut * (i > 1 ? 2 : 1) + c[i]); if (Math.hypot(...p) < big) return [...p, 0] } } }) },
  tally: () => fromFn(t => { const red = t > .74, u = R(), a = R() * 6.283, r = .15 * (1 - Math.pow(Math.abs(u * 2 - 1), 9) * .7); let x, y; if (red) { x = mix(-2.6, 2.6, u); y = mix(-1.25, 1.2, u) + Math.sin(u * 5) * .1 } else { const k = Math.min(3, t / .74 * 4 | 0); y = mix(-1.95, 1.95, u) + [.05, -.12, .1, -.02][k]; x = -1.65 + k * 1.1 + Math.sin(u * 3 + k * 2) * .07 + (u - .5) * [.12, -.1, .16, .02][k] } return red ? [x - Math.sin(a) * r * .4, y + Math.sin(a) * r, .3 + Math.cos(a) * r, 1] : [x + Math.sin(a) * r, y, Math.cos(a) * r, 0] }),
  drop: () => fromFn(t => { const a = R() * 6.283; if (t > .8) { const k = R() * 3 | 0, r = 1.1 + k * .75 + (R() - .5) * .09; return [Math.cos(a) * r, -2.3, Math.sin(a) * r, 2] } const v = Math.acos(1 - 2 * R()), r = 1.55 * Math.sin(v) * Math.pow(Math.sin(v / 2), 1.5), y = Math.cos(v) * 2.15 + .25; return [Math.cos(a) * r, y, Math.sin(a) * r, Math.hypot(Math.cos(a) * r + .72, (y + .35) * .5) < .2 && Math.sin(a) > 0 ? 1 : 0] }),
  bars: () => fromFn(t => { const k = Math.min(8, t * 9 | 0), a = R() * 6.283, cap = R(); return [-2.2 + k * .55 + Math.cos(a) * .19, (cap * 2 - 1) * 1.9, Math.sin(a) * .19, k % 4 === 2 ? 1 : 0] }),
  floor: () => { const n = Math.ceil(Math.sqrt(N)); return fromFn((t, i) => [((i % n) / n - .5) * 26, -2.6, ((i / n | 0) / n) * 15 - 12, i % 53 ? 0 : 1]) }
};
const SHAPE = { todayText: '0' };

/* ---------- الرسم ---------- */
const VS = `precision highp float;attribute vec4 a,b;attribute vec3 r;uniform mat3 RA,RB;uniform vec3 OA,OB,PA[3],PB[3];uniform vec2 S,Z,half_,M;uniform float T,time,px;uniform vec2 mode;varying vec3 col;varying float sh;
vec3 pose(vec3 p,mat3 m,vec3 o,float s,float md){
 if(md>1.5){p.y+=.22*sin(p.x*.8+time*.9)+.22*cos(p.z*.9+time*.7);}
 else if(md>.5){float k=floor((p.x+2.475)/.55);p.y*=.3+.7*abs(sin(time*1.7+k*1.3)*cos(time*.9+k*.7));}
 return m*p*s+o;}
void main(){float e=clamp(T*1.8-r.x*.8,0.,1.);e=e*e*(3.-2.*e);float mid=sin(3.14159*e);
 vec3 A=pose(a.xyz,RA,OA,S.x,mode.x),B=pose(b.xyz,RB,OB,S.y,mode.y),p=mix(A,B,e);
 float an=r.y*6.283+e*4.;p+=mid*vec3(cos(an)*(half_.x*.35+1.),sin(an)*2.6,(r.z-.35)*7.)*(.25+r.z*.75);
 p+=.012*vec3(sin(time*1.3+r.x*40.),cos(time*1.1+r.y*40.),0.);
 vec2 d=p.xy-M;float q=length(d);p+=vec3(d/(q+.001),.7)*.75*exp(-q*q*1.6);
 float w=max((14.-p.z)/14.,.12);gl_Position=vec4(p.x/half_.x,p.y/half_.y,-p.z/24.*w,w);
 gl_PointSize=mix(Z.x,Z.y,e)*(.8+.4*r.z)*px/w*(1.+mid*.5);
 vec3 ca=a.w<.5?PA[0]:a.w<1.5?PA[1]:PA[2],cb=b.w<.5?PB[0]:b.w<1.5?PB[1]:PB[2];col=mix(ca,cb,smoothstep(.35,.65,e));sh=clamp(.9+(p.z-mix(OA.z,OB.z,e))*.13,.55,1.12);}`;
const FS = `precision mediump float;varying vec3 col;varying float sh;void main(){vec2 d=gl_PointCoord*2.-1.;float q=dot(d,d);if(q>1.)discard;vec3 n=vec3(d.x,-d.y,sqrt(1.-q));float l=max(dot(n,vec3(-.42,.66,.62)),0.);gl_FragColor=vec4(col*(.6+.5*l)*sh+.22*pow(l,18.),1.);}`;
const BV = `attribute vec2 v;varying vec2 u;uniform vec2 half_;void main(){u=v*half_;gl_Position=vec4(v,.999,1.);}`;
const BF = `precision highp float;varying vec2 u;uniform vec3 c0,c1;uniform vec2 o;uniform float rad;void main(){vec2 d=u-o;float an=atan(d.y,d.x);float q=length(d)+.12*sin(an*5.+rad)*min(rad,1.);gl_FragColor=vec4(mix(c1,c0,smoothstep(rad-.02,rad+.02,q)),1.);}`;
let gl, P, Q, L = {}, bufs = {}, rnd, quad, scenes = [], cv, W, Hh, half = [1, 1], tall = null, pos = 0, target = 0, marks = [], ptr = [99, 99], ptrT = [99, 99], t0 = performance.now(), onScene = () => {}, last = -1, ok = false;
function prog(v, f) { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h) } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p)); return p }
const loc = (p, n) => (L[n + (p === P ? 'p' : 'q')] ??= gl.getUniformLocation(p, n));
function load(name) { const b = bufs[name] ||= gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, MAKE[name](tall), gl.STATIC_DRAW) }
function setup() {
  L = {}; bufs = {}; P = prog(VS, FS); Q = prog(BV, BF);
  rnd = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, rnd); gl.bufferData(gl.ARRAY_BUFFER, Float32Array.from({ length: N * 3 }, R), gl.STATIC_DRAW);
  quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enable(gl.DEPTH_TEST);
}
function measure() {
  const vh = innerHeight; marks = scenes.map(s => s.el.offsetParent === null ? null : s.el.getBoundingClientRect().top + scrollY); // مكان بداية كل قسم
  target = where(vh);
}
function where(vh) { let v = 0; for (let i = 1; i < marks.length; i++) { if (marks[i] == null) break; const t = clamp((scrollY - (marks[i] - vh)) / vh); if (t <= 0) break; v = i - 1 + t } return v }
function resize() {
  const w = cv.clientWidth, h = cv.clientHeight; if (!w || (w === W && h === Hh)) return measure(); W = w; Hh = h;
  const dpr = Math.min(devicePixelRatio || 1, 2), asp = w / h; cv.width = w * dpr; cv.height = h * dpr; half = [5 * asp, 5];
  const tl = asp < .85; if (tl !== tall) { tall = tl; if (ok) load('name') } measure();
}
const rot = (y, x) => { const c = Math.cos(y), s = Math.sin(y), d = Math.cos(x), e = Math.sin(x); return [c, s * e, -s * d, 0, d, e, s, -c * e, c * d] };
function pose(i, time, local) { // مكان وحجم ودوران كل شكل حسب الشاشة
  const s = scenes[i], n = s.shape, asp = half[0] / 5; let o, k, y = 0, x = 0; const sway = still ? 0 : Math.sin(time * .5);
  if (n === 'floor') return { o: [0, 0, 0], k: 1, m: rot(0, .12), z: .085 };
  if (n === 'name') { k = tall ? Math.min(1, half[0] * 2 / 4.6) : Math.min(1.15, half[0] * 2 / 13); o = [0, tall ? 1.35 : .9, 0]; y = sway * .1 + local * .9; x = -.05 }
  else { k = tall ? Math.min(.86, half[0] * 2 / 5.6) : Math.min(1.12, asp * .8); o = tall ? [0, 1.75, 0] : [-half[0] * .42, .1, 0];
    if (n === 'today') { y = sway * .16 + local * .7 } if (n === 'heart') { y = -.15 + sway * .35 + local * 1.2; const b = still ? 0 : (time * 1.15) % 1; k *= .84 * (1 + .05 * Math.exp(-Math.pow((b - .12) * 14, 2)) + .03 * Math.exp(-Math.pow((b - .36) * 14, 2))); o[1] -= .25 * k }
    if (n === 'moon') { y = sway * .18 + local * .5; x = .1 } if (n === 'tally') { y = .3 * sway + local * .5; x = -.1 } if (n === 'drop') { y = time * (still ? 0 : .25) + local; x = .32; o[1] += still ? 0 : Math.sin(time * 1.1) * .08 } if (n === 'bars') { y = .35 + sway * .25 + local * .5; x = .12 } }
  return { o, k, m: rot(y, x), z: { name: tall ? .072 : .1, today: .085, heart: .088, moon: .092, tally: .088, drop: .085, bars: .08 }[n] };
}
function frame(now) {
  requestAnimationFrame(frame); if (!ok || document.hidden || gl.isContextLost()) return; const time = still ? 1 : (now - t0) / 1000;
  pos = still ? Math.round(target) : Math.abs(target - pos) < .0005 ? target : pos + (target - pos) * .13; for (const k of [0, 1]) ptr[k] += (ptrT[k] - ptr[k]) * .2;
  const max = scenes.length - 1, i = Math.min(Math.floor(pos), max - 1), t = pos - i, A = scenes[i], B = scenes[i + 1], a = pose(i, time, t), b = pose(i + 1, time, t - 1), k = smooth(clamp((t - .28) / .5));
  gl.viewport(0, 0, cv.width, cv.height); gl.clear(gl.DEPTH_BUFFER_BIT);
  gl.useProgram(Q); gl.disable(gl.DEPTH_TEST); gl.bindBuffer(gl.ARRAY_BUFFER, quad); const v = gl.getAttribLocation(Q, 'v'); for (let j = 0; j < 3; j++) j === v ? gl.enableVertexAttribArray(j) : gl.disableVertexAttribArray(j); gl.vertexAttribPointer(v, 2, gl.FLOAT, false, 0, 0);
  gl.uniform2fv(loc(Q, 'half_'), half); gl.uniform3fv(loc(Q, 'c0'), A.rgb); gl.uniform3fv(loc(Q, 'c1'), B.rgb); gl.uniform2f(loc(Q, 'o'), b.o[0], b.o[1]); gl.uniform1f(loc(Q, 'rad'), k * (Math.hypot(...half) + Math.hypot(b.o[0], b.o[1]) + .4) - .15); gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.enable(gl.DEPTH_TEST); gl.useProgram(P);
  for (const [n, bf, s] of [['a', bufs[A.shape], 4], ['b', bufs[B.shape], 4], ['r', rnd, 3]]) { const l = gl.getAttribLocation(P, n); gl.bindBuffer(gl.ARRAY_BUFFER, bf); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, s, gl.FLOAT, false, 0, 0) }
  const md = s => s.shape === 'floor' ? 2 : s.shape === 'bars' ? 1 : 0;
  gl.uniformMatrix3fv(loc(P, 'RA'), false, a.m); gl.uniformMatrix3fv(loc(P, 'RB'), false, b.m); gl.uniform3fv(loc(P, 'OA'), a.o); gl.uniform3fv(loc(P, 'OB'), b.o); gl.uniform2f(loc(P, 'S'), a.k, b.k); gl.uniform2f(loc(P, 'Z'), a.z, b.z); gl.uniform2f(loc(P, 'mode'), md(A), md(B));
  gl.uniform3fv(loc(P, 'PA'), A.pal); gl.uniform3fv(loc(P, 'PB'), B.pal); gl.uniform2fv(loc(P, 'half_'), half); gl.uniform2fv(loc(P, 'M'), ptr); gl.uniform1f(loc(P, 'T'), t); gl.uniform1f(loc(P, 'time'), time % 1000); gl.uniform1f(loc(P, 'px'), cv.height / 10);
  gl.drawArrays(gl.POINTS, 0, N);
}
const smooth = x => x * x * (3 - 2 * x);
function tell() { const c = Math.round(target); if (c !== last) { last = c; onScene(c) } }
return {
  async start(canvas, list, cb) {
    cv = canvas; onScene = cb; scenes = list.map(s => ({ ...s, rgb: hex(s.bg), pal: s.dots.flatMap(hex) }));
    addEventListener('scroll', () => { target = where(innerHeight); tell() }, { passive: true });
    new ResizeObserver(() => { resize(); tell() }).observe(document.body); addEventListener('resize', resize);
    const move = e => { ptrT = [(e.clientX / W * 2 - 1) * half[0], (1 - e.clientY / Hh * 2) * half[1]] };
    addEventListener('pointermove', move, { passive: true }); for (const n of ['pointerup', 'pointercancel']) addEventListener(n, e => { if (e.pointerType !== 'mouse') ptrT = [99, 99] }, { passive: true }); document.addEventListener('mouseleave', () => ptrT = [99, 99]);
    try { gl = cv.getContext('webgl', { alpha: false, antialias: false, powerPreference: 'high-performance' }) } catch (e) {}
    resize(); pos = target; tell();
    if (!gl) { document.documentElement.classList.add('nogl'); return }
    try { await Promise.race([document.fonts.load('800 100px Alexandria', 'معاذ سبيس 0123456789'), new Promise(r => setTimeout(r, 3500))]) } catch (e) {}
    const boot = async () => { ok = false; setup(); for (const s of scenes) { load(s.shape); await new Promise(r => setTimeout(r)); } ok = true };
    cv.addEventListener('webglcontextlost', e => { e.preventDefault(); ok = false }); cv.addEventListener('webglcontextrestored', boot);
    try { await boot() } catch (e) { console.error(e); document.documentElement.classList.add('nogl'); return }
    requestAnimationFrame(frame); document.documentElement.classList.add('lit');
  },
  setText(t) { t = String(t); if (SHAPE.todayText === t) return; SHAPE.todayText = t; if (ok) load('today') },
  measure
};
})();
