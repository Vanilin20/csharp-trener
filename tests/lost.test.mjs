// Код людини не губиться: дві вкладки, два пристрої, повна пам'ять, зіпсований файл.
import test from 'node:test'; import assert from 'node:assert/strict';
import { Store, merge, solutions, solvedDays, sameCode, dayOf, shiftDay } from '../web/store.js';
const mem = () => { const m = {}; return { getItem: k => m[k] ?? null, setItem: (k, v) => { m[k] = v; } }; };

test('дві вкладки: те, що зробила одна, друга не затирає', () => {
  const box = mem(), a = new Store(box), b = new Store(box);
  a.addSolution('t', 'A'); b.set('settings', { theme: 'dark' });
  const after = new Store(box); assert.equal(solutions(after.items).t.length, 1); assert.equal(after.get('settings').theme, 'dark'); assert.equal(after.dirty.size, 2);
});
test('друга вкладка дізнається про зміну й каже про неї екранові', () => {
  const box = mem(), a = new Store(box), b = new Store(box), seen = []; b.on((keys, local) => seen.push([keys, local]));
  a.set('start', 'x'); assert.deepEqual(b.pull(), ['start']); assert.equal(b.get('start'), 'x'); assert.deepEqual(seen, [[['start'], false]]); assert.deepEqual(b.pull(), []);
});
test('синхронізоване в одній вкладці друга не надсилає вдруге', () => {
  const box = mem(), a = new Store(box), b = new Store(box); a.set('x', 1); b.pull(); a.sent([{ k: 'x', at: a.items.x.at }], 7);
  b.set('y', 2); assert.deepEqual([...new Store(box).dirty], ['y']); assert.equal(new Store(box).seq, 7);
});
test('код пристрою, змінений в одній вкладці, не повертається з другої', () => {
  const box = mem(), a = new Store(box), b = new Store(box); a.useCode('NEW'); b.set('y', 2); assert.equal(new Store(box).code, 'NEW');
});
test('чернетку змінено на двох пристроях: лишаються обидві', () => {
  const s = new Store(mem()); s.set('draft:t', 'мій код'); const at = s.items['draft:t'].at;
  const keys = s.accept({ 'draft:t': { v: 'код з ноутбука', at: at + 5 } });
  assert.equal(s.get('draft:t'), 'код з ноутбука'); assert.equal(s.get('other:draft:t').code, 'мій код'); assert.ok(keys.includes('other:draft:t')); assert.ok(s.dirty.has('other:draft:t'));
  const z = new Store(mem()); z.set('draft:t', 'новіший мій'); z.accept({ 'draft:t': { v: 'старіший чужий', at: 5 } });
  assert.equal(z.get('draft:t'), 'новіший мій'); assert.equal(z.get('other:draft:t').code, 'старіший чужий');
});
test('чернетка, яку вже синхронізовано, просто оновлюється', () => {
  const s = new Store(mem()); s.set('draft:t', 'a'); const at = s.items['draft:t'].at; s.sent([{ k: 'draft:t', at }], 1);
  s.accept({ 'draft:t': { v: 'b', at: at + 1 } }); assert.equal(s.get('draft:t'), 'b'); assert.equal(s.get('other:draft:t'), undefined);
});
test('стерта або така сама чернетка суперечки не робить', () => {
  const s = new Store(mem()); s.set('draft:t', 'a'); s.accept({ 'draft:t': { v: null, at: Date.now() + 9 } }); assert.equal(s.get('other:draft:t'), undefined);
  const p = new Store(mem()); p.set('draft:t', 'a'); p.accept({ 'draft:t': { v: 'a', at: Date.now() + 9 } }); assert.equal(p.get('other:draft:t'), undefined);
});
test('пам\'ять повна: апка каже про це, а зміни не губляться, коли місце з\'явиться', () => {
  const box = mem(), real = box.setItem; let full = 0; const s = new Store(box); s.onFull = () => full++;
  box.setItem = () => { throw new Error('QuotaExceededError'); }; s.addSolution('t', 'A'); assert.equal(full, 1); assert.equal(solutions(s.items).t.length, 1);
  box.setItem = real; s.set('x', 1); const after = new Store(box); assert.equal(solutions(after.items).t.length, 1); assert.equal(after.dirty.size, 2);
});
test('однаковий до мілісекунди час: усі пристрої обирають те саме', () => {
  const a = { k: { v: 'a', at: 5 } }, b = { k: { v: 'b', at: 5 } }, A = structuredClone(a), B = structuredClone(b); merge(A, b); merge(B, a); assert.deepEqual(A, B);
});
test('зайвий пробіл не стає новою версією, а новий день рахується', () => {
  const s = new Store(mem()); s.addSolution('t', 'int a = 1;\nint b;'); s.addSolution('t', 'int a = 1;  \nint b;\n\n'); assert.equal(solutions(s.items).t.length, 1);
  assert.ok(sameCode('a b', 'a  b')); assert.ok(!sameCode('a b', 'a c')); assert.ok(!sameCode('"a b"', '"a  b"'));
  const old = Object.values(s.items)[0]; old.v.day = shiftDay(dayOf(), -1); s.addSolution('t', 'int a = 1;\nint b;'); assert.equal(solvedDays(s.items).size, 2);
});
test('день із майбутнього (збитий годинник) серії не псує', () => {
  const s = new Store(mem()); s.items = { 'sol:1': { v: { task: 't', code: '', at: 1, day: '2099-01-01' }, at: 1 }, 'sol:2': { v: { task: 't', code: '', at: 1, day: '2026-01-01' }, at: 1 } };
  assert.deepEqual([...solvedDays(s.items)], ['2026-01-01']);
});
const file = items => JSON.stringify({ trener: 1, items });
test('файл копії: беремо лише записи правильного вигляду', () => {
  const s = new Store(mem()), good = { task: 't', code: 'A', at: 5, day: '2026-12-01' };
  const n = s.importText(file({
    'sol:11111111-1111-4111-8111-111111111111': { v: good, at: 5 }, 'sol:"><img src=x onerror=alert(1)>': { v: good, at: 5 }, 'sol:22222222-2222-4222-8222-222222222222': { v: { ...good, day: '<b>' }, at: 5 },
    settings: { v: { times: 5 }, at: 5 }, 'draft:t': { v: 'x', at: 'завтра' }, 'draft:z': { v: 'код', at: 6 }, чуже: { v: 1, at: 5 }, __proto__: { v: 1, at: 5 }, start: { v: { a: 1 }, at: 5 },
  })); assert.equal(n, 2); assert.deepEqual(Object.keys(s.items).sort(), ['draft:z', 'sol:11111111-1111-4111-8111-111111111111']);
});
test('файл копії: час із майбутнього не робить запис вічним', () => {
  const s = new Store(mem()); s.importText(file({ 'draft:t': { v: 'x', at: 9e15 } })); assert.ok(s.items['draft:t'].at <= Date.now() + 864e5);
});
