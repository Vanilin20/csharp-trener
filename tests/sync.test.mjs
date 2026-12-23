import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import { DatabaseSync } from 'node:sqlite';
import worker, { localSlot, remind } from '../sync/worker.js';

// D1 на справжньому SQLite
function d1() {
  const db = new DatabaseSync(':memory:'); db.exec(fs.readFileSync(new URL('../sync/schema.sql', import.meta.url), 'utf8'));
  const st = (sql, a = []) => ({ bind: (...x) => st(sql, x), first: async () => db.prepare(sql).get(...a) ?? null, all: async () => ({ results: db.prepare(sql).all(...a) }), run: async () => db.prepare(sql).run(...a) });
  return { raw: db, prepare: s => st(s), batch: async l => { db.exec('BEGIN'); try { for (const x of l) await x.run(); db.exec('COMMIT'); } catch (e) { db.exec('ROLLBACK'); throw e; } } };
}
const mk = async () => ({ DB: d1() });
const C = 'ABCDE-FGHJK-LMNPQ-RSTUV', D = 'ABCDE-FGHJK-LMNPQ-RSTUW';
const call = async (env, path, body, origin = 'https://vanilin20.github.io') => { if (path === '/sync' && body.create === undefined && !body.join) body = { ...body, create: true }; const r = await worker.fetch(new Request('https://w' + path, { method: 'POST', headers: { origin }, body: JSON.stringify(body) }), env); return { status: r.status, ...(await r.json()) }; };

test('запис з одного пристрою приходить на інший, чужий код нічого не бачить', async () => {
  const env = await mk();
  const a = await call(env, '/sync', { code: C, since: 0, changes: [{ k: 'x', v: { a: 1 }, at: 5 }] }); assert.equal(a.seq, 1);
  const b = await call(env, '/sync', { code: C, since: 0, changes: [] }); assert.deepEqual(b.items, [{ k: 'x', v: { a: 1 }, at: 5 }]);
  assert.deepEqual((await call(env, '/sync', { code: C, since: b.seq })).items, []); assert.deepEqual((await call(env, '/sync', { code: D, since: 0 })).items, []);
});
test('старіша зміна не затирає новішу', async () => {
  const env = await mk(); const put = (v, at) => call(env, '/sync', { code: C, since: 0, changes: [{ k: 'd', v, at }] });
  await put('new', 9); const r = await put('old', 3); assert.equal(r.items[0].v, 'new'); assert.equal((await put('newer', 10)).items[0].v, 'newer');
});
test('багато записів приходять сторінками без втрат', async () => {
  const env = await mk(); for (let p = 0; p < 7; p++) await call(env, '/sync', { code: C, since: 1e9, changes: Array.from({ length: 100 }, (_, i) => ({ k: `k${p}-${i}`, v: i, at: 1 })) });
  const got = new Set(); let since = 0, more = true, n = 0; while (more && n++ < 20) { const r = await call(env, '/sync', { code: C, since }); r.items.forEach(i => got.add(i.k)); since = r.seq; more = r.more; } assert.equal(got.size, 700);
});
test('чужий сайт, поганий код і завеликий запис відхиляються', async () => {
  const env = await mk(); assert.equal((await call(env, '/sync', { code: C }, 'https://evil.test')).status, 403); assert.equal((await call(env, '/sync', { code: 'x' })).status, 400);
  assert.equal((await call(env, '/sync', { code: C, changes: [{ k: 'x', v: 'a'.repeat(200000), at: 1 }] })).status, 400);
  assert.equal((await call(env, '/push', { code: C, endpoint: 'https://evil.test/x', tz: 'Europe/Warsaw' })).status, 400);
});
test('місцевий час, зокрема літній', () => {
  assert.deepEqual(localSlot(new Date('2026-12-22T20:00:00Z'), 'Europe/Warsaw'), { day: '2026-12-22', time: '21:00' });
  assert.deepEqual(localSlot(new Date('2026-07-01T19:31:00Z'), 'Europe/Warsaw'), { day: '2026-07-01', time: '21:30' });
  assert.deepEqual(localSlot(new Date('2026-12-22T23:05:00Z'), 'Europe/Kyiv'), { day: '2026-12-23', time: '01:00' });
});
test('нагадує у свій час, мовчить після задачі, прибирає мертві підписки, підпис правильний', async () => {
  const env = await mk(), sent = []; let status = 201; const real = globalThis.fetch;
  globalThis.fetch = async (u, o) => { sent.push(o.headers); return new Response('', { status }); };
  try {
    await call(env, '/sync', { code: C, since: 0, changes: [{ k: 'x', v: 1, at: 1 }] }); await call(env, '/push', { code: C, endpoint: 'https://fcm.googleapis.com/x', tz: 'Europe/Warsaw' });
    const at = h => new Date(`2026-12-22T${h}:00Z`);
    assert.equal(await remind(env, at('16:00')), 1); assert.equal(await remind(env, at('16:30')), 0);
    const { key } = await call(env, "/key", {}), pub = await crypto.subtle.importKey("raw", Buffer.from(key, "base64url"), { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]);
    assert.ok(sent[0].authorization.endsWith(", k=" + key));
    const [, t] = sent[0].authorization.match(/^vapid t=([^,]+), k=/), [h, p, s] = t.split('.');
    assert.ok(await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, pub, Buffer.from(s, 'base64url'), Buffer.from(h + '.' + p))); assert.equal(JSON.parse(Buffer.from(p, 'base64url')).aud, 'https://fcm.googleapis.com');
    await call(env, '/sync', { code: C, since: 0, changes: [{ k: 'sol:1', v: { task: 't', code: '', at: 1, day: '2026-12-22' }, at: 1 }, { k: 'settings', v: { times: ['16:00', ''] }, at: 1 }] });
    assert.equal(await remind(env, at('20:00')), 0);
    assert.equal(await remind(env, new Date('2026-12-23T11:00:00Z')), 0); assert.equal(await remind(env, new Date('2026-12-23T15:00:00Z')), 1);
    status = 410; const left = () => env.DB.raw.prepare("SELECT COUNT(*) n FROM subs").get().n;
    await remind(env, new Date("2026-12-24T15:00:00Z")); await remind(env, new Date("2026-12-25T15:00:00Z")); assert.equal(left(), 1);
    await remind(env, new Date("2026-12-26T15:00:00Z")); assert.equal(left(), 0);
  } finally { globalThis.fetch = real; }
});
test("свіжа підписка, яку Google ще не знає, не губиться від пробного, а пробне йде лише на свій пристрій", async () => {
  const env = await mk(), sent = []; let status = 410; const real = globalThis.fetch;
  globalThis.fetch = async u => { sent.push(String(u)); return new Response("", { status }); };
  try {
    const a = "https://fcm.googleapis.com/a", b = "https://fcm.googleapis.com/b"; await call(env, "/sync", { code: C, since: 0, changes: [{ k: "x", v: 1, at: 1 }] });
    for (const endpoint of [a, b]) await call(env, "/push", { code: C, endpoint, tz: "Europe/Kyiv" });
    for (let i = 0; i < 5; i++) assert.equal((await call(env, "/test", { code: C, endpoint: a })).sent, 0);
    status = 201; assert.equal((await call(env, "/test", { code: C, endpoint: a })).sent, 1); assert.ok(sent.every(x => x === a));
    assert.equal((await call(env, "/test", { code: C })).sent, 2); assert.equal((await call(env, "/test", { code: D, endpoint: a })).sent, 0);
  } finally { globalThis.fetch = real; }
});

// ---------- після аудиту ----------
const one = (k, v, at = 5) => ({ code: C, since: 0, create: true, changes: [{ k, v, at }] });
const withPush = async (status, f) => { const sent = [], real = globalThis.fetch, log = console.error; console.error = () => { }; globalThis.fetch = async u => { sent.push(String(u)); return status(String(u)); }; try { await f(sent); } finally { globalThis.fetch = real; console.error = log; } };
const count = (env, t) => env.DB.raw.prepare(`SELECT COUNT(*) n FROM ${t}`).get().n;

test('невідомий код: сервер каже, що його немає, і нового профілю не робить', async () => {
  const env = await mk(); const r = await call(env, '/sync', { code: C, since: 0, create: false, changes: [{ k: 'x', v: 1, at: 1 }] }); assert.equal(r.status, 404); assert.equal(r.error, 'unknown');
  assert.equal((await call(env, '/sync', { code: C, since: 0, join: true })).status, 404); assert.equal(count(env, 'users'), 0);
});
test('порожній профіль не займає місця', async () => {
  const env = await mk(); const r = await call(env, '/sync', { code: C, since: 0, create: true, changes: [] }); assert.equal(r.status, 200); assert.deepEqual(r.items, []); assert.equal(count(env, 'users'), 0);
  assert.equal((await call(env, '/sync', one('x', 1))).status, 200); assert.equal(count(env, 'users'), 1);
});
test('сто перша людина теж поміщається, старі порожні профілі прибираються', async () => {
  const env = await mk(); for (let i = 0; i < 101; i++) { const code = 'ABCDE-FGHJK-LMNPQ-RS' + 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[i % 32] + 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[i >> 5] + 'A'; assert.equal((await call(env, '/sync', { ...one('x', 1), code })).status, 200); }
  env.DB.raw.exec("INSERT INTO users VALUES('empty', 0, '')"); await remind(env, new Date('2026-12-22T03:00:00Z')); assert.equal(count(env, 'users'), 101);
});
test('зіпсований час нагадувань в одної людини не заважає іншим', () => withPush(() => new Response('', { status: 201 }), async sent => {
  const env = await mk(); for (const [code, times] of [[C, 5], [D, ['17:00']]]) { await call(env, '/sync', { ...one('x', 1), code }); env.DB.raw.prepare("INSERT INTO items SELECT id, 'settings', ?, 9, 9 FROM users WHERE id NOT IN (SELECT user FROM items WHERE k='settings')").run(JSON.stringify({ times })); await call(env, '/push', { code, endpoint: 'https://fcm.googleapis.com/' + code, tz: 'Europe/Warsaw' }); }
  assert.equal(await remind(env, new Date('2026-12-22T16:00:00Z')), 2); // без правильного розкладу діє звичайний
  env.DB.raw.exec("UPDATE subs SET tz='Нема/Такого' WHERE endpoint LIKE '%RSTUV'"); assert.equal(await remind(env, new Date('2026-12-22T16:00:00Z')), 1); assert.equal(sent.length, 3);
}));
test('збій доставки одному не зупиняє решту', () => withPush(u => { if (u.endsWith('/a')) throw new Error('мережа'); return new Response('', { status: 201 }); }, async () => {
  const env = await mk(); await call(env, '/sync', one('x', 1)); for (const e of ['a', 'b', 'c']) await call(env, '/push', { code: C, endpoint: 'https://fcm.googleapis.com/' + e, tz: 'Europe/Warsaw' });
  assert.equal(await remind(env, new Date('2026-12-22T16:00:00Z')), 2);
}));
test('день із майбутнього нагадувань не глушить', () => withPush(() => new Response('', { status: 201 }), async () => {
  const env = await mk(); await call(env, '/sync', one('sol:1', { task: 't', code: '', at: 1, day: '2099-01-01' })); await call(env, '/push', { code: C, endpoint: 'https://fcm.googleapis.com/a', tz: 'Europe/Warsaw' });
  assert.equal(await remind(env, new Date()) >= 0, true); assert.equal(env.DB.raw.prepare('SELECT last_day d FROM users').get().d, ''); env.DB.raw.exec("UPDATE users SET last_day='2099-01-01'"); assert.equal(await remind(env, new Date('2026-12-22T16:00:00Z')), 1);
}));
test('осіння зміна годинника не надсилає одне й те саме двічі', () => withPush(() => new Response('', { status: 201 }), async () => {
  const env = await mk(); await call(env, '/sync', one('settings', { times: ['02:30'] })); await call(env, '/push', { code: C, endpoint: 'https://fcm.googleapis.com/a', tz: 'Europe/Warsaw' });
  assert.equal(await remind(env, new Date('2026-10-25T00:30:00Z')), 1); assert.equal(await remind(env, new Date('2026-10-25T01:30:00Z')), 0);
}));
test('повний профіль: нових записів не бере, а старі міняти можна', async () => {
  const env = await mk(); await call(env, '/sync', one('settings', { times: [] })); const id = env.DB.raw.prepare('SELECT id FROM users').get().id, add = env.DB.raw.prepare("INSERT INTO items VALUES(?, ?, '1', 1, 1)"); env.DB.raw.exec('BEGIN'); for (let i = 0; i < 7999; i++) add.run(id, 'k' + i); env.DB.raw.exec('COMMIT');
  assert.equal((await call(env, '/sync', one('settings', { times: ['12:00'] }, 9))).status, 200); assert.equal((await call(env, '/sync', one('ще', 1))).status, 413);
});
test('однаковий час: сервер обирає те саме, що й апка', async () => {
  for (const [a, b] of [['a', 'b'], ['b', 'a']]) { const env = await mk(); await call(env, '/sync', one('x', a)); assert.equal((await call(env, '/sync', one('x', b))).items[0].v, 'b'); }
});
test('новий код: усе переїжджає, старий більше нічого не бачить', async () => {
  const env = await mk(); await call(env, '/sync', one('x', 1)); await call(env, '/push', { code: C, endpoint: 'https://fcm.googleapis.com/a', tz: 'Europe/Warsaw' });
  assert.equal((await call(env, '/move', { code: C, to: D })).status, 200); assert.equal((await call(env, '/sync', { code: C, since: 0, create: false })).status, 404); assert.equal((await call(env, '/sync', { code: D, since: 0, create: false })).items.length, 1);
  await call(env, '/sync', one('y', 1)); assert.equal((await call(env, '/move', { code: C, to: D })).status, 409); assert.equal((await call(env, '/move', { code: C, to: 'x' })).status, 400);
});
test('видалити мої дані: на сервері не лишається нічого', async () => {
  const env = await mk(); await call(env, '/sync', one('x', 1)); await call(env, '/push', { code: C, endpoint: 'https://fcm.googleapis.com/a', tz: 'Europe/Warsaw' }); await call(env, '/sync', { ...one('x', 1), code: D });
  assert.equal((await call(env, '/forget', { code: C })).status, 200); assert.deepEqual(['users', 'items', 'subs'].map(t => count(env, t)), [1, 1, 0]);
});
test('віджет отримує лише дні', async () => {
  const env = await mk(); await call(env, '/sync', { code: C, since: 0, create: true, changes: [['1', '2026-12-20'], ['2', '2026-12-21'], ['3', '2026-12-21']].map(([n, day]) => ({ k: 'sol:' + n, v: { task: 't', code: 'секрет', at: 1, day }, at: 1 })) });
  const r = await call(env, '/days', { code: C }); assert.deepEqual(r, { status: 200, days: ['2026-12-20', '2026-12-21'] }); assert.equal((await call(env, '/days', { code: D })).status, 404);
});
test('забагато запитів і завеликий пакет відхиляються', async () => {
  const env = await mk(); let left = 2; env.RATE = { limit: async () => ({ success: left-- > 0 }) }; await call(env, '/key', {}); await call(env, '/key', {}); assert.equal((await call(env, '/key', {})).status, 429);
  const big = await worker.fetch(new Request('https://w/sync', { method: 'POST', headers: { origin: 'https://vanilin20.github.io', 'content-length': '9000000' }, body: '{}' }), await mk()); assert.equal(big.status, 413);
});
const slots = async (last, times) => { const env = await mk(); let got = []; await withPush(() => new Response('', { status: 201 }), async () => {
  await call(env, '/sync', { code: C, since: 0, changes: [{ k: 'x', v: 1, at: 1 }, ...(times ? [{ k: 'settings', v: { times }, at: 1 }] : [])] }); await call(env, '/push', { code: C, endpoint: 'https://fcm.googleapis.com/a', tz: 'Europe/Warsaw' }); env.DB.raw.prepare('UPDATE users SET last_day=?').run(last);
  for (let h = 5; h < 23; h++) for (const m of ['00', '30']) if (await remind(env, new Date(`2026-12-22T${String(h).padStart(2, '0')}:${m}:00Z`))) got.push(`${h + 1}:${m}`); }); return got; };
test('звичайно два нагадування на день: удень і рятувальне ввечері', async () => { assert.deepEqual(await slots('2026-12-21'), ['17:00', '21:00']); assert.deepEqual(await slots('2026-12-19'), ['17:00', '21:00']); });
test('що довша тиша, то рідше: раз на день, а після тижня нічого', async () => {
  assert.deepEqual(await slots('2026-12-18'), ['17:00']); assert.deepEqual(await slots('2026-12-15'), ['17:00']); assert.deepEqual(await slots('2026-12-14'), []); assert.deepEqual(await slots('2026-10-01', ['12:00', '18:00']), []);
  assert.deepEqual(await slots('2026-12-17', ['21:00', '', '10:00']), ['10:00']); assert.deepEqual(await slots('2026-12-21', ['21:00', '', '10:00']), ['10:00', '21:00']);
});
test('хто ще нічого не розв\'язав, отримує одне на день', async () => assert.deepEqual(await slots('', ['12:00', '21:00']), ['12:00']));
