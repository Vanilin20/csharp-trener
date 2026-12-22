import test from 'node:test'; import assert from 'node:assert/strict';
import { Store, merge, streak, bestStreak, daily, dayOf, shiftDay, solutions } from '../web/store.js';
const mem = () => { const m = {}; return { getItem: k => m[k] ?? null, setItem: (k, v) => { m[k] = v; } }; };

test('дні переходять через місяць, рік і переведення годинника', () => {
  assert.equal(shiftDay('2026-12-31', 1), '2027-01-01'); assert.equal(shiftDay('2027-03-01', -1), '2027-02-28');
  assert.equal(shiftDay('2027-03-28', 1), '2027-03-29'); assert.equal(dayOf(new Date(2026, 11, 22, 23, 59)), '2026-12-22');
});
test('стрік: сьогодні ще не зроблено, але вчора було', () => {
  const d = new Set(['2026-12-20', '2026-12-21']);
  assert.equal(streak(d, '2026-12-22'), 2); d.add('2026-12-22'); assert.equal(streak(d, '2026-12-22'), 3);
  assert.equal(streak(d, '2026-12-24'), 0); assert.equal(streak(new Set(), '2026-12-24'), 0);
});
test('найдовший стрік', () => assert.equal(bestStreak(new Set(['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-05'])), 3));
test('два пристрої без мережі: лишаються обидві версії коду', () => {
  const a = new Store(mem()), b = new Store(mem());
  a.addSolution('t', 'A'); b.addSolution('t', 'B');
  a.accept(b.items); b.accept(a.items);
  assert.deepEqual(solutions(a.items).t.map(s => s.code).sort(), ['A', 'B']); assert.deepEqual(a.items, b.items);
});
test('новіша чернетка перемагає, старіша не затирає', () => {
  const x = { d: { v: 'new', at: 5 } }; assert.deepEqual(merge(x, { d: { v: 'old', at: 3 } }), []); assert.equal(x.d.v, 'new');
  assert.deepEqual(merge(x, { d: { v: 'newer', at: 9 } }), ['d']); assert.equal(x.d.v, 'newer');
});
test('щоденна: порядок, старт, відкладені, залишок', () => {
  const o = ['a', 'b', 'c', 'd'], s = new Set(), k = new Set(); const D = st => daily(o, x => s.has(x), x => k.has(x), st);
  assert.equal(D(), 'a'); assert.equal(D('c'), 'c'); s.add('c'); assert.equal(D('c'), 'd'); k.add('d'); assert.equal(D('c'), 'd');
  assert.equal(D(), 'a'); k.add('a'); assert.equal(D(), 'b'); s.add('d'); assert.equal(D('c'), 'a'); s.add('a'); s.add('b'); assert.equal(D(), null);
});
test('стан переживає перезапуск, той самий код двічі за день не дублюється', () => {
  const m = mem(), a = new Store(m); a.addSolution('t', 'A'); a.addSolution('t', 'A'); a.addSolution('t', 'B');
  assert.equal(solutions(new Store(m).items).t.length, 2);
});
test('копія у файл і назад', () => {
  const a = new Store(mem()), b = new Store(mem()); a.addSolution('t', 'A');
  assert.equal(b.importText(a.exportText()), 1); assert.equal(b.dirty.size, 1); assert.throws(() => b.importText('{}'));
});
