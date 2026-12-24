// Іконка апки: на кожне місце свій файл. Телефон обрізає її колом чи квадратом, тож важливе має лежати ближче до середини.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import zlib from 'node:zlib';
const read = f => fs.readFileSync(new URL('../web/' + f, import.meta.url)), html = String(read('index.html')), build = fs.readFileSync(new URL('../tools/build.mjs', import.meta.url), 'utf8');
/** PNG у точки RGBA. */
function png(f) {
  const b = read(f), w = b.readUInt32BE(16), h = b.readUInt32BE(20), n = { 2: 3, 6: 4, 0: 1, 4: 2 }[b[25]], z = []; assert.equal(b[24], 8, f); assert.ok(n, f + ': тип ' + b[25]);
  for (let i = 8; i < b.length;) { const len = b.readUInt32BE(i); if (b.toString('latin1', i + 4, i + 8) === 'IDAT') z.push(b.subarray(i + 8, i + 8 + len)); i += len + 12; }
  const s = zlib.inflateSync(Buffer.concat(z)), row = w * n, d = Buffer.alloc(row * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < row; x++) {
    const t = s[y * (row + 1)], v = s[y * (row + 1) + 1 + x], a = x < n ? 0 : d[y * row + x - n], u = y ? d[(y - 1) * row + x] : 0, c = x < n || !y ? 0 : d[(y - 1) * row + x - n], p = a + u - c, pa = Math.abs(p - a), pb = Math.abs(p - u), pc = Math.abs(p - c);
    d[y * row + x] = v + [0, a, u, (a + u) >> 1, pa <= pb && pa <= pc ? a : pb <= pc ? u : c][t];
  }
  return { w, h, at(x, y) { const q = [...d.subarray(y * row + x * n, y * row + x * n + n)]; return n === 4 ? q : n === 3 ? [...q, 255] : [q[0], q[0], q[0], q[1] ?? 255]; } };
}
const corners = p => [[0, 0], [p.w - 1, 0], [0, p.h - 1], [p.w - 1, p.h - 1]].map(([x, y]) => p.at(x, y)[3]);
const icons = JSON.parse(read('manifest.webmanifest')).icons, sharp = icons.filter(i => i.type === 'image/png');

test('розмір у маніфесті збігається з файлом, є 192 і 512', () => { for (const i of sharp) { const p = png(i.src); assert.equal(`${p.w}x${p.h}`, i.sizes, i.src); } for (const purpose of ['any', 'maskable']) assert.deepEqual(sharp.filter(i => (i.purpose || 'any') === purpose).map(i => i.sizes).sort(), ['192x192', '512x512'], purpose); });
test('звичайна іконка має прозорі кути, а та, що обрізає телефон, залита до країв', () => { for (const i of sharp) assert.deepEqual(corners(png(i.src)), Array(4).fill(i.purpose === 'maskable' ? 255 : 0), i.src); });
test('у колі телефона окуляри з C# видно повністю', () => {
  for (const i of sharp.filter(i => i.purpose === 'maskable')) { const p = png(i.src); let white = 0; for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) { const [r, g, b] = p.at(x, y); if (Math.min(r, g, b) > 250) { white++; assert.ok(Math.hypot(x - p.w / 2, y - p.h / 2) < p.w * .4, `${i.src}: ${x}, ${y}`); } } assert.ok(white > p.w * p.h * .05, i.src); }
});
test('вкладка браузера бере малюнок, який не розмивається, а iPhone непрозорий квадрат 180', () => {
  assert.match(html, /<link rel="icon" href="icon\.svg" type="image\/svg\+xml">/); assert.match(String(read('icon.svg')), /^<svg [^>]*viewBox="0 0 1024 1024"/); const f = /<link rel="apple-touch-icon" href="([^"]+)">/.exec(html)[1], p = png(f); assert.equal(p.w, 180); assert.deepEqual(corners(p), [255, 255, 255, 255]);
});
test('значок сповіщення білий на прозорому: Android лишає від нього тільки форму', () => { const p = png('badge.png'); let on = 0; assert.equal(p.w, 96); for (let y = 0; y < 96; y++) for (let x = 0; x < 96; x++) { const [r, g, b, a] = p.at(x, y); if (a) { assert.deepEqual([r, g, b], [255, 255, 255], `${x}, ${y}`); on += a > 128; } } assert.ok(on > 96 * 96 * .2 && on < 96 * 96 * .75, `${on}`); });
test('усе, на що є посилання, потрапляє у збірку', () => { const names = [...icons.map(i => i.src), ...[...html.matchAll(/rel="(?:apple-touch-)?icon" href="([^"]+)"/g)].map(m => m[1]), 'badge.png']; for (const n of names) assert.ok(build.includes(`'${n}'`), n); });
