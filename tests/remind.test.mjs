import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { remind, TEXTS } from '../web/remind.js';
const at = (d, h) => new Date(2026, 11, d, h), day = d => `2026-12-${String(d).padStart(2, '0')}`;

test('після задачі нагадування не лякає', () => { for (let d = 1; d < 30; d++) assert.equal(remind(at(d, 21), day(d), 13).mood, 'proud'); });
test('увечері рятує живу серію й називає її', () => { for (let d = 1; d < 30; d++) { const r = remind(at(d + 1, 21), day(d), 12); assert.equal(r.mood, 'night'); assert.match(r.body, /12 днів/); } });
test('перерваною серією не лякає', () => { for (let d = 3; d < 30; d++) for (const h of [12, 17, 21]) { const r = remind(at(d, h), day(1), 45); assert.doesNotMatch(r.title + r.body, /45 днів|undefined|NaN|=>/); } });
test('кругле число серії видно наперед', () => assert.match(remind(at(9, 12), day(8), 29).title, /30/));
test('що довша тиша, то далі від жартів про серію', () => { assert.equal(remind(at(5, 17), day(2), 4).mood, 'door'); assert.equal(remind(at(20, 12), day(2), 4).mood, 'floor'); });
test('без жодної задачі теж є що сказати', () => { for (const h of [0, 9, 12, 17, 21, 23]) { const r = remind(at(5, h), '', 0); assert.ok(r.title.length > 3 && r.body.length > 5); } });
test('два дні поспіль текст не повторюється', () => { for (let d = 2; d < 30; d++) for (const h of [12, 17, 21]) for (const back of [1, 3, 9]) { const say = n => remind(at(n, h), back === 1 && d > 2 ? day(n - 1) : '2026-11-2' + back % 9, 5).title; assert.notEqual(say(d), say(d + 1)); } });
test('тексти вміщаються в сповіщення, картинка є в кожного настрою', () => {
  for (const l of Object.values(TEXTS)) for (const [t, b] of l) { assert.ok(t.length <= 33, t); assert.ok((typeof b === 'function' ? b('200 днів') : b).length <= 75, String(b)); }
  for (const m of ['day', 'desk', 'night', 'door', 'floor', 'proud']) for (const x of ['', '-i']) assert.ok(fs.existsSync(`web/im/n-${m}${x}.webp`), m);
});
