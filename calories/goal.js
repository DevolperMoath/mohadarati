// Daily goal: Mifflin-St Jeor resting energy x activity, plus or minus the weekly aim (7700 kcal per kg).
export const ACT = { a1: 1.2, a2: 1.375, a3: 1.55 };
export const AIM = { lose2: -550, lose1: -275, keep: 0, gain: 275 };
export const floor = (sex) => (sex === 'female' ? 1200 : 1500);
export function suggest({ sex, age, cm, kg, act, aim }) {
  const rest = 10 * kg + 6.25 * cm - 5 * age + (sex === 'female' ? -161 : 5);
  return Math.max(floor(sex), Math.round((rest * ACT[act] + AIM[aim]) / 10) * 10);
}
export function macros(kcal, kg, cm) {
  const lean = Math.min(kg, 25 * (cm / 100) ** 2);
  const p = Math.round(Math.min(1.6 * lean, (kcal * 0.35) / 4)), f = Math.round((kcal * 0.28) / 9);
  return { p, f, c: Math.max(0, Math.round((kcal - p * 4 - f * 9) / 4)) };
}
