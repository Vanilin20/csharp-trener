import test from 'node:test'; import assert from 'node:assert/strict'; import { pack, unpack, thin, rub, FIRST } from '../web/ink.js'; import { Store } from '../web/store.js';
const line = (n, f) => Array.from({ length: n }, (_, i) => f(i));
test('малюнок переживає запис і читання', () => { const d = { w: 800, h: 600, lines: [{ c: 0, p: [[1, 2], [30, 4], [5, 60]] }, { c: 2, p: [[7, 8]] }] }; assert.deepEqual(unpack(pack(d)), d); assert.equal(pack({ w: 1, h: 1, lines: [] }), ''); assert.deepEqual(unpack('').lines, []); });
test('зіпсований запис не ламає дошку', () => { for (const s of ['x', '1;2;3', '100,100;0 a,b', ';;;', '100,100;0', null, 5]) assert.ok(Array.isArray(unpack(s).lines)); });
test('зайві точки прямої зникають, а злам лишається', () => { assert.equal(thin(line(100, i => [i, 0])).length, 2); assert.equal(thin([...line(50, i => [i, 0]), ...line(50, i => [50, i])]).length, 3); });
test('гумка ділить лінію навпіл і не чіпає далекого', () => {
  const l = [{ c: 1, p: [[0, 0], [100, 0]] }, { c: 0, p: [[0, 90], [100, 90]] }], r = rub(l, [50, 0], [50, 0], 10); assert.equal(r.length, 3); assert.equal(r[2], l[1]); assert.ok(r[0].p.at(-1)[0] <= 40 && r[1].p[0][0] >= 60);
  assert.equal(rub(l, [50, 40], [50, 45], 10), l); assert.equal(rub(l, [0, 0], [100, 0], 10).length, 1); // швидкий рух стирає все по дорозі
});
test('запис приймає сховище, перший напис теж', () => { const m = {}, s = new Store({ getItem: k => m[k] ?? null, setItem: (k, v) => { m[k] = v; } }); s.accept({ 'ink:w': { v: FIRST, at: 5 } }); assert.equal(s.get('ink:w'), FIRST); assert.equal(unpack(FIRST).lines.length, 5); });
