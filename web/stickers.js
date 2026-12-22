// Наклейка для кожної задачі: 13 перших тут, решта у drawings.js.
import { esc } from './ui.js';
import { drawings } from './drawings.js';
const INK = '#10262b';

// друкована наклейка: білий кант, чорнильний контур, пласка фарба й растрова тінь (крапки, як на фото Шарпика). Контур лежить під фарбою, тому складені фігури мають одну спільну лінію
const art = (w, h, d, fill, body, rim = 11) => `<svg viewBox="${-rim - 1} ${-rim - 1} ${w + rim * 2 + 2} ${h + rim * 2 + 2}" aria-hidden="true"><path d="${d}" fill="#fff" stroke="#fff" stroke-width="${rim * 2}" stroke-linejoin="round"/><path d="${d}" fill="${INK}" stroke="${INK}" stroke-width="8" stroke-linejoin="round"/><path d="${d}" fill="${fill}"/>${body}<path d="${d}" fill="url(#ht)"/></svg>`;
const rr = (w, h, r) => `M${r} 0H${w - r}A${r} ${r} 0 0 1 ${w} ${r}V${h - r}A${r} ${r} 0 0 1 ${w - r} ${h}H${r}A${r} ${r} 0 0 1 0 ${h - r}V${r}A${r} ${r} 0 0 1 ${r} 0Z`, disc = r => `M0 ${r}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
const burst = (n, R, r) => 'M' + Array.from({ length: n * 2 }, (_, i) => { const a = Math.PI * i / n, q = i % 2 ? r : R * (i % 4 ? .9 : 1); return `${(R + q * Math.sin(a)).toFixed(1)} ${(R - q * Math.cos(a)).toFixed(1)}`; }).join('L') + 'Z';
const tx = (x, y, s, fill, t, font, more = '') => `<text x="${x}" y="${y}" font-size="${s}" fill="${fill}" text-anchor="middle" style="font-family:'${font}'" ${more}>${esc(t)}</text>`;
const pic = n => `<img src="im/${n}.webp" alt="" draggable="false">`;

const HAND = { // задача → [ширина на ноутбуці, малюнок]
  tury: [230, pic('peek-duo')], murakhy: [196, pic('stand-duo')], otruta: [214, pic('ears-duo')],
  vysokosnyi: [172, `<span class="photo">${pic('night')}</span>`],
  dveri: [196, art(210, 96, rr(210, 96, 20), '#ffd23f', tx(105, 43, 35, INK, 'не чіпай,', 'Shantell Sans', 'font-weight="800"') + tx(105, 77, 35, INK, 'працює', 'Shantell Sans', 'font-weight="800"'))],
  stan: [190, art(178, 86, 'M14 0H146A14 14 0 0 1 160 14V72A14 14 0 0 1 146 86H14A14 14 0 0 1 0 72V14A14 14 0 0 1 14 0ZM156 26H170A8 8 0 0 1 178 34V52A8 8 0 0 1 170 60H156Z', '#eef4f5', `<rect x="11" y="11" width="30" height="64" rx="6" fill="#e5382a" stroke="${INK}" stroke-width="4"/><circle cx="84" cy="38" r="5.500" fill="${INK}"/><circle cx="118" cy="38" r="5.500" fill="${INK}"/><path d="M90 62Q101 50 112 62M74 27 88 24M128 27 114 24" fill="none" stroke="${INK}" stroke-width="5" stroke-linecap="round"/><path d="M135 34C140 41 143 45 143 49A7 7 0 0 1 129 49C129 45 132 41 135 34Z" fill="#53b9ea" stroke="${INK}" stroke-width="3"/>`)],
  bezpeka: [116, art(120, 106, 'M60 3 118 104H2Z', '#ff8a2b', `<path d="M60 22 101 94H19Z" fill="none" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/>` + tx(60, 86, 56, INK, '!', 'Dela Gothic One'))],
  kalkuliator: [128, art(108, 140, rr(108, 140, 16), '#456b75', `<rect x="12" y="12" width="84" height="38" rx="7" fill="#bfe8cf" stroke="${INK}" stroke-width="4"/>` + tx(54, 39, 24, INK, '2+2=5', 'JetBrains Mono', 'font-weight="800" letter-spacing="-1"') + [0, 1, 2].flatMap(y => [0, 1, 2].map(x => `<rect x="${12 + x * 30}" y="${61 + y * 24}" width="24" height="18" rx="5" fill="${x === 2 ? '#ff8a2b' : '#fff'}" stroke="${INK}" stroke-width="3.500"/>`)).join(''))],
  bilshe: [168, art(160, 160, burst(13, 80, 57), '#e5382a', tx(80, 99, 50, '#fff', 'бац', 'Dela Gothic One', 'transform="rotate(-9 80 80)"'))],
  napriam: [92, art(92, 92, rr(92, 92, 18), '#aebfc4', '<path d="M12 8h68a6 6 0 0 1 6 6v52a8 8 0 0 1-8 8H14a8 8 0 0 1-8-8V14a6 6 0 0 1 6-6z" fill="#eef4f5"/><path d="M46 60V25M31 39l15-15 15 15" fill="none" stroke="#10262b" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>')],
  zhyvyi: [100, art(110, 98, 'M55 97C22 72 1 54 1 29 1 12 14 1 29 1c11 0 21 6 26 16C60 7 70 1 81 1c15 0 28 11 28 28 0 25-21 43-54 68Z', '#ff6f91', tx(55, 60, 34, '#4a0a22', 'null', 'JetBrains Mono', 'font-weight="800" letter-spacing="-2"'))],
  kupivlia: [150, art(170, 70, 'M34 0H158a12 12 0 0 1 12 12V58a12 12 0 0 1-12 12H34L0 35Z', '#3156d8', '<circle cx="31" cy="35" r="7" fill="#fff"/>' + tx(106, 46, 31, '#fff', 'бідний', 'Shantell Sans', 'font-weight="800"'))],
  'pora-roku': [150, art(136, 136, 'M0 66A68 66 0 0 1 136 66C126 55 107 55 102 66 96 55 74 55 68 66 62 55 40 55 34 66 29 55 10 55 0 66ZM62 58H74V114A20 20 0 0 1 34 116H46A8 8 0 0 0 62 114Z', '#ff8a2b', `<path d="M62 58H74V114A20 20 0 0 1 34 116H46A8 8 0 0 0 62 114Z" fill="#8a5a34" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/><path d="M0 66A68 66 0 0 1 136 66C126 55 107 55 102 66 96 55 74 55 68 66 62 55 40 55 34 66 29 55 10 55 0 66Z" fill="#ff8a2b" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/><path d="M68 0C46 14 35 38 34 66 40 55 62 55 68 66 74 55 96 55 102 66 101 38 90 14 68 0Z" fill="#ffd23f" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/><path d="M14 46A54 54 0 0 1 32 21" fill="none" stroke="#ffc18a" stroke-width="6" stroke-linecap="round"/>`)],
};
const DRAWN = drawings({ art, rr, disc, burst, tx, INK });
export const hash = s => [...s].reduce((a, c) => a * 31 + c.charCodeAt(0) >>> 0, 7);

/** Повертає [ширина, html] для задачі. Свого малюнка немає лише в щойно доданої задачі: tests/stickers.test.mjs про це скаже. */
export const sticker = t => HAND[t.id] || DRAWN[t.id] || [104, art(100, 100, disc(50), '#8a5be0', tx(50, 68, 50, '#fff', 'C#', 'Rubik', 'font-weight="900"'))];
export const drawn = id => id in HAND || id in DRAWN;
