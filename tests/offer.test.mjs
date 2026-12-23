import test from 'node:test'; import assert from 'node:assert/strict'; import { what } from '../web/offer.js';
const x = o => what({ solved: 1, streak: 1, push: true, android: true, ...o });
test('спершу нагадування, віджет лише коли серія вже тримається', () => { assert.equal(x({ solved: 0, streak: 0 }), ''); assert.equal(x({}), 'push'); assert.equal(x({ push: false }), ''); assert.equal(x({ push: false, streak: 3, solved: 3 }), 'wid'); });
test('двічі не питаємо, на комп\'ютері віджет не пропонуємо', () => { assert.equal(x({ asked: { push: 'день' }, streak: 5 }), 'wid'); assert.equal(x({ asked: { push: 'день', wid: 'день' }, streak: 5 }), ''); assert.equal(x({ push: false, streak: 5, android: false }), ''); });
