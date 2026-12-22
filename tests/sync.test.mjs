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
const call = async (env, path, body, origin = 'https://vanilin20.github.io') => { const r = await worker.fetch(new Request('https://w' + path, { method: 'POST', headers: { origin }, body: JSON.stringify(body) }), env); return { status: r.status, ...(await r.json()) }; };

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
    await call(env, '/sync', { code: C, since: 0 }); await call(env, '/push', { code: C, endpoint: 'https://fcm.googleapis.com/x', tz: 'Europe/Warsaw' });
    const at = h => new Date(`2026-12-22T${h}:00Z`);
    assert.equal(await remind(env, at('11:00')), 1); assert.equal(await remind(env, at('11:30')), 0);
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
    const a = "https://fcm.googleapis.com/a", b = "https://fcm.googleapis.com/b"; await call(env, "/sync", { code: C, since: 0 });
    for (const endpoint of [a, b]) await call(env, "/push", { code: C, endpoint, tz: "Europe/Kyiv" });
    for (let i = 0; i < 5; i++) assert.equal((await call(env, "/test", { code: C, endpoint: a })).sent, 0);
    status = 201; assert.equal((await call(env, "/test", { code: C, endpoint: a })).sent, 1); assert.ok(sent.every(x => x === a));
    assert.equal((await call(env, "/test", { code: C })).sent, 2); assert.equal((await call(env, "/test", { code: D, endpoint: a })).sent, 0);
  } finally { globalThis.fetch = real; }
});
