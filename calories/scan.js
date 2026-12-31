// Barcode camera. Uses the phone's own reader where there is one (Android); otherwise the bundled one (iPhone).
let own, zx;
const FORMATS = ['ean_13', 'ean_8', 'upc_a', 'upc_e'];
async function reader() {
  if (own === undefined) {
    own = null;
    try {
      const has = await window.BarcodeDetector?.getSupportedFormats();
      if (has?.includes('ean_13')) own = new window.BarcodeDetector({ formats: FORMATS.filter((f) => has.includes(f)) });
    } catch { /* use the bundled reader */ }
  }
  if (own) return async (img) => (await own.detect(img))[0]?.rawValue;
  zx ??= new Promise((ok, no) => {
    const s = document.createElement('script');
    s.src = new URL('./zxing/reader.js', import.meta.url).href;
    s.onload = () => {
      window.ZXingWASM.prepareZXingModule({ overrides: { locateFile: () => new URL('./zxing/reader.wasm', import.meta.url).href }, fireImmediately: true }).then(() => ok(window.ZXingWASM), no);
    };
    s.onerror = no;
    document.head.append(s);
  }).catch((e) => { zx = undefined; throw e; });
  const lib = await zx;
  return async (img) => (await lib.readBarcodes(img, { formats: ['EAN13', 'EAN8', 'UPCA', 'UPCE'], tryHarder: true, maxNumberOfSymbols: 1 })).find((r) => r.isValid)?.text;
}
export async function pixels(source, w, h, max) {
  const k = Math.min(1, max / Math.max(w, h)), c = document.createElement('canvas');
  c.width = Math.round(w * k); c.height = Math.round(h * k);
  const x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(source, 0, 0, c.width, c.height);
  return [c, x];
}
// Calls found(code) once. Returns a stop function.
export async function camera(video, found) {
  let live = true;
  const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
  const stop = () => { live = false; stream.getTracks().forEach((t) => t.stop()); video.srcObject = null; };
  try {
    video.srcObject = stream;
    await video.play();
    const read = await reader();
    let last;
    (async function loop() {
      while (live) {
        if (video.videoWidth) {
          try {
            const [c, x] = await pixels(video, video.videoWidth, video.videoHeight, 1000);
            const code = await read(x.getImageData(0, 0, c.width, c.height));
            // Two equal readings in a row, so a blurred frame can't give a wrong number.
            if (live && code && code === last) { stop(); navigator.vibrate?.(40); return found(code); }
            if (code) last = code;
          } catch (e) { console.warn(e); }
        }
        await new Promise((r) => setTimeout(r, 120));
      }
    })();
  } catch (e) { stop(); throw e; }
  return stop;
}
export async function shrink(file) {
  const url = URL.createObjectURL(file), img = new Image();
  try {
    img.src = url;
    await img.decode();
    const [c] = await pixels(img, img.naturalWidth, img.naturalHeight, 1280);
    return { url: c.toDataURL('image/jpeg', 0.82), mime: 'image/jpeg' };
  } finally { URL.revokeObjectURL(url); }
}
// Open Food Facts. Returns null when the product isn't there.
export async function product(code) {
  let r;
  try {
    r = await fetch(`https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(code)}.json?fields=product_name,product_name_ar,product_name_en,brands,serving_quantity,nutriments`, { signal: AbortSignal.timeout(15000) });
  } catch { throw new Error(navigator.onLine ? 'food' : 'offline'); }
  if (r.status === 404) return null;
  if (!r.ok) throw new Error('food');
  const x = (await r.json()).product, n = x?.nutriments;
  if (!n) return null;
  const num = (v) => (v !== '' && v != null && isFinite(v) ? Math.max(0, +v) : null);
  const k = num(n['energy-kcal_100g']) ?? (num(n.energy_100g) == null ? null : n.energy_100g / 4.184);
  if (k == null || k > 950) return null;
  const brand = (x.brands || '').split(',')[0].trim();
  const named = (s) => (s && brand && !s.toLowerCase().includes(brand.toLowerCase()) ? `${s} (${brand})` : s);
  const en = named(x.product_name_en || x.product_name) || brand || code, ar = named(x.product_name_ar) || en;
  const g = num(x.serving_quantity);
  return { ar, en, code, per: { k, p: num(n.proteins_100g) || 0, c: num(n.carbohydrates_100g) || 0, f: num(n.fat_100g) || 0, fi: num(n.fiber_100g), su: num(n.sugars_100g), na: num(n.sodium_100g) == null ? null : n.sodium_100g * 1000 }, portion: g > 0 && g < 2000 ? { ar: 'حصة', en: 'serving', g } : null };
}
