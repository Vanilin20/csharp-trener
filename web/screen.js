// Екран консолі: рядки з клітинок і курсор, як у справжньому вікні. Де курсор, рахує й програма: src/Support/Console.cs.
const DIM = ['#5b6b70', '#e5564a', '#3fbf5f', '#d9a520', '#5c8dff', '#c56bd6', '#33b5c0', '#e9f3f4'], LIT = ['#8fa9af', '#ff9a8d', '#8df0a8', '#ffe066', '#7fb2ff', '#f3a2ff', '#7be9f2', '#ffffff'], KEEP = 1000;
const cube = n => n < 8 ? DIM[n] : n < 16 ? LIT[n - 8] : n > 231 ? `rgb(${Array(3).fill(8 + (n - 232) * 10)})` : `rgb(${[36, 6, 1].map(k => Math.floor((n - 16) / k) % 6).map(v => v && 55 + v * 40)})`;

export class Screen {
  rows = [[]]; base = 0; x = 0; y = 0; width = 120; grid = false; title = ''; cursor = true; bell = 0; tail = ''; dirty = new Set([0]); fg = ''; bg = ''; bold = false; under = false; turn = false;
  style() { const f = this.turn ? this.bg || '#0c1416' : this.fg, b = this.turn ? this.fg || '#e9f3f4' : this.bg; return (f ? `color:${f};` : '') + (b ? `background:${b};` : '') + (this.bold ? 'font-weight:700;' : '') + (this.under ? 'text-decoration:underline;' : ''); }
  row(y) { while (this.base + this.rows.length <= y) { this.dirty.add(this.base + this.rows.length); this.rows.push([]); } if (y < this.base) return []; this.dirty.add(y); return this.rows[y - this.base]; }
  trim() { if (this.rows.length > KEEP + 200) { const n = this.rows.length - KEEP; this.rows.splice(0, n); this.base += n; } }
  put(ch, css) {
    if (this.x >= this.width) { this.x = 0; this.y++; if (this.rows.length > KEEP + 200) this.trim(); } const r = this.row(this.y); while (r.length < this.x) r.push([' ', '']);
    r[this.x++] = [ch, css]; if (ch.length > 1) { if (this.x < this.width) r[this.x] = ['', css]; this.x++; }
  }
  /** cls: свій клас замість кольору програми (те, що ввела людина). */
  write(text, cls) {
    const s = this.tail + text; this.tail = ''; let css = cls ? '.' + cls : this.style();
    for (let i = 0; i < s.length; i++) {
      const c = s[i], n = s.charCodeAt(i);
      if (c === '\x1b') {
        const m = /^\x1b(?:\[([?\d;]*)([A-Za-z])|\]0;([^\x07]*)\x07)/.exec(s.slice(i, i + 400)); if (!m) { if (s.length - i < 400 && /^\x1b(?:$|\[[?\d;]*$|\][^\x07]*$)/.test(s.slice(i))) { this.tail = s.slice(i); return; } continue; }
        i += m[0].length - 1; if (m[3] != null) this.title = m[3]; else this.code(m[1], m[2]); if (!cls) css = this.style();
      } else if (c === '\n') { this.x = 0; this.row(++this.y); if (this.rows.length > KEEP + 200) this.trim(); } else if (c === '\r') this.x = 0; else if (c === '\b') this.x = Math.max(0, this.x - 1); else if (c === '\t') this.x = Math.min(this.width - 1, (this.x >> 3) + 1 << 3); else if (c === '\x07') this.bell++;
      else if (n >= 32) { if (n >= 0xd800 && n < 0xdc00 && i + 1 < s.length) this.put(c + s[++i], css); else if (n >= 0xdc00 && n < 0xe000 && this.x > 0) { const r = this.row(this.y); if (r[this.x - 1]) r[this.x - 1][0] += c; this.x++; } else this.put(c, css); }
    }
  }
  code(args, k) {
    const a = args.replace('?', '').split(';').map(v => v === '' ? undefined : +v), n = a[0] ?? 1;
    if (k === 'm') for (let i = 0; i < a.length; i++) {
      const v = a[i] ?? 0;
      if (v === 0) { this.fg = this.bg = ''; this.bold = this.under = this.turn = false; } else if (v === 1) this.bold = true; else if (v === 4) this.under = true; else if (v === 7) this.turn = true; else if (v === 22) this.bold = false; else if (v === 24) this.under = false; else if (v === 27) this.turn = false;
      else if (v >= 30 && v < 38) this.fg = DIM[v - 30]; else if (v >= 90 && v < 98) this.fg = LIT[v - 90]; else if (v === 39) this.fg = ''; else if (v >= 40 && v < 48) this.bg = v === 40 ? '#000' : DIM[v - 40]; else if (v >= 100 && v < 108) this.bg = LIT[v - 100]; else if (v === 49) this.bg = '';
      else if (v === 38 || v === 48) { const c = a[i + 1] === 5 ? cube(a[i + 2] || 0) : `rgb(${[a[i + 2] || 0, a[i + 3] || 0, a[i + 4] || 0]})`; i += a[i + 1] === 5 ? 2 : 4; if (v === 38) this.fg = c; else this.bg = c; }
    }
    else if (k === 'H' || k === 'f') { this.grid = true; this.y = Math.max(this.base, (a[0] ?? 1) - 1); this.x = Math.min(this.width - 1, (a[1] ?? 1) - 1); this.row(this.y); }
    else if (k === 'J') { if (a[0] === 2 || a[0] === 3) { this.rows = [[]]; this.base = this.x = this.y = 0; this.dirty = new Set(['all']); } }
    else if (k === 'K') { const r = this.row(this.y); if (a[0] === 1) for (let i = 0; i <= this.x && i < r.length; i++) r[i] = [' ', '']; else r.length = a[0] === 2 ? 0 : Math.min(r.length, this.x); }
    else if (k === 'A') this.y = Math.max(this.base, this.y - n); else if (k === 'B') this.row(this.y += n); else if (k === 'C') this.x = Math.min(this.width - 1, this.x + n); else if (k === 'D') this.x = Math.max(0, this.x - n);
    else if (k === 't' && a[0] === 8) this.width = a[2] || 120; else if (args === '?25') this.cursor = k === 'h';
  }
  /** Рядок шматками однакового вигляду: [текст, вигляд]. */
  runs(y, from = 0, to = Infinity) { const o = []; for (const [c, s] of (this.rows[y - this.base] || []).slice(from, to)) if (o.length && o.at(-1)[1] === s) o.at(-1)[0] += c; else o.push([c, s]); return o; }
  text() { return this.rows.map(r => r.map(c => c[0]).join('').trimEnd()).join('\n'); }
}
