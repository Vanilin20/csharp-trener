// Колесо вибору. Прокрутка рідна зі зчепленням, тому на телефоні крутиться з тією ж фізикою, що й усе інше; циліндр і зубці малюються поверх неї.
import { calm } from './ui.js';

const ROW = 50, STEP = 24, RAD = Math.PI / 180, R = ROW / (STEP * RAD); // висота рядка, кут між сусідами, радіус барабана
let count = 0;

/** Рядок на барабані на відстані d рядків від середини: зсув по висоті, у глибину, нахил і видимість. */
export const place = d => { const a = d * STEP * RAD; return { y: R * Math.sin(a) - d * ROW, z: R * (Math.cos(a) - 1), turn: -d * STEP, show: Math.abs(d) < 3.6 ? Math.max(0, Math.cos(a)) ** 1.2 : 0 }; };

/** turn(номер) на кожному зубці. items: [{ html, label, lang }]. */
export function wheel({ label, turn }) {
  const el = document.createElement('div'), list = document.createElement('div'), teeth = document.createElement('i'), name = 'wh' + ++count; el.className = 'wheel'; list.className = 'drum'; teeth.className = 'teeth';
  list.tabIndex = 0; list.setAttribute('role', 'listbox'); list.setAttribute('aria-label', label); el.append(list, teeth);
  let at = 0, raf = 0, quiet = true, free; const n = () => list.children.length, clamp = i => Math.max(0, Math.min(n() - 1, i));
  const paint = () => {
    raf = 0; const p = list.scrollTop / ROW; teeth.style.backgroundPositionY = -list.scrollTop + 'px';
    for (let i = 0; i < n(); i++) { const o = place(i - p), c = list.children[i]; c.style.visibility = o.show ? '' : 'hidden'; if (o.show) { c.style.opacity = o.show; c.style.transform = `perspective(620px) translate3d(0,${o.y}px,${o.z}px) rotateX(${o.turn}deg)`; } }
    const i = clamp(Math.round(p)); if (i !== at) { mark(i); if (!quiet) { navigator.vibrate?.(4); turn(i); } }
  };
  function mark(i) { list.children[at]?.setAttribute('aria-selected', 'false'); at = i; const c = list.children[i]; c?.setAttribute('aria-selected', 'true'); if (c) list.setAttribute('aria-activedescendant', c.id); }
  const to = (i, soft = true) => { quiet = false; list.scrollTo({ top: clamp(i) * ROW, behavior: soft && !calm.matches ? 'smooth' : 'instant' }); };
  list.addEventListener('scroll', () => { raf ||= requestAnimationFrame(paint); });
  for (const e of ['wheel', 'touchstart', 'pointerdown']) list.addEventListener(e, () => { quiet = false; }, { passive: true });
  list.addEventListener('keydown', e => { const d = { ArrowDown: 1, ArrowUp: -1, PageDown: 5, PageUp: -5, Home: -1e4, End: 1e4 }[e.key]; if (d) { e.preventDefault(); to(at + d, false); } });
  list.addEventListener('pointerdown', e => { // пальцем крутить сам браузер, мишею тягнемо барабан самі
    if (e.button) return; const y0 = e.clientY, s0 = list.scrollTop, mouse = e.pointerType === 'mouse'; let far = false, trail = [[e.timeStamp, y0]];
    const move = m => { if (!far && Math.abs(m.clientY - y0) < 5) return; far = true; if (!mouse) return; list.setPointerCapture(m.pointerId); clearTimeout(free); list.classList.add('held'); list.scrollTop = s0 - (m.clientY - y0); trail.push([m.timeStamp, m.clientY]); if (trail.length > 5) trail.shift(); };
    const end = m => {
      for (const [k, f] of L) list.removeEventListener(k, f); if (m.type === 'pointercancel') return;
      if (!far) { const r = list.getBoundingClientRect(), a = Math.asin(Math.max(-1, Math.min(1, (m.clientY - r.top - r.height / 2) / R))); return to(at + Math.round(a / RAD / STEP)); }
      if (mouse) { const v = (trail.at(-1)[1] - trail[0][1]) / Math.max(8, trail.at(-1)[0] - trail[0][0]); to(Math.round((list.scrollTop - v * 180) / ROW)); free = setTimeout(() => list.classList.remove('held'), 420); }
    }, L = [['pointermove', move], ['pointerup', end], ['pointercancel', end]]; for (const [k, f] of L) list.addEventListener(k, f);
  });
  return {
    el, get at() { return at; }, focus: () => list.focus({ preventScroll: true }),
    set(items, i) { quiet = true; at = 0; list.innerHTML = items.map((x, j) => `<div role="option" id="${name}-${j}" aria-selected="false"${x.lang ? ` lang="${x.lang}"` : ''}${x.off ? ' class="off"' : ''}><span>${x.html}</span></div>`).join(''); mark(clamp(i)); list.scrollTop = at * ROW; paint(); },
  };
}
