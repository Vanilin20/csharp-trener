// Переписує кольори, фрази й пози з web/remind.js у простий текст для віджета: node look.mjs > look.txt. Із словом check дає приклади, на яких Check.java звіряє правила.
import { SHORT, HOURS, DONE, AWAY, PICS, field } from '../web/remind.js'; import { serie, shiftDay } from '../web/store.js';
const out = [];
if (process.argv[2] === 'check') {
  let x = 7; const rnd = n => (x = x * 1103515245 + 12345 & 0x7fffffff) >> 8 && (x >> 8) % n;
  for (let i = 0; i < 400; i++) {
    const today = '2027-01-15', len = [0, 3, 12, 40, 70][i % 5], gaps = [0, 6, 14][i % 3], end = [0, 1, 1, 2, 3, 9][i % 6], days = new Set(); for (let d = 0; d < len; d++) if (!gaps || rnd(gaps)) days.add(shiftDay(today, -end - d));
    const h = rnd(24), last = [...days].sort().at(-1) || '', f = field(new Date(2027, 0, 15, h), { last, ...(last ? serie(days, last) : {}) });
    out.push([[...days].join(','), h, f.n, f.color, f.pic, f.done, f.risk, f.say].join('\t'));
  }
} else {
  for (const h of HOURS) out.push(['hour', ...h].join('\t')); for (const [k, l] of Object.entries(PICS)) out.push(['pics', k, ...l].join('\t')); for (const [k, l] of Object.entries(SHORT)) out.push(['short', k, ...l].join('\t'));
  out.push(['done', '', ...DONE].join('\t'), ['away', '', AWAY].join('\t'));
}
process.stdout.write(out.join('\n') + '\n');
