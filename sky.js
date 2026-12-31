// Draws the eclipse. It is still unless rise() is called.
const canvas = document.getElementById('sky');
const hero = document.getElementById('hero');
const gl = canvas.getContext('webgl', { alpha: false, antialias: false, preserveDrawingBuffer: true });
const FRAG = `precision highp float;
uniform vec2 size,mid;uniform float r,px,t;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
void main(){
 vec2 f=vec2(gl_FragCoord.x,size.y-gl_FragCoord.y),p=(f-mid)/r;p.y=-p.y;
 float d=length(p),o=d-1.,a=mix(-.35,.92,t);
 vec2 s=vec2(cos(a),sin(a));
 float face=.5+.5*dot(p/max(d,.001),s),lit=(.16+.84*face*face)*(.25+.75*t);
 vec3 c=vec3(.043,.047,.063),halo=vec3(.62,.70,.86),hot=vec3(1.,.965,.90);
 float out_=smoothstep(0.,2.5/r*px,o);
 c+=halo*out_*lit*(.50*exp(-o*7.5)+.17*exp(-o*2.1));
 c+=vec3(.92,.95,1.)*lit*exp(-pow(abs(o)*r/px/(1.2+1.6*face),1.5))*.95;
 c*=mix(.62,1.,out_);
 vec2 q=p-s;float e=length(q);
 c+=hot*t*(1.25*exp(-e*e*900.)+.42*exp(-e*13.)+.10*exp(-e*3.8));
 c+=halo*t*(.62*exp(-abs(q.y)*r/px*.85)+.10*exp(-abs(q.y)*r/px*.12))*exp(-abs(q.x)*.95);
 vec2 g=floor(f/px/46.);float k=h(g);
 if(k>.80&&d>1.04){vec2 w=(g+vec2(h(g+7.),h(g+13.))*.8+.1)*46.;float b=length(f/px-w);c+=vec3(.85,.9,1.)*exp(-b*b*2.2)*(k-.80)*3.2;}
 c+=(h(f+.5)-.5)/170.;
 gl_FragColor=vec4(c,1.);
}`;
let u, light = 1, frame;

function start() {
  const make = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const p = gl.createProgram();
  gl.attachShader(p, make(gl.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}'));
  gl.attachShader(p, make(gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return console.warn(gl.getProgramInfoLog(p));
  gl.useProgram(p);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.bindAttribLocation(p, 0, 'a');
  gl.vertexAttribPointer(gl.getAttribLocation(p, 'a'), 2, gl.FLOAT, false, 0, 0);
  u = Object.fromEntries(['size', 'mid', 'r', 'px', 't'].map((n) => [n, gl.getUniformLocation(p, n)]));
}
export function draw() {
  if (!u) return;
  const px = Math.min(devicePixelRatio || 1, 2), w = canvas.clientWidth, h = canvas.clientHeight;
  if (canvas.width !== Math.round(w * px)) canvas.width = Math.round(w * px);
  if (canvas.height !== Math.round(h * px)) canvas.height = Math.round(h * px);
  const top = hero.offsetTop, tall = hero.offsetHeight, phone = w <= 760;
  const r = phone ? Math.min(w * .32, 135) : Math.min(tall * .43, w * .215);
  const x = phone ? w / 2 : w * .29, y = phone ? top + r + 28 : top + tall * .5;
  gl.viewport(0, 0, canvas.width, canvas.height);
  gl.uniform2f(u.size, canvas.width, canvas.height);
  gl.uniform2f(u.mid, x * px, y * px);
  gl.uniform1f(u.r, r * px); gl.uniform1f(u.px, px); gl.uniform1f(u.t, light);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
}
export function dim() { light = 0.12; draw(); }
export function rise() {
  cancelAnimationFrame(frame);
  if (matchMedia('(prefers-reduced-motion:reduce)').matches) { light = 1; return draw(); }
  const from = light, t0 = performance.now();
  (function step(now) {
    const k = Math.min(Math.max((now - t0) / 1100, 0), 1);
    light = from + (1 - from) * (1 - (1 - k) ** 4);
    draw();
    if (k < 1) frame = requestAnimationFrame(step);
  })(t0);
}
if (gl) {
  start();
  canvas.addEventListener('webglcontextlost', (e) => e.preventDefault());
  canvas.addEventListener('webglcontextrestored', () => { start(); draw(); });
  new ResizeObserver(draw).observe(hero);
  addEventListener('resize', draw);
  draw();
}
