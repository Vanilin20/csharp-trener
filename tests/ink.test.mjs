import test from 'node:test'; import assert from 'node:assert/strict'; import { pack, unpack, thin, rub, join3, oldBoard, W, H } from '../web/ink.js'; import { Store } from '../web/store.js';
const line = (n, f) => Array.from({ length: n }, (_, i) => f(i));
test('малюнок переживає запис і читання', () => { const d = { w: 800, h: 600, lines: [{ c: 0, p: [[1, 2], [30, 4], [5, 60]] }, { c: 2, p: [[7, 8]] }] }; assert.deepEqual(unpack(pack(d)), d); assert.equal(pack({ w: 1, h: 1, lines: [] }), ''); assert.deepEqual(unpack('').lines, []); });
test('зіпсований запис не ламає дошку', () => { for (const s of ['x', '1;2;3', '100,100;0 a,b', ';;;', '100,100;0', null, 5]) assert.ok(Array.isArray(unpack(s).lines)); });
test('зайві точки прямої зникають, а злам лишається', () => { assert.equal(thin(line(100, i => [i, 0])).length, 2); assert.equal(thin([...line(50, i => [i, 0]), ...line(50, i => [50, i])]).length, 3); });
test('гумка ділить лінію навпіл і не чіпає далекого', () => {
  const l = [{ c: 1, p: [[0, 0], [100, 0]] }, { c: 0, p: [[0, 90], [100, 90]] }], r = rub(l, [50, 0], [50, 0], 10); assert.equal(r.length, 3); assert.equal(r[2], l[1]); assert.ok(r[0].p.at(-1)[0] <= 40 && r[1].p[0][0] >= 60);
  assert.equal(rub(l, [50, 40], [50, 45], 10), l); assert.equal(rub(l, [0, 0], [100, 0], 10).length, 1); // швидкий рух стирає все по дорозі
});
const mem = () => { const m = {}; return { getItem: k => m[k] ?? null, setItem: (k, v) => { m[k] = v; } }; }, OLD = '400,300;2 96,54 -14,-11 -17,-3 -16,7 -11,15 -4,19 5,18 13,14 17,4 16,-6 9,-9;2 128,50 -6,30 -5,31 -1,8;2 152,48 -5,31 -6,32 -2,9;2 108,72 27,-3 27,-1 6,1;2 104,95 28,-3 27,-2 5,2';
test('малювали на двох пристроях одразу: лишаються обидва малюнки, а стерте не вертається', () => {
  const size = '1600,1200;', base = size + '0 1,1 5,5;1 9,9 3,3', a = size + '0 1,1 5,5;1 9,9 3,3;2 50,50 1,1', b = size + '1 9,9 3,3;0 70,70 2,2';
  assert.equal(join3(base, a, b), size + '1 9,9 3,3;2 50,50 1,1;0 70,70 2,2'); assert.equal(join3(base, a, base), a); assert.equal(join3(base, base, b), b); assert.equal(join3(base, '', a), size + '2 50,50 1,1'); assert.equal(join3('', '', ''), '');
});
test('дві старі дошки стають однією: новіше місце наклейки, новіший малюнок, без напису C#', () => {
  const big = '1282,650;' + unpack(OLD).lines.map(l => pack({ w: 1, h: 1, lines: [{ c: 2, p: l.p.map(([x, y]) => [x * 2.1667, y * 2.1667]) }] }).split(';')[1]).join(';');
  const r = oldBoard({ 'board:w': { v: { a: [.1, .2, 3], b: [.5, .5, 0] }, at: 10 }, 'board:p': { v: { b: [.7, .7, 1] }, at: 20 }, 'ink:w': { v: big + ';1 100,65 100,0', at: 30 }, 'ink:p': { v: '354,405;0 10,10 5,5', at: 5 } });
  assert.deepEqual(r['st:a'], { v: [.1, .2, 3], at: 10 }); assert.deepEqual(r['st:b'], { v: [.7, .7, 1], at: 20 }); assert.equal(r.ink.at, 30); const d = unpack(r.ink.v); assert.equal(d.lines.length, 1); assert.deepEqual([d.w, d.h, d.lines[0].c], [W, H, 1]); assert.ok(Math.abs(d.lines[0].p[0][0] - 185) < 2);
  assert.deepEqual(oldBoard({ 'ink:p': { v: OLD, at: 7 } }), {}); // саме лише C# не переноситься
  assert.deepEqual(oldBoard({ 'st:a': { v: null, at: 1 }, ink: { v: '', at: 1 }, 'board:w': { v: { a: [.1, .2, 3] }, at: 10 }, 'ink:w': { v: '10,10;0 1,1', at: 10 } }), {}); // уже перенесено
});
test('сховище: наклейки й малюнок спільні для всіх пристроїв, одночасні малюнки не губляться', () => {
  const s = new Store(mem()); s.set('st:dveri', [.2, .3, 4]); s.set('ink', '1600,1200;0 1,1 2,2'); s.sent([...s.dirty].map(k => ({ k, ...s.items[k] })), 1); assert.equal(s.dirty.size, 0);
  s.set('ink', '1600,1200;0 1,1 2,2;1 5,5 1,1'); s.accept({ ink: { v: '1600,1200;0 1,1 2,2;2 8,8 1,1', at: Date.now() + 5000 } }); assert.equal(s.get('ink'), '1600,1200;0 1,1 2,2;1 5,5 1,1;2 8,8 1,1'); assert.ok(s.dirty.has('ink'));
  s.set('ink', ''); s.accept({ ink: { v: '1600,1200;0 1,1 2,2;2 8,8 1,1', at: 1 } }); assert.equal(s.get('ink'), ''); // витерли після того, як побачили чуже: порожньо
  s.accept({ 'st:dveri': { v: 'зле', at: Date.now() + 9000 } }); assert.deepEqual(s.get('st:dveri'), [.2, .3, 4]);
});
