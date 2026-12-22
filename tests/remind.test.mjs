import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import vm from 'node:vm';
const src = fs.readFileSync(new URL('../web/sw.js', import.meta.url), 'utf8').replace('{/*FILES*/}', '{}'), at = (d, h) => new Date(2026, 11, d, h);
const ctx = { self: { addEventListener() { } }, registration: { scope: 'http://x/' }, URL, Date }; vm.runInNewContext(src + '\nthis.remind = remind;', ctx); const remind = (...a) => [...ctx.remind(...a)];

test('після задачі нагадування не лякає', () => assert.equal(remind(at(22, 21), '2026-12-22', 13)[0], 'Шарпик задоволений'));
test('увечері рятує живу серію й називає її', () => { for (let d = 1; d < 30; d++) assert.match(remind(at(d + 1, 21), `2026-12-${String(d).padStart(2, '0')}`, 12)[1], /12 днів/); });
test('перерваною серією не лякає', () => { for (let d = 10; d < 30; d++) for (const h of [12, 17, 21]) assert.doesNotMatch(remind(at(d, h), '2026-12-01', 12).join(' '), /12 днів|undefined|=>/); });
test('без жодної задачі теж є що сказати', () => { for (const h of [0, 9, 12, 17, 21, 23]) assert.ok(remind(at(5, h), '', 0).every(s => typeof s === 'string' && s.length > 5)); });
