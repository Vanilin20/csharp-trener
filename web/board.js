// Головна: маркерна дошка. На ній малюють, на неї клеять зароблені наклейки, які самі вибрали. Поруч аркуш дня.
import { $, $$, esc, wide, calm, wait, fit, days, cat } from './ui.js';
import { sticker, hash } from './stickers.js';
import { Ink, FIRST } from './ink.js';
import { paw } from './field.js';

const MARKERS = ['Звичайний маркер', 'Яскравий маркер', 'Синій маркер'], PAD = '<svg viewBox="0 0 44 40" aria-hidden="true"><path d="M7 9l27-4 3 25-27 4z" fill="#dfe6e8" stroke="#7d8b91" stroke-width="1.200"/><path d="M5 7h29v20l-6 6H5z" fill="#fff" stroke="#7d8b91" stroke-width="1.200"/><path d="M28 33v-6h6z" fill="#c3ced2" stroke="#7d8b91" stroke-width="1.200" stroke-linejoin="round"/><circle cx="13" cy="14.500" r="4.200" fill="#ff8a2b"/><rect x="21" y="10.500" width="8.500" height="8" rx="2" fill="#1f7a72" transform="rotate(8 25 14)"/><path d="M9 27l4.500-6.500L18 27z" fill="#e0457b"/></svg>'.replace(/(\.\d)00/g, '$1');

/** app: { task(id), solved() → id від давніх до нових, today() → { id, n, done, streak, lives, total, all, week }, open(id), look(id, extra), sheet, toast, get(k), set(k, v) } */
export function createBoard(app) {
  const home = $('#home'), board = $('#board'), face = $('#face'), layer = $('#stick'), sheet = $('#sheet'), cage = $('#cat'), tray = $('#tray'), rub = $('#rub'), st = new Map();
  let zone, k, top = 1, prize = null, won = null, placing = null, hush, now, tool = null; const seen = {};
  const side = () => wide.matches ? 'w' : 'p', key = n => n + ':' + side();
  /** Наклейки, які людина поклала на дошку: { id: [x, y, поворот] }. Решта чекають у колекції. */
  const placed = () => app.get(key('board')) || {};
  const keep = s => app.set(key('board'), { ...placed(), [s.id]: s.p.map(n => +n.toFixed(3)) });
  const q = cat($('canvas', cage), 'stand', { pad: .06 });
  const css = n => getComputedStyle(home).getPropertyValue(n).trim();
  const ink = new Ink($('#ink'), { colors: () => ['--ink1', '--ink2', '--ink3'].map(css), changed: s => { seen.ink = s; app.set(key('ink'), s); }, full: () => app.toast('Дошка заповнена. Зітри щось, і буде місце.') });

  // ---------- поличка: маркери, гумка, аркуш наклейок ----------
  tray.innerHTML = MARKERS.map((n, i) => `<button class="mk" data-tool="${i}" aria-pressed="false" aria-label="${n}" style="--m:var(--ink${i + 1})"><i></i></button>`).join('') + `<button class="rb" data-tool="e" aria-pressed="false" aria-label="Гумка"><i></i></button><button class="heap" aria-label="Мої наклейки">${PAD}</button>`;
  function take(t) {
    tool = t === tool ? null : t; for (const b of $$('[data-tool]', tray)) b.setAttribute('aria-pressed', b.dataset.tool === String(tool)); home.classList.toggle('drawing', tool !== null); $('#wipe').hidden = tool !== 'e'; rub.hidden = true; note();
  }
  // береться з дотику, а не з відпускання: після швидкого штриха Chrome ковтає перший клік
  const press = (b, f) => { let at = -1e4; b.onpointerdown = e => { if (!e.button) { at = e.timeStamp; f(); } }; b.onclick = e => { if (e.timeStamp - at > 1500) f(); }; };
  for (const b of $$('[data-tool]', tray)) press(b, () => take(b.dataset.tool === 'e' ? 'e' : +b.dataset.tool));
  const soft = (b, f) => { b.onpointerup = e => { const r = b.getBoundingClientRect(); if (!e.button && e.clientX > r.left && e.clientX < r.right && e.clientY > r.top && e.clientY < r.bottom) afterClick(f); }; b.onclick = f; }; // те саме, але спрацьовує з відпускання
  soft($('#wipe'), () => { ink.clear(); take(null); app.toast('Дошку витерто.', 'Повернути', () => ink.undo()); });
  soft($('.heap', tray), () => { take(null); album(); });
  addEventListener('keydown', e => { if (home.hidden || $('#look').open) return; if (e.key === 'Escape' && tool !== null) take(null); if ((e.ctrlKey || e.metaKey) && e.code === 'KeyZ' && ink.undo()) e.preventDefault(); });
  function draw2(e) { // палець чи миша веде маркер; другий палець не заважає
    if (e.button || busy) return; const L = board.getBoundingClientRect(), at = m => [m.clientX - L.left, m.clientY - L.top], id = e.pointerId; e.preventDefault(); e.stopPropagation(); face.setPointerCapture(id); ink.begin(tool, ...at(e)); block(e, L);
    const move = m => { if (m.pointerId !== id) return; for (const c of m.getCoalescedEvents?.() || []) ink.move(...at(c)); ink.move(...at(m)); block(m, L); };
    const end = m => { if (m.pointerId !== id) return; for (const [n, f] of l) face.removeEventListener(n, f); busy = false; if (m.pointerType !== 'mouse') rub.hidden = true; ink.end(); }, l = [['pointermove', move], ['pointerup', end], ['pointercancel', end]]; busy = true; for (const [n, f] of l) face.addEventListener(n, f);
  }
  let busy = false; const block = (e, L = board.getBoundingClientRect()) => { rub.hidden = tool !== 'e'; if (tool === 'e') rub.style.transform = `translate(${e.clientX - L.left}px,${e.clientY - L.top}px) translate(-50%,-50%) rotate(-8deg)`; };
  face.addEventListener('pointermove', e => { if (tool === 'e' && !busy && e.pointerType === 'mouse') block(e); }); face.addEventListener('pointerleave', () => { if (!busy) rub.hidden = true; });

  // ---------- колекція: які наклейки на дошці, вирішує людина ----------
  function album() {
    const ids = app.solved().reverse(), on = placed(); if (!ids.length) return app.sheet('Мої наклейки', '<p>Поки порожньо. Кожна розв\'язана задача дає свою наклейку, і ти вирішуєш, чи клеїти її на дошку.</p>');
    app.sheet('Мої наклейки', `<p>Натисни, щоб приклеїти на дошку або зняти.</p><ul class="album">${ids.map(id => { const t = app.task(id); return `<li><button data-id="${id}" aria-pressed="${!!on[id]}" aria-label="${esc(t.title)}"><i>${sticker(t)[1]}</i></button></li>`; }).join('')}</ul>`);
    for (const b of $$('.album button')) b.onclick = () => { const id = b.dataset.id, have = !!placed()[id]; have ? off(id) : on1(id); b.setAttribute('aria-pressed', !have); };
  }
  function off(id) { const { [id]: _, ...rest } = placed(); app.set(key('board'), rest); st.get(id)?.el.remove(); st.delete(id); }
  function on1(id) { if (placed()[id]) return; if (home.hidden || !zone) { app.set(key('board'), { ...placed(), [id]: random(id) }); return; } const s = make(id); label(s); layer.append(s.el); st.set(id, s); s.p = spot(s); s.el.style.zIndex = ++top; keep(s); put(s); }
  const random = id => { const h = hash(id); return [.12 + h % 977 / 977 * .5, .15 + h % 859 / 859 * .6, h % 19 - 9]; };

  function measure() {
    const L = board.getBoundingClientRect(), S = sheet.getBoundingClientRect(), w = wide.matches; zone = { w: w ? S.left - L.left : L.width, h: L.height };
    k = w ? Math.min(1.35, Math.max(.72, Math.min(zone.w / 830, zone.h / 768))) : Math.max(.44, Math.min(zone.w / 390, zone.h / 440)) * .66;
    board.style.setProperty('--zw', zone.w + 'px'); board.style.setProperty('--zh', zone.h + 'px'); ink.size(L.width, zone.h);
  }
  const draw = s => { s.el.style.transform = `translate3d(${s.x}px,${s.y}px,0) translate(-50%,-50%) rotate(${s.r + (s.tilt || 0)}deg)`; };
  const put = s => { s.x = s.p[0] * zone.w; s.y = s.p[1] * zone.h; s.r = s.p[2]; s.el.style.width = s.w * k + 'px'; draw(s); };
  const label = s => s.el.setAttribute('aria-label', `Наклейка: ${app.task(s.id).title}. Відкрити код. Стрілки переклеюють`);
  function make(id) { const [w, h] = sticker(app.task(id)), el = document.createElement('button'); el.className = 'st'; el.dataset.id = id; el.innerHTML = `<span>${h}</span>`; return { id, el, w, p: null, x: 0, y: 0, r: 0 }; }
  const catBox = () => { const L = board.getBoundingClientRect(), r = cage.getBoundingClientRect(); return { l: r.left - L.left + r.width * .1, r: r.right - L.left - r.width * .06, t: r.top - L.top + r.height * .08, b: r.bottom - L.top }; };
  const onCat = (x, y, m = 0) => { const b = catBox(); return x > b.l - m && x < b.r + m && y > b.t - m && y < b.b + m; };
  function gap(s, p) { let d = 1e9; for (const o of st.values()) if (o !== s && o.p) d = Math.min(d, Math.hypot((o.p[0] - p[0]) * zone.w, (o.p[1] - p[1]) * zone.h) - o.w * k * .5); return d; }
  function spot(s) { // вільне місце: найдалі від інших наклейок і не під котом
    if (st.size < 2 && app.solved().length === 1) return [.31, wide.matches ? .56 : .64, -4]; // перша лягає туди, де чекав пунктир
    let best = [.5, .5, 0], far = -1e9; for (let i = 0; i < 160; i++) { const h = hash(s.id + i), p = [.09 + (h % 977) / 977 * .82, .13 + (h % 859) / 859 * .78, h % 19 - 9]; if (onCat(p[0] * zone.w, p[1] * zone.h, s.w * k * .42)) continue; const d = gap(s, p); if (d > far) { far = d; best = p; } } return best;
  }
  function lay() {
    measure(); const mine = placed(), show = new Set(app.solved().filter(id => mine[id] && id !== won));
    for (const [id, s] of st) if (!show.has(id)) { s.el.remove(); st.delete(id); }
    for (const id of show) { let s = st.get(id); if (!s) { s = make(id); label(s); layer.append(s.el); st.set(id, s); } s.p = mine[id]; put(s); }
    const none = !app.solved().some(id => id !== won); $('#here').hidden = !none && !!st.size; $('#here').textContent = none ? 'Сюди ляже наклейка за першу задачу' : 'Наклейки лежать на поличці. Обери, які клеїти';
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
    cancelAnimationFrame(s.raf); el.setPointerCapture(e.pointerId); if (s !== prize) el.style.zIndex = ++top; el.classList.add('up');
    const move = m => {
      if (m.pointerId !== e.pointerId) return; let dx = m.clientX - ex, dy = m.clientY - ey; if (!far && Math.hypot(dx, dy) < 6) return; far = true;
      if (locked) { const d = Math.hypot(dx, dy), f = 34 * Math.tanh(d / 160) / d; dx *= f; dy *= f; }
      trail.push([m.timeStamp, m.clientX, m.clientY]); if (trail.length > 6) trail.shift(); const a = trail[0], v = (m.clientX - a[1]) / Math.max(8, m.timeStamp - a[0]);
      s.tilt = (s.tilt || 0) + ((locked ? 0 : Math.max(-13, Math.min(13, v * 9))) - (s.tilt || 0)) * .3; s.x = x0 + dx; s.y = y0 + dy; draw(s);
    };
    const end = m => {
      if (m.pointerId !== e.pointerId) return; for (const [n, f] of L) el.removeEventListener(n, f);
      if (!far) { el.classList.remove('up'); s.x = x0; s.y = y0; draw(s); if (m.type === 'pointerup') afterClick(() => tap(s)); return; }
      const a = trail[0], b = trail.at(-1), dt = Math.max(8, m.timeStamp - a[0]) / 1000, still = m.timeStamp - b[0] > 90, vx = still ? 0 : (b[1] - a[1]) / dt, vy = still ? 0 : (b[2] - a[2]) / dt;
      if (locked) { settle(s, x0, y0); tell(); } else if (s === prize) stick(vx, vy); else land(s, vx, vy);
    };
    const L = [['pointermove', move], ['pointerup', end], ['pointercancel', end]]; s.tilt = 0; for (const [n, f] of L) el.addEventListener(n, f); e.preventDefault();
  }
  // на телефоні браузер шле клік уже після відпускання: картка відкривається з ним, а не до нього, інакше він її закриє
  function afterClick(f) { const go = e => { e.stopPropagation(); e.preventDefault(); clearTimeout(t); f(); }, t = setTimeout(() => { removeEventListener('click', go, true); f(); }, 260); addEventListener('click', go, { capture: true, once: true }); }
  function tap(s) {
    if (s === prize) return won ? stick() : tell();
    const b = Object.assign(document.createElement('button'), { className: 'btn alt', textContent: 'Переклеїти', onclick() { $('#look').close(); placing = s; home.classList.add('placing'); note('Натисни місце на дошці'); } }); app.look(s.id, b);
  }
  function place(e) {
    const L = board.getBoundingClientRect(), s = placing, x = e.clientX - L.left, y = e.clientY - L.top, m = s.w * k * .3; placing = null; home.classList.remove('placing'); note(); e.preventDefault(); e.stopPropagation();
    if (x < zone.w && y < zone.h) { s.el.style.zIndex = ++top; s.el.classList.add('up'); s.p = [Math.max(m, x) / zone.w, Math.max(m, y) / zone.h, s.r]; keep(s); settle(s, s.p[0] * zone.w, s.p[1] * zone.h); }
  }
  board.addEventListener('pointerdown', e => tool !== null && face.contains(e.target) ? draw2(e) : placing ? place(e) : grab(e), true);
  board.addEventListener('click', e => { const el = !e.detail && e.target.closest('.st'); if (el) tap(st.get(el.dataset.id) || prize); }); // читач екрана
  board.addEventListener('keydown', e => {
    const el = e.target.closest('.st'); if (!el) return; const s = el === prize?.el ? prize : st.get(el.dataset.id), d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tap(s); } else if (d && s !== prize) { e.preventDefault(); s.p = [Math.min(.96, Math.max(.04, s.p[0] + d[0] * .02)), Math.min(.95, Math.max(.05, s.p[1] + d[1] * .02)), s.r]; keep(s); put(s); }
  });

  // ---------- аркуш із наклейкою за сьогодні ----------
  function note(t) { clearTimeout(hush); $('#about').textContent = t || (won ? 'Перетягни її на дошку.' : tool === 'e' ? 'Ще раз на гумку, щоб покласти.' : tool !== null ? 'Ще раз на маркер, щоб покласти.' : !now.id ? 'Усі задачі зроблено' : now.done ? 'На сьогодні готово' : (d => d[0].toUpperCase() + d.slice(1))(new Date().toLocaleDateString('uk', { weekday: 'long', day: 'numeric', month: 'long' }))); }
  function tell() { note('Спершу задача, потім наклейка.'); q.pat(); hush = setTimeout(note, 2200); }
  function serve() {
    prize?.el.remove(); prize = null; const id = won || now.id; $('#prize').innerHTML = id ? '' : '<img src="im/w-done.webp" alt="">'; if (!id) return;
    const s = prize = make(id); s.el.classList.add('prize'); s.el.setAttribute('aria-label', won ? 'Приклеїти наклейку' : 'Наклейка за сьогоднішню задачу'); board.append(s.el); $('#prize').innerHTML = s.el.innerHTML; seat();
    for (const i of s.el.querySelectorAll('img')) if (!i.complete) i.onload = seat;
  }
  function seat() {
    if (!prize) return; const box = $('#prize'); box.style.width = ''; const L = board.getBoundingClientRect(), r = box.getBoundingClientRect(), n = prize.el.firstChild.firstElementChild, ar = n.naturalWidth ? n.naturalWidth / n.naturalHeight : n.viewBox?.baseVal ? n.viewBox.baseVal.width / n.viewBox.baseVal.height : 1.25;
    const w = Math.min(r.width, r.height * ar, prize.w > 180 ? 1e4 : prize.w * 1.5); prize.el.style.width = box.style.width = w + 'px'; prize.x = r.left - L.left + r.width / 2; prize.y = r.top - L.top + r.height / 2; prize.r = prize.tilt = 0; draw(prize);
  }
  function stick(vx = 0, vy = 0) {
    const s = prize; prize = won = null; st.set(s.id, s); layer.append(s.el); s.el.classList.remove('prize', 'peel'); s.el.classList.add('up'); s.el.style.zIndex = ++top; s.el.style.width = s.w * k + 'px'; label(s);
    if (vx || vy || s.x < zone.w && s.y < zone.h) land(s, vx, vy); else { s.p = spot(s); keep(s); s.r = s.p[2]; settle(s, s.p[0] * zone.w, s.p[1] * zone.h, 0, 0, () => navigator.vibrate?.(15)); }
    setTimeout(() => q.pat(), 260); fill(); serve(); $('#here').hidden = true; if (!calm.matches) prize?.el.classList.add('next'); $('#open').focus({ preventScroll: true }); app.stuck?.();
  }
  function fill() {
    now = app.today(); const h = $('h1', sheet); h.textContent = won ? 'Твоя!' : 'День ' + now.n; fit(h); note();
    $('#open').textContent = won ? 'Приклей за мене' : !now.id ? 'Розв\'язати стару ще раз' : now.done ? 'Виконати ще одну' : 'Виконати задачу дня';
    $('#serie').innerHTML = `${paw()}<b>${now.streak ? days(now.streak) + ' поспіль' : 'Серія ще попереду'}</b>${now.lives ? `<span role="img" title="Котяче життя врятує серію, якщо пропустиш день" aria-label="У запасі котячих життів: ${now.lives}">+${now.lives} життя</span>` : ''}<a href="#/tasks">${now.total} з ${now.all}</a>`;
    $('#week').innerHTML = now.week.map((d, i) => `<li class="${d.id ? 'on' : i === 6 ? 'now' : 'off'}" aria-label="${esc(d.label)}, ${d.id ? 'розв\'язано' : i === 6 ? 'ще ні' : d.saved ? 'врятовано котячим життям' : 'пропущено'}">${d.id ? `<button data-id="${d.id}" tabindex="-1" aria-hidden="true">${sticker(app.task(d.id))[1]}</button>` : `<i>${d.saved ? paw() : ''}</i>`}${d.n}</li>`).join('');
  }
  $('#week').onclick = e => { const c = e.target.closest('[data-id]'); if (c) app.look(c.dataset.id); };
  $('#open').onclick = () => won ? stick() : app.open(now.id || now.old);
  const again = () => { if (home.hidden || !now) return; lay(); if (seen.side !== side()) { seen.side = side(); seen.ink = app.get(key('ink')) ?? FIRST; ink.load(seen.ink); } seat(); }; new ResizeObserver(again).observe(board); new ResizeObserver(again).observe(sheet);

  return {
    /** fresh: щойно розв'язана задача, її наклейка ще на аркуші. */
    async show(fresh) {
      if (fresh) won = fresh; placing = null; home.classList.remove('placing'); if (tool !== null) take(null); fill(); lay(); const s = app.get(key('ink')) ?? FIRST; if (s !== seen.ink || side() !== seen.side) { seen.ink = s; seen.side = side(); ink.load(s); } serve(); q.wake();
      if (fresh && prize) { prize.el.classList.add('peel'); navigator.vibrate?.(15); await wait(500); if (won) q.pat(); }
    },
    /** Пішли з головної, не приклеївши: наклейка чекає в колекції. */
    hide() { if (!won) return; won = null; prize?.el.remove(); prize = null; app.toast('Наклейка в колекції. Приклеїш, коли схочеш.'); },
    has: id => !!placed()[id], on: on1, off, repaint: () => ink.paint(),
  };
}
