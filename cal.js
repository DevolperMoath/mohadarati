// The سعراتي line on the home page: what is left of today's calories.
import { client } from './store.js';

export async function calories() {
  const note = document.getElementById('cal-note'), n = new Date();
  const day = `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-${String(n.getDate()).padStart(2, '0')}`;
  try {
    const sb = await client();
    const [set, log] = await Promise.all([
      sb.from('items').select('data').match({ col: 'cal-set', id: 'me' }).maybeSingle(),
      sb.from('items').select('data').eq('col', 'cal-log').eq('data->>d', day),
    ]);
    if (set.error || log.error) throw set.error || log.error;
    if (!set.data) { note.textContent = 'حدد هدفك اليومي'; return; }
    const left = Math.round(log.data.reduce((a, r) => a + (r.data.meal === 'ex' ? r.data.k : -r.data.k), set.data.data.goal));
    note.textContent = left >= 0 ? `باقي ${left.toLocaleString('en-US')} سعرة اليوم` : `فوق الهدف بـ ${(-left).toLocaleString('en-US')} سعرة`;
  } catch (e) { console.warn(e); note.textContent = ''; }
}
