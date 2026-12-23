import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { remind, field, HOURS, TEXTS, SHORT } from '../web/remind.js';
const at = (d, h) => new Date(2026, 11, d, h), day = d => `2026-12-${String(d).padStart(2, '0')}`, st = (last, n = 0, lives = 0) => ({ last, n, lives });

test('після задачі нагадування не лякає', () => { for (let d = 1; d < 30; d++) assert.equal(remind(at(d, 21), st(day(d), 13)).mood, 'done'); });
test('увечері рятує живу серію й називає її', () => { for (let d = 1; d < 30; d++) for (const h of [21, 23]) { const r = remind(at(d + 1, h), st(day(d), 12)); assert.ok(r.risk); assert.match(r.title + r.body, /12 днів/); } });
test('про серію мовчить, доки їй менше трьох днів', () => { for (let d = 2; d < 30; d++) assert.doesNotMatch(Object.values(remind(at(d, 21), st(day(d - 1), 2))).join(' '), /2 дні|серія висить/); });
test('перерваною серією не лякає', () => { for (let d = 3; d < 30; d++) for (const h of [12, 17, 21]) { const r = remind(at(d, h), st(day(1), 45)); assert.ok(!r.risk); assert.doesNotMatch(r.title + r.body, /45 днів|undefined|NaN|=>/); } });
test('пропущений день із котячим життям серію не рве, і про це чесно сказано', () => {
  const r = remind(at(10, 12), st(day(8), 9, 1)); assert.match(r.title + r.body, /житт/); assert.match(r.title + r.body, /9 днів/);
  assert.ok(remind(at(10, 21), st(day(8), 9, 1)).risk); assert.ok(!remind(at(11, 21), st(day(8), 9, 1)).risk);
});
test('із запасним життям не лякає кінцем серії', () => { for (let d = 9; d < 30; d++) { const r = remind(at(d, 21), st(day(d - 1), 8, 1)); assert.match(r.title + r.body, /житт/); assert.doesNotMatch(r.title + r.body, /кінець|нулем/); } });
test('кругле число серії видно наперед', () => assert.match(remind(at(9, 12), st(day(8), 29)).title, /30/));
test('перший тиждень має близьку мету', () => assert.ok([2, 3, 4, 5].some(d => /тиж/.test(Object.values(remind(at(d, 12), st(day(d - 1), d - 1))).join(' ')))));
test('що довша тиша, то далі від жартів про серію, а через тиждень прощається', () => {
  assert.equal(remind(at(5, 17), st(day(2), 4)).mood, 'away'); const bye = remind(at(9, 17), st(day(2), 4)); assert.match(bye.title + bye.body, /не турбу|останн/i);
});
test('без жодної задачі теж є що сказати', () => { for (const h of [0, 9, 12, 17, 21, 23]) { const r = remind(at(5, h), st('')); assert.ok(r.title.length > 3 && r.body.length > 5); assert.ok(!r.risk); } });
test('щойно бачений текст відступає, доки є свіжіші', () => {
  const seen = {}; let last = '';
  for (let d = 2; d < 12; d++) { const r = remind(at(d, 17), st(day(d - 1), 45), seen); assert.ok(!(r.title in seen), `${d}: ${r.title}`); seen[r.title] = Math.round(Date.parse(day(d)) / 864e5); assert.notEqual(r.title, last); last = r.title; }
});
test('два дні поспіль текст не повторюється навіть без пам\'яті', () => { for (let d = 3; d < 30; d++) for (const h of [12, 17, 21]) for (const back of [1, 3]) { const say = n => remind(at(n, h), st(back === 1 ? day(n - 1) : n > 4 ? day(n - 3) : '2026-11-29', 45)).title; assert.notEqual(say(d), say(d + 1)); } });
test('колір і стан віджета йдуть за годинником', () => {
  const f = (h, s = st(day(4), 12), d = 5) => field(at(d, h), s); assert.equal(new Set([8, 13, 18, 20, 22, 23].map(h => f(h).color)).size, 6);
  assert.equal(f(13).risk, false); assert.equal(f(21).risk, true); assert.equal(f(23).risk, true); assert.equal(field(at(5, 21), st('')).risk, false);
  assert.equal(f(23, st(day(5), 13)).mood, 'done'); assert.equal(f(23, st(day(5), 13)).say, ''); assert.equal(f(13, st(day(1), 9)).mood, 'away'); assert.equal(f(13, st(day(1), 9)).n, 0);
});
test('біле на кожному полі читається', () => {
  const lum = c => { const v = [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255).map(x => x <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4); return .2126 * v[0] + .7152 * v[1] + .0722 * v[2]; };
  for (const [, , c] of HOURS) assert.ok(1.05 / (lum(c) + .05) >= 4.5, `${c} ${(1.05 / (lum(c) + .05)).toFixed(2)}`);
});
test('тексти вміщаються: сповіщення, один рядок віджета', () => {
  for (const l of Object.values(TEXTS)) for (const [t, b] of l) for (const x of [typeof t === 'function' ? t('200 днів') : t]) { assert.ok(x.length <= 33, x); assert.ok((typeof b === 'function' ? b('200 днів') : b).length <= 75, String(b)); }
  for (const l of Object.values(SHORT)) { assert.ok(l.length > 1); for (const t of l) assert.ok(t.length <= 22, t); }
});
test('кожен вигляд має свої картинки', () => { for (let d = 9; d < 16; d++) for (let h = 0; h < 24; h++) for (const x of [st(day(d - 1), 9), st(day(d), 9), st(day(2), 9), st('')]) { const f = field(at(d, h), x); for (const n of [`w-${f.pic}`, `w-${f.pic}-i`, `n-${f.img}`]) assert.ok(fs.existsSync(`web/im/${n}.webp`), n); } });
test('жодного чужого персонажа чи згадки', () => assert.doesNotMatch(JSON.stringify(TEXTS) + JSON.stringify(SHORT), /duo|сова|вогник/i));
