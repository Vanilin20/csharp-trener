// Перевіряє живий сервер синхронізації: node tools/live-check.mjs. Використовує окремий тестовий код і лишає під ним один запис.
import assert from 'node:assert/strict'; import fs from 'node:fs';
const API = fs.readFileSync(new URL('../web/config.js', import.meta.url), 'utf8').match(/API = '(.*)'/)[1], code = 'TESTT-TESTT-TESTT-TESTT', at = Date.now();
const call = async (p, b, origin = 'https://vanilin20.github.io') => { const r = await fetch(API + p, { method: 'POST', headers: { origin, 'content-type': 'application/json' }, body: JSON.stringify(b) }); return { status: r.status, cors: r.headers.get('access-control-allow-origin'), ...(await r.json()) }; };
const k = await call('/key', {}); assert.equal(Buffer.from(k.key, 'base64url').length, 65); assert.equal((await call('/key', {})).key, k.key);
const a = await call('/sync', { code, since: 0, changes: [{ k: 'live', v: { at }, at }] }); assert.equal(a.status, 200); assert.equal(a.cors, 'https://vanilin20.github.io');
const b = await call('/sync', { code, since: a.seq - 1, changes: [] }); assert.deepEqual(b.items, [{ k: 'live', v: { at }, at }]);
const c = await call('/sync', { code, since: 0, changes: [{ k: 'live', v: 'old', at: 1 }] }); assert.deepEqual(c.items[0].v, { at });
assert.equal((await call('/sync', { code }, 'https://example.com')).status, 403); assert.equal((await call('/test', { code })).sent, 0);
console.log('Сервер у порядку');
