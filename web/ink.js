// Малюнок маркером: штрихи як список точок, тож його видно чітко на будь-якому екрані, а гумка справді стирає шматки ліній.
// Запис: «1600,1200;колір x,y dx,dy dx,dy;…», перша точка від лівого верхнього краю, далі кроки від попередньої.
/** Дошка одна на всіх пристроях і всюди має ті самі пропорції, тож точки зберігаються в її одиницях, а не в пікселях екрана. */
export const W = 1600, H = 1200; const FULL = 90000, near = (n, a, b) => Math.min(b, Math.max(a, n));
/** Прибирає точки, без яких лінія майже та сама (Дуглас і Пекер). */
export function thin(p, eps = .9) {
  if (p.length < 3) return p.slice(); const keep = new Uint8Array(p.length); keep[0] = keep[p.length - 1] = 1; const work = [[0, p.length - 1]];
  while (work.length) { const [a, b] = work.pop(), [ax, ay] = p[a], dx = p[b][0] - ax, dy = p[b][1] - ay, len = Math.hypot(dx, dy); let far = eps, at = 0; for (let i = a + 1; i < b; i++) { const d = len ? Math.abs((p[i][0] - ax) * dy - (p[i][1] - ay) * dx) / len : Math.hypot(p[i][0] - ax, p[i][1] - ay); if (d > far) { far = d; at = i; } } if (at) { keep[at] = 1; work.push([a, at], [at, b]); } }
  return p.filter((_, i) => keep[i]);
}
export const pack = ({ w, h, lines }) => lines.length ? `${Math.round(w)},${Math.round(h)};` + lines.map(l => { let x = 0, y = 0; return l.c + ' ' + l.p.map(q => { const X = Math.round(q[0]), Y = Math.round(q[1]), s = `${X - x},${Y - y}`; x = X; y = Y; return s; }).join(' '); }).join(';') : '';
export function unpack(s) {
  const [size, ...l] = String(s || '').split(';'), [w, h] = size.split(',').map(Number); if (!(w > 0 && h > 0)) return { w: 0, h: 0, lines: [] };
  return { w, h, lines: l.map(t => { const [c, ...q] = t.split(' '); let x = 0, y = 0; return { c: +c || 0, p: q.map(v => { const [a, b] = v.split(',').map(Number); return [x += a, y += b]; }).filter(v => v.every(Number.isFinite)) }; }).filter(t => t.p.length) };
}
/** Малюнок змінили тут і на іншому пристрої. base це те, що обидва бачили востаннє: нове лишається з обох, стерте ніде не вертається. */
export function join3(base, mine, theirs) {
  if (mine === theirs || theirs === base) return mine; if (mine === base) return theirs; const cut = s => String(s || '').split(';').slice(1).filter(Boolean), o = new Set(cut(base)), a = cut(mine), b = cut(theirs), A = new Set(a), B = new Set(b);
  const l = [...a.filter(x => B.has(x) || !o.has(x)), ...b.filter(x => !A.has(x) && !o.has(x))].join(';'), all = l && `${W},${H};${l}`; return all.length > FULL ? mine : all;
}
/** Стирає все ближче за r до відрізка від a до b. Лінія, через яку пройшли, розпадається на дві. */
export function rub(lines, a, b, r) {
  const dx = b[0] - a[0], dy = b[1] - a[1], n = dx * dx + dy * dy, near = q => { const t = n ? Math.max(0, Math.min(1, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / n)) : 0; return Math.hypot(q[0] - a[0] - t * dx, q[1] - a[1] - t * dy) < r; };
  const box = [Math.min(a[0], b[0]) - r, Math.min(a[1], b[1]) - r, Math.max(a[0], b[0]) + r, Math.max(a[1], b[1]) + r], out = []; let hit = false;
  for (const l of lines) {
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const [x, y] of l.p) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); } if (x1 < box[0] || x0 > box[2] || y1 < box[1] || y0 > box[3]) { out.push(l); continue; }
    const dense = [l.p[0]]; for (let i = 1; i < l.p.length; i++) { const [px, py] = l.p[i - 1], [x, y] = l.p[i], k = Math.ceil(Math.hypot(x - px, y - py) / 4); for (let j = 1; j <= k; j++) dense.push([px + (x - px) * j / k, py + (y - py) * j / k]); }
    if (!dense.some(near)) { out.push(l); continue; } hit = true; let run = []; for (const q of [...dense, null]) if (q && !near(q)) run.push(q); else { if (run.length > 1) out.push({ c: l.c, p: thin(run, .5) }); run = []; }
  }
  return hit ? out : lines;
}

export class Ink {
  /** colors() вертає кольори маркерів теми; changed(запис) після кожного штриха; full() коли місця більше немає. */
  constructor(canvas, { colors, changed, full }) { this.c = canvas; this.x = canvas.getContext('2d'); this.o = { colors, changed, full }; this.d = { w: W, h: H, lines: [] }; this.past = []; }
  /** Малюнок прийшов збоку. from це те, що було видно досі, to те, що прийшло: кроки «Повернути» лишаються, але чужих штрихів не зачіпають. */
  load(s, from, to = s) { this.d = { ...unpack(s), w: W, h: H }; this.past = from == null ? [] : this.past.map(p => join3(from, p, to)); this.paint(); }
  size(w, h) { const q = Math.min(3, devicePixelRatio || 1); this.w = w; this.h = h; if (this.c.width !== Math.round(w * q) || this.c.height !== Math.round(h * q)) { this.c.width = Math.round(w * q); this.c.height = Math.round(h * q); } this.q = q; this.paint(); }
  get k() { return this.w / W; }
  at(x, y) { return [near(x / this.k, 0, W), near(y / this.k, 0, H)]; }
  line(l, k) { // перо маркера скошене: поперек руху товще, уздовж тонше
    const x = this.x, p = l.p, nib = Math.max(2.6, this.w * .0054); x.strokeStyle = x.fillStyle = this.o.colors()[l.c] || this.o.colors()[0]; x.lineCap = x.lineJoin = 'round';
    if (p.length === 1) { x.beginPath(); x.arc(p[0][0] * k, p[0][1] * k, nib * .62, 0, 7); x.fill(); return; }
    let ax = p[0][0] * k, ay = p[0][1] * k, wd = 0; for (let i = 1; i < p.length; i++) {
      const cx = p[i - 1][0] * k, cy = p[i - 1][1] * k, ex = p[i][0] * k, ey = p[i][1] * k, last = i === p.length - 1, mx = last ? ex : (cx + ex) / 2, my = last ? ey : (cy + ey) / 2, to = nib * (.78 + .5 * Math.abs(Math.sin(Math.atan2(ey - cy, ex - cx) - .75))), n = Math.max(1, Math.ceil(Math.hypot(mx - ax, my - ay) / 5));
      wd ||= to; let sx = ax, sy = ay; for (let j = 1; j <= n; j++) { const t = j / n, u = 1 - t, X = u * u * ax + 2 * u * t * cx + t * t * mx, Y = u * u * ay + 2 * u * t * cy + t * t * my; wd += (to - wd) * .35; x.lineWidth = wd; x.beginPath(); x.moveTo(sx, sy); x.lineTo(X, Y); x.stroke(); sx = X; sy = Y; } ax = mx; ay = my;
    }
  }
  paint() { if (!this.w) return; const x = this.x; x.setTransform(this.q, 0, 0, this.q, 0, 0); x.clearRect(0, 0, this.w, this.h); const k = this.k; for (const l of this.d.lines) this.line(l, k); if (this.now) this.line(this.now, k); }
  begin(tool, x, y) { this.past.push(pack(this.d)); if (this.past.length > 30) this.past.shift(); const p = this.at(x, y); this.tool = tool; if (tool === 'e') { this.last = p; this.wipe(p); } else { this.now = { c: tool, p: [p] }; this.paint(); } }
  move(x, y) { const p = this.at(x, y); if (this.tool === 'e') return this.wipe(p); if (!this.now) return; const l = this.now.p.at(-1); if (Math.hypot(p[0] - l[0], p[1] - l[1]) * this.k < 1.2) return; this.now.p.push(p); this.paint(); }
  wipe(p) { const l = rub(this.d.lines, this.last, p, (this.w < 700 ? 17 : 24) / this.k); this.last = p; if (l !== this.d.lines) { this.d.lines = l; this.paint(); } }
  end() {
    if (this.now) { this.now.p = thin(this.now.p, Math.min(2.5, .9 / this.k)); this.d.lines.push(this.now); this.now = null; if (pack(this.d).length > FULL) { this.d.lines.pop(); this.past.pop(); this.o.full(); } this.paint(); }
    this.tool = null; this.o.changed(pack(this.d));
  }
  undo() { if (!this.past.length) return false; const s = this.past.pop(); this.d = { ...unpack(s), w: W, h: H }; this.paint(); this.o.changed(s); return true; }
  clear() { this.past.push(pack(this.d)); this.d.lines = []; this.paint(); this.o.changed(''); }
}

// ---------- перехід зі старої версії: там було дві дошки, для ноутбука (w) й телефона (p), і готовий напис C# ----------
const SIGN = unpack('400,300;2 96,54 -14,-11 -17,-3 -16,7 -11,15 -4,19 5,18 13,14 17,4 16,-6 9,-9;2 128,50 -6,30 -5,31 -1,8;2 152,48 -5,31 -6,32 -2,9;2 108,72 27,-3 27,-1 6,1;2 104,95 28,-3 27,-2 5,2').lines;
const frame = p => { const x = Math.min(...p.map(q => q[0])), y = Math.min(...p.map(q => q[1])); return [x, y, Math.max(...p.map(q => Math.max(q[0] - x, q[1] - y))) || 1]; };
const ready = l => SIGN.some(s => { if (l.c !== s.c || l.p.length !== s.p.length) return false; const [x, y, n] = frame(l.p), [X, Y, N] = frame(s.p); return l.p.every((q, i) => Math.hypot((q[0] - x) / n - (s.p[i][0] - X) / N, (q[1] - y) / n - (s.p[i][1] - Y) / N) < .06); });
/** Записи сховища → нові записи з тим самим часом, тому на всіх пристроях виходить однаково. Старі лишаються як були. */
export function oldBoard(items) {
  const out = {}, sides = ['w', 'p'];
  if (!Object.keys(items).some(k => k.startsWith('st:'))) for (const e of sides.map(s => items['board:' + s]).filter(e => e?.v).sort((a, b) => a.at - b.at)) for (const [id, p] of Object.entries(e.v)) out['st:' + id] = { v: p, at: e.at };
  if (!items.ink) for (const e of sides.map(s => items['ink:' + s]).filter(e => e?.v).sort((a, b) => a.at - b.at)) {
    const d = unpack(e.v), lines = d.lines.filter(l => !ready(l)); if (!lines.length) continue; const k = Math.min(H / d.h, W / Math.max(1, ...lines.flatMap(l => l.p.map(q => q[0]))));
    out.ink = { v: pack({ w: W, h: H, lines: lines.map(l => ({ c: l.c, p: l.p.map(([x, y]) => [near(x * k, 0, W), near(y * k, 0, H)]) })) }), at: e.at };
  }
  return out;
}
