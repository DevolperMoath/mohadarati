// Daily goal: Mifflin-St Jeor resting energy x activity, plus or minus the weekly aim (7700 kcal per kg).
export const ACT = { a1: 1.2, a2: 1.375, a3: 1.55 };
export const AIM = { lose2: -550, lose1: -275, keep: 0, gain: 275 };
export const floor = (sex) => (sex === 'female' ? 1200 : 1500);
export function suggest({ sex, age, cm, kg, act, aim }) {
  const rest = 10 * kg + 6.25 * cm - 5 * age + (sex === 'female' ? -161 : 5);
  return Math.max(floor(sex), Math.round((rest * ACT[act] + AIM[aim]) / 10) * 10);
}
// What the body actually used, from food logged and weight change over up to four weeks.
// days: [{ in, out }] for complete logged days; points: [[day number, kg]].
export const NEED = { days: 10, weights: 4, span: 14 };
export function learn(days, points, me) {
  const span = points.length ? points.at(-1)[0] - points[0][0] : 0;
  if (days.length < NEED.days || points.length < NEED.weights || span < NEED.span) return { ready: false, span };
  const mean = (l) => l.reduce((a, b) => a + b, 0) / l.length, mx = mean(points.map((p) => p[0])), my = mean(points.map((p) => p[1]));
  const slope = points.reduce((a, [x, y]) => a + (x - mx) * (y - my), 0) / points.reduce((a, [x]) => a + (x - mx) ** 2, 0);
  const used = mean(days.map((d) => d.in)) - slope * 7700, base = used - mean(days.map((d) => d.out));
  const { kg, cm, age, sex, act, aim } = me, usual = (10 * kg + 6.25 * cm - 5 * age + (sex === 'female' ? -161 : 5)) * ACT[act];
  // Far from any normal value means missing entries, not an unusual body.
  if (base < usual * 0.7 || base > usual * 1.45) return { ready: true, odd: true };
  const step = AIM[aim] < 0 && kg / (cm / 100) ** 2 < 18.5 ? 0 : AIM[aim];
  return { ready: true, used: Math.round(used / 10) * 10, goal: Math.max(floor(sex), Math.round((base + step) / 10) * 10) };
}
// Grams of protein, carbs and fat that add up to kcal. widget.js has a copy: change both together.
// pins: [[key, grams], ...], oldest first, for amounts the person fixed. The rest share what is left in the
// usual proportions. If the fixed ones don't fit together, the newest wins. `kept` lists the ones that held.
export const KCAL = { p: 4, c: 4, f: 9 };
export function macros(kcal, kg, cm, pins = []) {
  const lean = Math.min(kg, 25 * (cm / 100) ** 2), usual = { p: Math.min(1.6 * lean * 4, kcal * 0.35), f: kcal * 0.28 };
  usual.c = Math.max(0, kcal - usual.p - usual.f);
  let kept = pins.slice(-2);
  const spent = () => kept.reduce((a, [k, g]) => a + g * KCAL[k], 0);
  while (kept.length > 1 && spent() > kcal) kept = kept.slice(1);
  const out = Object.fromEntries(kept), open = ['p', 'f', 'c'].filter((k) => !(k in out)), over = spent() > kcal;
  let rest = Math.max(0, kcal - spent()), parts = open.reduce((a, k) => a + usual[k], 0);
  open.forEach((k, i) => {
    out[k] = Math.round((i === open.length - 1 ? rest : rest * usual[k] / parts) / KCAL[k]);
    rest = Math.max(0, rest - out[k] * KCAL[k]); parts -= usual[k];
  });
  return { ...out, kept, over };
}
