// Наклейка для кожної задачі: 13 намальованих вручну, решта складаються зі знака теми, форми й кольору.
import { esc } from './ui.js';

// одна форма, білий кант, один відблиск на всіх
const art = (w, h, d, fill, body, rim = 9) => `<svg viewBox="${-rim - 1} ${-rim - 1} ${w + rim * 2 + 2} ${h + rim * 2 + 2}" aria-hidden="true"><path d="${d}" fill="#fff" stroke="#fff" stroke-width="${rim * 2}" stroke-linejoin="round"/><path d="${d}" fill="${fill}"/>${body}<path d="${d}" fill="url(#gl)"/></svg>`;
const rr = (w, h, r) => `M${r} 0H${w - r}A${r} ${r} 0 0 1 ${w} ${r}V${h - r}A${r} ${r} 0 0 1 ${w - r} ${h}H${r}A${r} ${r} 0 0 1 0 ${h - r}V${r}A${r} ${r} 0 0 1 ${r} 0Z`, disc = r => `M0 ${r}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
const burst = (n, R, r) => 'M' + Array.from({ length: n * 2 }, (_, i) => { const a = Math.PI * i / n, q = i % 2 ? r : R * (i % 4 ? .9 : 1); return `${(R + q * Math.sin(a)).toFixed(1)} ${(R - q * Math.cos(a)).toFixed(1)}`; }).join('L') + 'Z';
const tx = (x, y, s, fill, t, font, more = '') => `<text x="${x}" y="${y}" font-size="${s}" fill="${fill}" text-anchor="middle" style="font-family:'${font}'" ${more}>${esc(t)}</text>`;
const pic = n => `<img src="im/${n}.webp" alt="" draggable="false">`, INK = '#10262b';

const HAND = { // задача → [ширина на ноутбуці, малюнок]
  tury: [230, pic('peek-duo')], murakhy: [196, pic('stand-duo')], otruta: [214, pic('ears-duo')],
  vysokosnyi: [172, `<span class="photo">${pic('night')}</span>`],
  dveri: [196, art(210, 96, rr(210, 96, 20), '#ffd23f', tx(105, 43, 35, INK, 'не чіпай,', 'Shantell Sans', 'font-weight="800"') + tx(105, 77, 35, INK, 'працює', 'Shantell Sans', 'font-weight="800"'))],
  stan: [206, art(220, 56, rr(220, 56, 12), INK, '<path d="M12 12h196v32H12z" fill="#2c474d"/><path d="M12 12h52v32H12z" fill="#ff4d3d"/><path d="M12 12h52v11H12z" fill="#ff8b7c"/><path d="M61 12v32M110 12v32M159 12v32" stroke="#10262b" stroke-width="5"/>')],
  bezpeka: [116, art(120, 106, 'M60 3 118 104H2Z', '#ff8a2b', `<path d="M60 22 101 94H19Z" fill="none" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/>` + tx(60, 86, 56, INK, '!', 'Dela Gothic One'))],
  kalkuliator: [168, art(200, 66, rr(200, 66, 33), '#bfe8cf', tx(100, 45, 34, '#0c3b2b', '2 + 2 = 5', 'JetBrains Mono', 'font-weight="800" letter-spacing="-2.5"'))],
  bilshe: [168, art(160, 160, burst(13, 80, 57), '#e5382a', tx(80, 99, 50, '#fff', 'бац', 'Dela Gothic One', 'transform="rotate(-9 80 80)"'))],
  napriam: [92, art(92, 92, rr(92, 92, 18), '#aebfc4', '<path d="M12 8h68a6 6 0 0 1 6 6v52a8 8 0 0 1-8 8H14a8 8 0 0 1-8-8V14a6 6 0 0 1 6-6z" fill="#eef4f5"/><path d="M46 60V25M31 39l15-15 15 15" fill="none" stroke="#10262b" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>')],
  zhyvyi: [100, art(110, 98, 'M55 97C22 72 1 54 1 29 1 12 14 1 29 1c11 0 21 6 26 16C60 7 70 1 81 1c15 0 28 11 28 28 0 25-21 43-54 68Z', '#ff6f91', tx(55, 60, 34, '#4a0a22', 'null', 'JetBrains Mono', 'font-weight="800" letter-spacing="-2"'))],
  kupivlia: [150, art(170, 70, 'M34 0H158a12 12 0 0 1 12 12V58a12 12 0 0 1-12 12H34L0 35Z', '#3156d8', '<circle cx="31" cy="35" r="7" fill="#fff"/>' + tx(106, 46, 31, '#fff', 'бідний', 'Shantell Sans', 'font-weight="800"'))],
  'pora-roku': [112, art(120, 120, disc(60), '#8a5be0', tx(60, 81, 62, '#fff', 'C#', 'Rubik', 'font-weight="900" letter-spacing="-4"'))],
};
const TONE = [['#ffd23f', INK], ['#ff8a2b', '#2a1200'], ['#ffb3c7', '#4a0a22'], ['#3156d8', '#fff'], ['#bfe8cf', '#0c3b2b'], ['#8a5be0', '#fff'], [INK, '#fff']];
/** Знак кожного блоку в самій мові. */
const SYM = { '01-konsol': '>_', '02-umovy': '?:', '03-tsykly': '∞', '04-masyvy': '[]', '05-riadky': '""', '06-metody': '()', '07-kolektsii': '<>', '08-klasy': '{}', '09-typy': '|', '10-nasliduvannia': ':', '11-vyniatky': '!', '12-generics': '<T>', '13-liambdy': '=>', '14-linq': '..', '15-faily-async': '&', '16-unity': 'U' };
export const hash = s => [...s].reduce((a, c) => a * 31 + c.charCodeAt(0) >>> 0, 7);

const made = {};
/** Повертає [ширина, html] для задачі. */
export function sticker(t) {
  if (HAND[t.id]) return HAND[t.id]; if (made[t.id]) return made[t.id];
  const h = hash(t.id), [f, c] = TONE[h % 7], w = t.topic.match(/[A-Za-z]+/g), s = w ? w[h % w.length] : SYM[t.block.id] || 'C#', n = s.length, L = Math.max(84, n * 25 + 38);
  const T = (a, b) => tx(a, b, 40, c, s, 'JetBrains Mono', 'font-weight="800" letter-spacing="-2"');
  return made[t.id] = n < 4 ? [104, [() => art(100, 100, disc(50), f, T(50, 64)), () => art(100, 92, rr(100, 92, 22), f, T(50, 60)), () => art(120, 120, burst(12, 60, 48), f, T(60, 74))][h % 3]()]
    : [Math.min(190, L * .86), [() => art(L, 62, rr(L, 62, 31), f, T(L / 2, 45)), () => art(L, 66, rr(L, 66, 13), f, T(L / 2, 47))][h % 2]()];
}
/** До розв'язку головна не видає теми: наклейка лежить зворотом догори. Мальовані теми не видають. */
export const face = t => HAND[t.id] ? HAND[t.id][1] : art(100, 100, disc(50), '#b9cacd', tx(50, 69, 54, INK, '?', 'Rubik', 'font-weight="800"'));
