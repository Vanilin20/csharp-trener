import test from 'node:test'; import assert from 'node:assert/strict'; import { unlike } from '../web/diff.js'; import { Screen } from '../web/screen.js';
const L = s => s.split(' ');
test('пропущений рядок: позначено лише його', () => assert.deepEqual(unlike(L('1 2 3 4 5'), L('1 3 4 5')), { need: [1], got: [] }));
test('зайвий рядок: позначено лише його', () => assert.deepEqual(unlike(L('1 2 3'), L('1 1 2 3')), { need: [], got: [1] }));
test('інший рядок посередині', () => assert.deepEqual(unlike(L('1 2 3'), L('1 x 3')), { need: [1], got: [1] }));
test('пробіли в кінці рядка не рахуються, на початку рахуються', () => { assert.deepEqual(unlike(['a', 'b'], ['a  ', ' b']), { need: [1], got: [1] }); });
test('нічого не виведено й величезний вивід', () => {
  assert.deepEqual(unlike(['a'], []), { need: [0], got: [] }); const big = Array.from({ length: 20000 }, (_, i) => 'r' + i), t = Date.now(), r = unlike(big, big.map((x, i) => i === 9999 ? '!' : x)); assert.deepEqual(r, { need: [9999], got: [9999] }); assert.ok(Date.now() - t < 500);
});
test('вивід без жодного переносу теж не росте без меж', () => { const s = new Screen(); s.write('x'.repeat(300000)); assert.ok(s.rows.length <= 1200, String(s.rows.length)); s.write('кінець'); assert.ok(s.text().endsWith('кінець')); });
