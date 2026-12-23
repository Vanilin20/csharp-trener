// Дрібниці, спільні для всіх екранів: вибірка, значки, текст задач, розфарбований код, Шарпик.
import { StreamLanguage } from '@codemirror/language';
import { csharp } from '@codemirror/legacy-modes/mode/clike';
import { highlightTree, tagHighlighter, tags as t } from '@lezer/highlight';
import { Squish } from './squish.js';

export const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const wide = matchMedia('(min-width:56.25em)'), calm = matchMedia('(prefers-reduced-motion:reduce)'), wait = ms => new Promise(r => setTimeout(r, ms));
export const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const plural = (n, a, b, c) => { const d = n % 10, h = n % 100; return d === 1 && h !== 11 ? a : d >= 2 && d <= 4 && (h < 12 || h > 14) ? b : c; };
export const days = n => `${n} ${plural(n, 'день', 'дні', 'днів')}`;
/** Дата словами; рік лише тоді, коли він не цей. */
export const when = at => { const d = new Date(at), old = d.getFullYear() !== new Date().getFullYear(); return d.toLocaleDateString('uk', { day: 'numeric', month: 'long' }).replace(' ', '\u00a0') + (old ? ' ' + d.getFullYear() : ''); };
export const icon = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${{ back: '<path d="M15 5l-7 7 7 7"/>', play: '<path d="M8 5.500v13l10.500-6.500z" fill="currentColor"/>', gear: '<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.600"/><circle cx="8" cy="17" r="2.600"/>', x: '<path d="M6 6l12 12M18 6 6 18"/>', down: '<path d="M6 9l6 6 6-6"/>', undo: '<path d="M5 5v5h5M5.500 10a7.500 7.500 0 1 1-1 5"/>' }[n]}</svg>`;
export const head = (title, extra = '') => `<header class="top"><button class="ic" data-back aria-label="Назад">${icon('back')}</button><h1>${title}</h1>${extra}</header>`;
/** Розмір заголовка від найдовшого слова й від довжини всього напису. */
export const fit = e => e.style.setProperty('--n', Math.max(6, Math.ceil(e.textContent.length / 2.7), ...e.textContent.split(/\s|(?<=-)/).map(w => w.length)));

export function rich(text) {
  const f = s => esc(s).replace(/`([^`]+)`/g, '<code>$1</code>');
  return text.split(/\n{2,}/).map(p => {
    let h = '', list = false;
    for (const l of p.split('\n')) { const li = l.startsWith('- '); if (li !== list) h += li ? '<ul>' : '</ul>'; list = li; h += li ? `<li>${f(l.slice(2))}</li>` : `<p>${f(l)}</p>`; }
    return h + (list ? '</ul>' : '');
  }).join('');
}

// ---------- код поза редактором ----------
const lang = StreamLanguage.define(csharp), paint = tagHighlighter([
  { tag: [t.keyword, t.modifier, t.controlKeyword, t.atom, t.bool, t.null, t.standard(t.variableName), t.standard(t.typeName), t.typeName], class: 'kw' },
  { tag: [t.string, t.character, t.special(t.string)], class: 'str' }, { tag: t.number, class: 'num' }, { tag: t.comment, class: 'com' }]);
export function color(code) {
  let h = '', at = 0; highlightTree(lang.parser.parse(code), paint, (a, b, c) => { h += esc(code.slice(at, a)) + `<span class="${c}">${esc(code.slice(a, b))}</span>`; at = b; });
  return h + esc(code.slice(at));
}
/** Підказка: слова C# яскраві, українські пояснення приглушені. */
export const skeleton = s => color(s).replace(/[А-ЯҐЄІЇа-яґєії][А-ЯҐЄІЇа-яґєії'’ ,-]*/g, w => `<i>${w}</i>`);

export const syntaxHtml = pages => pages.map(p => `<section><h2>${esc(p.title)}</h2>${p.parts.map(x => x.code ? `<div class="ex"><pre>${color(x.code)}</pre>${x.in ? `<div><b>Ввід</b><pre>${esc(x.in)}</pre></div>` : ''}${x.out ? `<div><b>Вивід</b><pre>${esc(x.out)}</pre></div>` : ''}</div>` : `<div class="txt">${rich(x.text)}</div>`).join('')}</section>`).join('');

// ---------- Шарпик ----------
const BODY = { stand: { top: 0, chin: .6, cx: .53, splay: 1.4 }, face: { top: 0, chin: 1, cx: .5, depth: .13, splay: .6 } };
for (const n of ['black', 'siam', 'grey', 'calico']) BODY['crew-' + n] = BODY.face;
export const cats = [];
export function cat(canvas, name, { who = 'Шарпик', tab = 0, ...o } = {}) {
  const src = `im/${name}.webp`; let q;
  try { q = new Squish(canvas, { pad: .16, max: 9999, ...o }); } catch { const i = Object.assign(new Image(), { src, alt: who, className: 'still' }); canvas.replaceWith(i); return { c: i, pat() {}, wake() {}, solid: () => true, at: () => [0, 0] }; } // без WebGL кіт просто сидить
  const i = new Image(); i.onload = () => q.set(i, { fit: 'stand', body: BODY[name] }); i.src = src;
  canvas.tabIndex = tab; canvas.setAttribute('role', 'button'); canvas.setAttribute('aria-label', who + '. Натисни, щоб пожмякати'); cats.push(q); return q;
}
