// The سعراتي line on the home page: what is left of today's calories.
import { client } from './store.js';

const today = (n = new Date()) => `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-${String(n.getDate()).padStart(2, '0')}`;

export async function calories() {
  const note = document.getElementById('cal-note'), day = today();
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
// The نشاطي line: today's steps and last night's sleep, as last saved.
export async function fitness() {
  const note = document.getElementById('fit-note'), day = today();
  try {
    const sb = await client();
    const { data, error } = await sb.from('items').select('col,data').eq('id', day).in('col', ['cal-steps', 'fit-sleep']);
    if (error) throw error;
    const n = data.find((r) => r.col === 'cal-steps')?.data.n, min = (data.find((r) => r.col === 'fit-sleep')?.data.list || []).reduce((a, x) => a + x.asleep, 0);
    note.textContent = [n && `${n.toLocaleString('en-US')} خطوة`, min && `نمت ${Math.floor(min / 60)} س ${min % 60} د`].filter(Boolean).join('، ');
  } catch (e) { console.warn(e); note.textContent = ''; }
}
