// Bends what is behind the search box at its rim, like thick glass. Only Chromium browsers
// can do this; the others keep the blurred glass from style.css.
const NS = 'http://www.w3.org/2000/svg', RIM = 26, PULL = 90;
const able = !!navigator.userAgentData?.brands.some((b) => b.brand === 'Chromium');
let size = '', image, count = 0;

// Red and green hold how far each point looks sideways and up or down; 128 is not at all.
function map(w, h, r) {
  const c = document.createElement('canvas'), g = c.getContext('2d');
  c.width = w; c.height = h;
  const px = g.createImageData(w, h);
  const far = (x, y) => {
    const a = Math.abs(x - w / 2) - w / 2 + r, b = Math.abs(y - h / 2) - h / 2 + r;
    return r - Math.hypot(Math.max(a, 0), Math.max(b, 0)) - Math.min(Math.max(a, b), 0);
  };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const X = x + 0.5, Y = y + 0.5, i = (y * w + x) * 4;
    const nx = far(X + 1, Y) - far(X - 1, Y), ny = far(X, Y + 1) - far(X, Y - 1), n = Math.hypot(nx, ny) || 1;
    const m = Math.max(0, 1 - Math.max(0, far(X, Y)) / RIM) ** 2.2;
    px.data[i] = 128 + 127 * m * nx / n;
    px.data[i + 1] = 128 + 127 * m * ny / n;
    px.data[i + 2] = 128; px.data[i + 3] = 255;
  }
  g.putImageData(px, 0, 0);
  return c.toDataURL();
}
const make = (name, attrs, ...kids) => {
  const el = document.createElementNS(NS, name);
  for (const k in attrs) el.setAttribute(k, attrs[k]);
  el.append(...kids);
  return el;
};
export function lens(el) {
  if (!able) return;
  const w = el.offsetWidth, h = el.offsetHeight;
  if (!w || size === `${w} ${h}`) return;
  size = `${w} ${h}`;
  const id = `lens-${++count}`, box = { x: 0, y: 0, width: w, height: h };
  const svg = make('svg', { width: 0, height: 0, 'aria-hidden': 'true', class: 'lens' },
    make('filter', { id, ...box, filterUnits: 'userSpaceOnUse', 'color-interpolation-filters': 'sRGB' },
      make('feImage', { ...box, href: map(w, h, Math.min(36, h / 2)), preserveAspectRatio: 'none', result: 'm' }),
      make('feDisplacementMap', { in: 'SourceGraphic', in2: 'm', scale: PULL, xChannelSelector: 'R', yChannelSelector: 'G' })));
  image?.remove(); image = svg;
  document.body.append(svg);
  el.style.backdropFilter = `blur(1.5px) url(#${id}) saturate(1.5) brightness(1.15)`;
}
