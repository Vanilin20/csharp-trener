// Що пропонуємо після задачі: спершу нагадування, а коли серія вже тримається, віджет. Кожне по разу, після відмови більше не питаємо.
import { fieldView } from './field.js';
import { field } from './remind.js';
import { stateOf, solvedDays, dayOf } from './store.js';

/** Три кроки, як поставити віджет. Малюнок показує саме те, що людина побачить на телефоні. */
const phone = inside => `<svg viewBox="0 0 60 96" aria-hidden="true"><rect x="2" y="2" width="56" height="92" rx="9" class="p"/>${inside}</svg>`;
export const steps = () => `<ol class="how"><li>${phone('<path d="M30 30v26M19 46l11 11 11-11M17 68h26" class="l"/>')}<span>Завантаж файл</span></li><li>${phone('<rect x="9" y="50" width="42" height="35" rx="6" class="f"/><path d="M15 59h26M15 66h18" class="t"/><rect x="28" y="73" width="18" height="7" rx="3.5" class="a"/>')}<span>Дозволь встановити</span></li><li>${phone('<rect x="10" y="12" width="40" height="40" rx="8" class="a"/><path d="M23 41c0-4 3-7 7-7s7 3 7 7-14 4-14 0ZM21 31h.1M27 25h.1M33 25h.1M39 31h.1" class="w"/><path d="M14 66h.1M25 66h.1M36 66h.1M47 66h.1M14 80h.1M25 80h.1M36 80h.1M47 80h.1" class="d"/>')}<span>З\'єднай і постав</span></li></ol>`;

/** Що запропонувати просто зараз: 'push', 'wid' або нічого. */
export function what({ asked = {}, solved, streak, push, android }) {
  if (push && !asked.push && solved >= 1) return 'push';
  return android && !asked.wid && streak >= 3 ? 'wid' : '';
}
/** app: { store, sync, toast, sheet, go }. Викликати, коли наклейку вже приклеєно. */
export async function offer({ store, sync, toast, sheet, go }) {
  const d = solvedDays(store.items), today = dayOf(), s = stateOf(d, today), set = store.get('settings') || {}, asked = set.asked || {};
  const push = 'Notification' in window && 'PushManager' in window && Notification.permission === 'default' && !await sync.pushOn().catch(() => true);
  const kind = what({ asked, solved: d.size, streak: s.n, push, android: /Android/.test(navigator.userAgent) }); if (!kind) return;
  store.set('settings', { ...set, asked: { ...asked, [kind]: today } });
  const row = Object.assign(document.createElement('div'), { className: 'row2' }), yes = Object.assign(document.createElement('button'), { className: 'btn go' }), no = Object.assign(document.createElement('button'), { className: 'btn alt', textContent: 'Не зараз' }); row.append(yes, no); no.onclick = () => document.getElementById('look').close();
  const now = new Date(), show = `<div class="ask">${fieldView(field(now, kind === 'wid' ? s : { last: '', n: 0 }))}</div>`;
  if (kind === 'wid') { yes.textContent = 'Поставити віджет'; yes.onclick = () => { document.getElementById('look').close(); go('#/settings'); document.querySelector('.wid')?.scrollIntoView({ block: 'start' }); }; sheet('Серія на головному екрані', `${show}<p>Шарпик показує, скільки днів ти тримаєшся і чи є сьогодні задача. Увечері він помітно нервує.</p>`, row); return; }
  yes.textContent = 'Увімкнути нагадування'; yes.onclick = async () => { yes.disabled = true; try { await sync.enablePush(); document.getElementById('look').close(); toast('Шарпик нагадає завтра о 17:00.'); } catch (e) { yes.disabled = false; toast(e.message); } };
  sheet('Нагадати завтра?', `${show}<p>О 17:00, а якщо серія в небезпеці, ще раз о 21:00. Зробиш задачу раніше, і Шарпик мовчатиме.</p>`, row);
}

/** Дні, які варто відсвяткувати. Кожен сьомий день ще й дає котяче життя, якщо їх менше двох. */
export const party = (n, lives) => n && (n % 7 === 0 && n <= 28 || [50, 100, 150, 200, 365].includes(n)) ? { life: n % 7 === 0 && lives > 0 } : null;
/** Святкування: один екран після наклейки, без власної черги. true, якщо показали. */
export function cheer({ store, sheet }) {
  const d = solvedDays(store.items), today = dayOf(), s = stateOf(d, today), p = d.has(today) && party(s.n, s.lives), set = store.get('settings') || {}; if (!p || set.cheered === today) return false;
  store.set('settings', { ...set, cheered: today }); const b = Object.assign(document.createElement('button'), { className: 'btn go', textContent: 'Далі', onclick() { document.getElementById('look').close(); } });
  const weeks = s.n / 7; sheet(s.n % 7 === 0 && weeks <= 4 ? ['', 'Цілий тиждень', 'Два тижні', 'Три тижні', 'Чотири тижні'][weeks] : `${s.n} днів поспіль`, `<div class="ask">${fieldView(field(new Date(), s))}</div><p>${p.life ? 'Шарпик віддає тобі одне зі своїх життів. Пропустиш день, і воно врятує серію.' : 'Шарпик пишається й розповідає про це всім котам у дворі.'}</p>`, b); return true;
}
