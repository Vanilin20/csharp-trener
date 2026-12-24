import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { remind, field, HOURS, TEXTS, LOOK, FEST } from '../web/remind.js';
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
const five = (n, from = 2, count = 40) => { const seen = {}; return Array.from({ length: count }, (_, i) => { const r = remind(new Date(2027, 1, from + i, 17), { last: new Date(2027, 1, from + i - 1, 12).toLocaleDateString('sv'), n, lives: 0 }, seen); seen[r.title] = Math.round(Date.UTC(2027, 1, from + i) / 864e5); return r; }); };
test('о 17:00 приходять і денні тексти, і надвечірні, жоден не повторюється, доки не пройдуть усі', () => {
  const all = [...TEXTS.day, ...TEXTS.desk], got = five(45, 2, all.length); assert.equal(new Set(got.map(r => r.title)).size, all.length); for (const [t] of all) assert.ok(got.some(r => r.title === t), t);
  for (let i = 1; i < got.length; i++) assert.notEqual(got[i].pic, got[i - 1].pic, `${got[i - 1].title} → ${got[i].title}`);
});
test('близьку мету першого тижня видно й о 17:00, але раз на день', () => {
  for (const n of [1, 3, 5]) { const seen = {}, r = remind(at(10, 17), st(day(9), n), seen); assert.match(r.title + r.body, /тиж/); }
  const seen = {}, noon = remind(at(10, 12), st(day(9), 3), seen); assert.match(noon.title + noon.body, /тиж/); seen[noon.title] = Math.round(Date.parse(day(10)) / 864e5); const five = remind(at(10, 17), st(day(9), 3), seen); assert.ok(![...TEXTS.goal].some(([t]) => five.title === (typeof t === 'function' ? t('4 дні') : t)), five.title);
});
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
  const all = [...Object.values(TEXTS).flat(), ...Object.values(FEST).map(([, , t, b]) => [t, b])];
  for (const [t, b] of all) for (const [x, max] of [[t, 33], [b, 75]]) { const y = typeof x === 'function' ? x('200 днів') : x; assert.ok(y.length > 2 && y.length <= max, `${y.length}: ${y}`); }
  for (const [k, l] of Object.entries(LOOK)) for (const [p, ...say] of l) { assert.equal(new Set(say).size, say.length, k); if (k !== 'done') assert.ok(say.length > 1, `${k} ${p}`); for (const t of say) assert.ok(t.length <= 22, `${t.length}: ${t}`); }
  for (const [d, [, say]] of Object.entries(FEST)) assert.ok(say.length <= 22, `${d}: ${say}`);
});
const POSES = [...new Set([...Object.values(LOOK).flat().map(x => x[0]), ...Object.values(FEST).map(x => x[0])].filter(x => typeof x === 'string'))];
const says = (mood, pic) => LOOK[mood].find(x => x[0] === pic)?.slice(1) || [];
test('картинок багато, і кожна має велику, широку й малу', () => {
  assert.ok(POSES.length >= 21, String(POSES.length)); for (const [k, l] of Object.entries(LOOK)) if (k !== 'saved') assert.ok(l.length >= 3, k);
  for (const p of POSES) for (const f of [`w-${p}`, `w-${p}-i`, `n-${p}`]) assert.ok(fs.existsSync(`web/im/${f}.webp`), f);
  const extra = fs.readdirSync('web/im').filter(f => /^[wn]-/.test(f) && !POSES.includes(f.replace(/^[wn]-|-i(?=\.)|\.webp$/g, ''))); assert.deepEqual(extra, []);
});
test('віджет: сусідні дні різні, а картинка з фразою не повторюється хоча б дев\'ять днів', () => {
  for (const h of [2, 7, 13, 17, 19, 22, 23]) { const all = Array.from({ length: 9 }, (_, i) => { const f = field(at(i + 8, h), st(day(i + 7), 40)); return `${f.pic} ${f.say}`; }); assert.equal(new Set(all).size, 9, `${h}: ${all}`); for (let i = 1; i < 9; i++) assert.notEqual(all[i].split(' ')[0], all[i - 1].split(' ')[0]); }
});
test('за один день віджет показує щонайменше п\'ять різних картинок', () => { for (let d = 7; d < 20; d++) assert.ok(new Set([7, 13, 17, 19, 22, 23].map(h => field(at(d, h), st(day(d - 1), 40)).pic)).size >= 5, String(d)); });
test('фраза на віджеті належить саме цій картинці', () => { for (let d = 3; d < 20; d++) for (const h of [2, 7, 13, 17, 19, 22, 23]) for (const x of [st(day(d - 1), 40), st(''), st(day(1), 9)]) { const f = field(at(d, h), x), fest = FEST[day(d).slice(5)]; assert.ok(says(f.mood, f.pic).includes(f.say) || fest?.[0] === f.pic && fest[1] === f.say, `${f.mood} ${f.pic}: ${f.say}`); } });
test('без серії про серію не кричить', () => { for (let d = 3; d < 30; d++) for (let h = 5; h < 24; h++) { const f = field(at(d, h), st('')); assert.doesNotMatch(f.say, /рятуй|рятувати|волосин|пропаде|зникне|тікає|лусне|моя серія|мою серію|з нуля/i); assert.ok(!['fright', 'puff', 'run', 'torch', 'night'].includes(f.pic), f.pic); } });
test('життя щойно врятувало серію: пластир на лобі', () => { for (let d = 10; d < 14; d++) assert.equal(field(at(d, 12), st(day(d - 2), 9, 1)).pic, 'plaster'); });
test('довга серія із запасним життям: вечори теж різні, а кінцем серії не лякає', () => {
  for (const [h, few] of [[22, 4], [23, 3]]) { const all = Array.from({ length: 9 }, (_, i) => field(at(i + 8, h), st(day(i + 7), 40, 2))); assert.ok(new Set(all.map(f => f.pic)).size >= few, `${h}`); assert.equal(new Set(all.map(f => f.pic + f.say)).size, 9, `${h}: ${all.map(f => f.say)}`); for (const f of all) { assert.ok(f.risk); assert.doesNotMatch(f.say, /серія|серію|з нуля|0 днів|останній/i); } }
  const seen = {}, pics = [], titles = []; for (let d = 2; d < 20; d++) { const r = remind(at(d, 21), st(day(d - 1), 45, 2), seen); seen[r.title] = Math.round(Date.parse(day(d)) / 864e5); pics.push(r.pic); titles.push(r.title); assert.match(r.title + r.body, /житт/); assert.match(r.title + r.body, /45 днів/); assert.doesNotMatch(r.title + r.body, /кінець|нулем/); } assert.ok(new Set(pics).size >= 7, `${pics}`); assert.ok(new Set(titles).size >= 12, `${new Set(titles).size}`);
});
test('свято видно, але серію воно не заступає', () => {
  const f = (d, h, s) => field(at(d, h), s); assert.equal(f(24, 13, st(day(23), 5)).pic, 'snow'); assert.equal(f(24, 13, st(day(24), 5)).pic, 'snow'); assert.equal(f(24, 13, st('')).say, FEST['12-24'][1]); assert.equal(remind(at(24, 17), st(day(23), 5)).title, FEST['12-24'][2]);
  assert.equal(f(24, 23, st(day(23), 5)).mood, 'last'); assert.notEqual(f(24, 21, st(day(23), 5)).pic, 'snow'); assert.match(Object.values(remind(at(24, 21), st(day(23), 5))).join(' '), /5 днів/); assert.notEqual(f(26, 13, st(day(25), 5)).pic, 'snow'); assert.equal(f(24, 13, st(day(20), 5)).mood, 'away'); assert.equal(f(24, 13, st(day(22), 9, 1)).pic, 'plaster');
  for (const d of Object.keys(FEST)) assert.match(d, /^(0[1-9]|1[0-2])-([0-2]\d|3[01])$/);
});
test('круглий день святкує гордий кіт', () => { for (const d of [9, 10, 11, 12, 13]) { assert.equal(field(at(d, 13), st(day(d), 30)).pic, 'proud'); assert.equal(remind(at(d, 17), st(day(d - 1), 29)).pic, 'proud'); } });
test('у кожного нагадування своя картинка, і вісімнадцять днів поспіль вони різні', () => {
  for (const [k, l] of Object.entries(TEXTS)) for (const [t, , p] of l) assert.ok(POSES.includes(p), `${k}: ${t}`);
  for (const h of [17, 21]) { const seen = {}, pics = [], titles = []; for (let d = 2; d < 20; d++) { const r = remind(at(d, h), st(day(d - 1), 45), seen); seen[r.title] = Math.round(Date.parse(day(d)) / 864e5); pics.push(r.pic); titles.push(r.title); } assert.ok(new Set(pics).size >= 7, `${h}: ${pics}`); assert.ok(new Set(titles).size >= 15, `${h}: ${new Set(titles).size}`); }
});
test('жодного чужого персонажа чи згадки', () => assert.doesNotMatch(JSON.stringify([TEXTS, LOOK, FEST]), /duo|сова|вогник/i));
