// Головна: кришка ноутбука, на яку клеяться зароблені наклейки, і аркуш із наклейкою за сьогодні.
import { $, esc, wide, calm, wait, fit, days, cat } from './ui.js';
import { sticker, face, hash } from './stickers.js';

// Куди лягають перші наклейки, частками вільного місця, і поворот.
const DESK = { dveri: [.165, .215, -6], stan: [.215, .845, 5], otruta: [.47, .6, -5], bezpeka: [.4, .175, 8], kalkuliator: [.185, .365, 4], murakhy: [.625, .205, 7], tury: [.215, .635, -5], bilshe: [.425, .37, -4], napriam: [.39, .81, -11], zhyvyi: [.815, .115, 10], kupivlia: [.85, .285, -8] };
const HANDY = { dveri: [.22, .255, -6], zhyvyi: [.86, .13, 9], otruta: [.54, .235, 4], tury: [.24, .6, -5], bilshe: [.82, .38, 7], kalkuliator: [.225, .9, 4] };
const ROOM = { w: 24, p: 7 }; // скільки клеїться само; переклеєні руками лишаються всі

/** app: { task(id), solved() → id від давніх до нових, today() → { id, done, streak, week }, open(id), look(id, extra) } */
export function createLid(app) {
  const home = $('#home'), lid = $('#lid'), layer = $('#stick'), sheet = $('#sheet'), cage = $('#cat'), st = new Map();
  let zone, k, top = 1, prize = null, won = null, placing = null, hush, now;
  // куди переклеїли, те й лишається після перезапуску, окремо для телефона й ноутбука
  let saved = { w: {}, p: {} }; try { saved = { ...saved, ...JSON.parse(localStorage.getItem('nakleiky')) }; } catch { }
  const side = () => wide.matches ? 'w' : 'p';
  const keep = s => { saved[side()][s.id] = s.p.map(n => +n.toFixed(3)); try { localStorage.setItem('nakleiky', JSON.stringify(saved)); } catch { } };
  cage.prepend(Object.assign(new Image(), { src: 'im/stand.webp', alt: '', className: 'cast' }));
  const q = cat($('canvas', cage), 'stand', { pad: .06 });

  function measure() {
    const L = lid.getBoundingClientRect(), S = sheet.getBoundingClientRect(), w = wide.matches; zone = w ? { w: S.left - L.left, h: L.height } : { w: L.width, h: S.top - L.top };
    k = w ? Math.min(1.35, Math.max(.72, Math.min(zone.w / 830, zone.h / 768))) : Math.max(.44, Math.min(zone.w / 390, zone.h / 440)) * .66;
    lid.style.setProperty('--zw', zone.w + 'px'); lid.style.setProperty('--zh', zone.h + 'px');
  }
  const draw = s => { s.el.style.transform = `translate3d(${s.x}px,${s.y}px,0) translate(-50%,-50%) rotate(${s.r + (s.tilt || 0)}deg)`; };
  const put = s => { s.x = s.p[0] * zone.w; s.y = s.p[1] * zone.h; s.r = s.p[2]; s.el.style.width = s.w * k + 'px'; draw(s); };
  const label = s => s.el.setAttribute('aria-label', `Наклейка: ${app.task(s.id).title}. Відкрити код. Стрілки переклеюють`);
  function make(id, html) { const [w, h] = sticker(app.task(id)), el = document.createElement('button'); el.className = 'st'; el.dataset.id = id; el.innerHTML = `<span>${html || h}</span>`; return { id, el, w, p: null, x: 0, y: 0, r: 0 }; }
  const catBox = () => { const L = lid.getBoundingClientRect(), r = cage.getBoundingClientRect(); return { l: r.left - L.left + r.width * .1, r: r.right - L.left - r.width * .06, t: r.top - L.top + r.height * .08, b: r.bottom - L.top }; };
  const onCat = (x, y, m = 0) => { const b = catBox(); return x > b.l - m && x < b.r + m && y > b.t - m && y < b.b + m; };
  const onTape = (x, y, m) => { const e = $('#streak'); return x - m < e.offsetLeft + e.offsetWidth && y - m < e.offsetTop + e.offsetHeight; };
  function gap(s, p) { let d = 1e9; for (const o of st.values()) if (o !== s && o.p) d = Math.min(d, Math.hypot((o.p[0] - p[0]) * zone.w, (o.p[1] - p[1]) * zone.h) - o.w * k * .5); return d; }
  function spot(s) { // вільне місце: найдалі від інших наклейок і не під котом
    const M = (wide.matches ? DESK : HANDY)[s.id]; if (M && gap(s, M) > 0) return M;
    let best = [.5, .5, 0], far = -1e9; for (let i = 0; i < 160; i++) { const h = hash(s.id + i), p = [.09 + (h % 977) / 977 * .82, .13 + (h % 859) / 859 * .78, h % 19 - 9]; if (onCat(p[0] * zone.w, p[1] * zone.h, s.w * k * .42) || onTape(p[0] * zone.w, p[1] * zone.h, s.w * k * .5)) continue; const d = gap(s, p); if (d > far) { far = d; best = p; } } return best;
  }
  function lay() {
    measure(); const mine = saved[side()], ids = app.solved().filter(id => id !== won), free = ids.filter(id => !mine[id]).slice(-Math.max(0, ROOM[side()] - ids.filter(id => mine[id]).length) || ids.length), show = new Set(ids.filter(id => mine[id] || free.includes(id)));
    for (const [id, s] of st) if (!show.has(id)) { s.el.remove(); st.delete(id); }
    for (const id of show) { let s = st.get(id); if (!s) { s = make(id); label(s); layer.append(s.el); st.set(id, s); } s.p = mine[id] || null; }
    for (const s of st.values()) { if (!s.p) { s.p = spot(s); keep(s); } put(s); }
  }
  // пружина після відпускання: наклейка летить, куди її кинули, і лягає
  function settle(s, x, y, vx = 0, vy = 0, done) {
    cancelAnimationFrame(s.raf); const end = () => { s.x = x; s.y = y; s.tilt = 0; draw(s); s.el.classList.remove('up'); done?.(); }; if (calm.matches) return end(); let t0 = performance.now(), n = 0;
    const step = t => {
      const dt = Math.min(.03, (t - t0) / 1000) / 4; t0 = t; for (let i = 0; i < 4; i++) { vx += (-420 * (s.x - x) - 34 * vx) * dt; vy += (-420 * (s.y - y) - 34 * vy) * dt; s.x += vx * dt; s.y += vy * dt; }
      s.tilt = (s.tilt || 0) * .82; draw(s); if (Math.hypot(s.x - x, s.y - y) < .4 && Math.hypot(vx, vy) < 8 || ++n > 120) end(); else s.raf = requestAnimationFrame(step);
    }; s.raf = requestAnimationFrame(step);
  }
  function land(s, vx = 0, vy = 0) {
    const m = s.w * k * .3; let x = Math.min(zone.w - m, Math.max(m, s.x + vx * .09)), y = Math.min(zone.h - m, Math.max(m, s.y + vy * .09));
    if (onCat(x, y, -s.w * k * .1)) { q.pat(); const b = catBox(); if (wide.matches) x = Math.max(m, b.l - s.w * k * .4); else y = Math.max(m, b.t - s.w * k * .3); } // на кота не клеїться: він струшує
    s.p = [x / zone.w, y / zone.h, s.r]; keep(s); settle(s, x, y, vx, vy); navigator.vibrate?.(8);
  }
  function grab(e) {
    let el = e.target.closest?.('.st'); if (!el && e.target === q.c && !q.solid(q.at(e))) el = document.elementsFromPoint(e.clientX, e.clientY).map(n => n.closest?.('.st')).find(Boolean); if (!el || e.button) return;
    const s = el === prize?.el ? prize : st.get(el.dataset.id), locked = s === prize && !won, x0 = s.x, y0 = s.y, ex = e.clientX, ey = e.clientY; let far = false, trail = [[e.timeStamp, ex, ey]];
    cancelAnimationFrame(s.raf); el.setPointerCapture(e.pointerId); el.style.zIndex = ++top; el.classList.add('up'); lid.classList.add('drag');
    const move = m => {
      if (m.pointerId !== e.pointerId) return; let dx = m.clientX - ex, dy = m.clientY - ey; if (!far && Math.hypot(dx, dy) < 6) return; far = true;
      if (locked) { const d = Math.hypot(dx, dy), f = 34 * Math.tanh(d / 160) / d; dx *= f; dy *= f; }
      trail.push([m.timeStamp, m.clientX, m.clientY]); if (trail.length > 6) trail.shift(); const a = trail[0], v = (m.clientX - a[1]) / Math.max(8, m.timeStamp - a[0]);
      s.tilt = (s.tilt || 0) + ((locked ? 0 : Math.max(-13, Math.min(13, v * 9))) - (s.tilt || 0)) * .3; s.x = x0 + dx; s.y = y0 + dy; draw(s);
    };
    const end = m => {
      if (m.pointerId !== e.pointerId) return; for (const [n, f] of L) el.removeEventListener(n, f); lid.classList.remove('drag');
      if (!far) { el.classList.remove('up'); s.x = x0; s.y = y0; draw(s); if (m.type === 'pointerup') afterClick(() => tap(s)); return; }
      const a = trail[0], b = trail.at(-1), dt = Math.max(8, m.timeStamp - a[0]) / 1000, still = m.timeStamp - b[0] > 90, vx = still ? 0 : (b[1] - a[1]) / dt, vy = still ? 0 : (b[2] - a[2]) / dt;
      if (locked) { settle(s, x0, y0); tell(); } else if (s === prize) stick(vx, vy); else land(s, vx, vy);
    };
    const L = [['pointermove', move], ['pointerup', end], ['pointercancel', end]]; s.tilt = 0; for (const [n, f] of L) el.addEventListener(n, f); e.preventDefault();
  }
  // на телефоні браузер шле клік уже після відпускання: картка відкривається з ним, а не до нього, інакше він її закриє
  function afterClick(f) { const go = e => { e.stopPropagation(); e.preventDefault(); clearTimeout(t); f(); }, t = setTimeout(() => removeEventListener('click', go, true), 400); addEventListener('click', go, { capture: true, once: true }); }
  function tap(s) {
    if (s === prize) return won ? stick() : tell();
    const b = document.createElement('button'); b.className = 'btn alt'; b.textContent = 'Переклеїти'; b.onclick = () => { $('#look').close(); placing = s; home.classList.add('placing'); note('Натисни місце на кришці'); }; app.look(s.id, b);
  }
  function place(e) {
    const L = lid.getBoundingClientRect(), s = placing, x = e.clientX - L.left, y = e.clientY - L.top, m = s.w * k * .3; placing = null; home.classList.remove('placing'); note(); e.preventDefault(); e.stopPropagation();
    if (x < zone.w && y < zone.h) { s.el.style.zIndex = ++top; s.el.classList.add('up'); s.p = [Math.max(m, x) / zone.w, Math.max(m, y) / zone.h, s.r]; keep(s); settle(s, s.p[0] * zone.w, s.p[1] * zone.h); }
  }
  lid.addEventListener('pointerdown', e => placing ? place(e) : grab(e), true);
  lid.addEventListener('click', e => { const el = !e.detail && e.target.closest('.st'); if (el) tap(st.get(el.dataset.id) || prize); }); // читач екрана
  lid.addEventListener('keydown', e => {
    const el = e.target.closest('.st'); if (!el) return; const s = el === prize?.el ? prize : st.get(el.dataset.id), d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tap(s); } else if (d && s !== prize) { e.preventDefault(); s.p = [Math.min(.96, Math.max(.04, s.p[0] + d[0] * .02)), Math.min(.95, Math.max(.05, s.p[1] + d[1] * .02)), s.r]; keep(s); put(s); }
  });

  // ---------- аркуш із наклейкою за сьогодні ----------
  function note(t) { clearTimeout(hush); $('#about').textContent = t || (won ? 'Перетягни її на кришку.' : !now.id ? 'Усі задачі зроблено' : now.done ? 'На сьогодні готово' : (d => d[0].toUpperCase() + d.slice(1))(new Date().toLocaleDateString('uk', { weekday: 'long' }))); }
  function tell() { note('Спершу задача, потім наклейка.'); q.pat(); hush = setTimeout(note, 2200); }
  function serve() {
    prize?.el.remove(); prize = null; const id = won || now.id; $('#prize').innerHTML = ''; if (!id) return;
    const s = prize = make(id, won ? null : face(app.task(id))); s.el.classList.add('prize'); s.el.setAttribute('aria-label', won ? 'Приклеїти наклейку' : 'Наклейка за сьогоднішню задачу'); lid.append(s.el); $('#prize').innerHTML = s.el.innerHTML; seat();
    for (const i of s.el.querySelectorAll('img')) if (!i.complete) i.onload = seat;
  }
  function seat() {
    if (!prize) return; const box = $('#prize'); box.style.width = ''; const L = lid.getBoundingClientRect(), r = box.getBoundingClientRect(), n = prize.el.firstChild.firstElementChild, ar = n.naturalWidth ? n.naturalWidth / n.naturalHeight : n.viewBox?.baseVal ? n.viewBox.baseVal.width / n.viewBox.baseVal.height : 1.25;
    const w = Math.min(r.width, r.height * ar, prize.w > 180 ? 1e4 : prize.w * 1.5); prize.el.style.width = box.style.width = w + 'px'; prize.x = r.left - L.left + r.width / 2; prize.y = r.top - L.top + r.height / 2; prize.r = prize.tilt = 0; draw(prize);
  }
  function stick(vx = 0, vy = 0) {
    const s = prize; prize = won = null; st.set(s.id, s); layer.append(s.el); s.el.classList.remove('prize', 'peel'); s.el.classList.add('up'); s.el.style.zIndex = ++top; s.el.style.width = s.w * k + 'px'; label(s);
    if (vx || vy || s.x < zone.w && s.y < zone.h) land(s, vx, vy); else { s.p = spot(s); keep(s); s.r = s.p[2]; settle(s, s.p[0] * zone.w, s.p[1] * zone.h, 0, 0, () => navigator.vibrate?.(15)); }
    setTimeout(() => q.pat(), 260); fill(); serve(); if (!calm.matches) prize?.el.classList.add('next'); $('#open').focus({ preventScroll: true });
  }
  function fill() {
    now = app.today(); const h = $('h1', sheet); h.textContent = won ? 'Твоя!' : new Date().toLocaleDateString('uk', { day: 'numeric', month: 'long' }).replace(' ', '\u00a0'); fit(h); note();
    $('#open').textContent = won ? 'Приклей за мене' : !now.id ? 'Відкрити пісочницю' : now.done ? 'Виконати ще одну' : 'Виконати задачу дня'; $('#streak').textContent = now.streak ? days(now.streak) + ' поспіль' : 'Перший день';
    $('#week').innerHTML = now.week.map((d, i) => `<li class="${d.id ? 'on' : i === 6 ? 'now' : 'off'}" aria-label="${esc(d.label)}, ${d.id ? 'розв\'язано' : i === 6 ? 'ще ні' : 'пропущено'}"><i>${d.id ? sticker(app.task(d.id))[1] : ''}</i>${d.n}</li>`).join('');
  }
  $('#open').onclick = async e => { if (won) return stick(); if (e.detail && !calm.matches) { lid.classList.add('open'); await wait(300); } app.open(now.id); setTimeout(() => lid.classList.remove('open'), 60); };
  const again = () => { if (home.hidden || !now) return; lay(); seat(); }; new ResizeObserver(again).observe(lid); new ResizeObserver(again).observe(sheet);

  return {
    /** fresh: щойно розв'язана задача, її наклейка ще на аркуші. */
    async show(fresh) {
      if (fresh) won = fresh; placing = null; home.classList.remove('placing'); lid.classList.remove('open'); fill(); lay(); serve(); q.wake();
      if (fresh && prize) { prize.el.classList.add('peel'); navigator.vibrate?.(15); await wait(500); if (won) q.pat(); }
    },
    /** Пішли з головної, не приклеївши: наклейка ляже сама. */
    hide() { if (won) { won = null; prize?.el.remove(); prize = null; } },
  };
}
