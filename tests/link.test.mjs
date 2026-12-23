// Розмова апки із сервером: справжній сервер на локальній базі, два пристрої, збої мережі.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import { DatabaseSync } from 'node:sqlite';
import worker from '../sync/worker.js'; import { Store, solutions } from '../web/store.js'; import { Sync, newCode, cleanCode } from '../web/sync.js';
function d1() {
  const db = new DatabaseSync(':memory:'); db.exec(fs.readFileSync(new URL('../sync/schema.sql', import.meta.url), 'utf8'));
  const st = (sql, a = []) => ({ bind: (...x) => st(sql, x), first: async () => db.prepare(sql).get(...a) ?? null, all: async () => ({ results: db.prepare(sql).all(...a) }), run: async () => db.prepare(sql).run(...a) });
  return { raw: db, prepare: s => st(s), batch: async l => { db.exec('BEGIN'); try { for (const x of l) await x.run(); db.exec('COMMIT'); } catch (e) { db.exec('ROLLBACK'); throw e; } } };
}
const mem = () => { const m = {}; return { getItem: k => m[k] ?? null, setItem: (k, v) => { m[k] = v; } }; };
const env = { DB: d1() }; let gate = null, down = false, calls = [];
globalThis.fetch = async (u, o) => { calls.push([new URL(u).pathname, JSON.parse(o.body)]); if (gate) await gate; if (down) throw new TypeError('Failed to fetch'); return worker.fetch(new Request(u, { ...o, headers: { ...o.headers, origin: 'https://vanilin20.github.io' } }), env); };
const dev = () => { const store = new Store(mem()), states = [], sync = new Sync(store, s => states.push(s)); return { store, sync, states, get state() { return states.at(-1); } }; };
const users = () => env.DB.raw.prepare('SELECT COUNT(*) n FROM users').get().n;

test('поки людина не попросила, на сервер нічого не йде', async () => { const a = dev(); calls = []; a.store.set('x', 1); await a.sync.now(); assert.equal(calls.length, 0); assert.equal(a.store.code, null); });
test('два пристрої: усе спільне', async () => {
  const a = dev(), b = dev(); a.store.addSolution('t', 'A'); await a.sync.begin(); assert.equal(a.state, 'ok'); b.store.addSolution('z', 'B');
  await b.sync.link(a.store.code); assert.equal(b.state, 'ok'); await a.sync.now(); assert.deepEqual(Object.keys(solutions(a.store.items)).sort(), ['t', 'z']); assert.deepEqual(a.store.items, b.store.items);
});
test('описка в коді: апка каже, що такого коду немає, і нічого не міняє', async () => {
  const a = dev(); await a.sync.begin(); const n = users(), b = dev(); b.store.set('x', 1); await assert.rejects(b.sync.link(newCode()), /Такого коду немає/); assert.equal(b.store.code, null); assert.equal(users(), n);
});
test('без мережі не з\'єднує мовчки, а каже', async () => { const a = dev(), b = dev(); await a.sync.begin(); down = true; await assert.rejects(b.sync.link(a.store.code), /інтернет/i); down = false; assert.equal(b.store.code, null); });
test('з\'єднання посеред синхронізації чекає саме свій запит', async () => {
  const a = dev(), b = dev(); a.store.addSolution('t', 'A'); await a.sync.begin(); await b.sync.begin(); b.store.set('x', 1);
  let open; gate = new Promise(r => { open = r; }); const p = b.sync.now(); await new Promise(r => setTimeout(r, 5)); gate = null; const l = b.sync.link(a.store.code); open(); await p; await l; assert.equal(solutions(b.store.items).t.length, 1);
});
test('чернетка на двох пристроях: жодна не зникає', async () => {
  const a = dev(), b = dev(); a.store.set('draft:t', 'початок'); await a.sync.begin(); await b.sync.link(a.store.code);
  a.store.set('draft:t', 'довгий код з ноутбука'); await a.sync.now(); b.store.set('draft:t', 'початок і ще слово'); await b.sync.now(); await a.sync.now();
  for (const x of [a, b]) assert.deepEqual([x.store.get('draft:t'), x.store.get('other:draft:t')?.code], ['початок і ще слово', 'довгий код з ноутбука']);
});
test('один завеликий запис не зупиняє решту', async () => {
  const a = dev(), b = dev(); await a.sync.begin(); a.store.set('sandbox', { code: 'a'.repeat(120000) }); a.store.addSolution('t', 'A'); await a.sync.now(); assert.equal(a.state, 'big'); await b.sync.link(a.store.code); assert.equal(solutions(b.store.items).t.length, 1);
  a.store.set('sandbox', { code: 'a' }); await a.sync.now(); assert.equal(a.state, 'ok');
});
test('новий код: цей пристрій працює далі, інший дізнається, що код змінено', async () => {
  const a = dev(), b = dev(); a.store.addSolution('t', 'A'); await a.sync.begin(); const old = a.store.code; await b.sync.link(old); await a.sync.renew(); assert.notEqual(a.store.code, old); a.store.set('x', 1); await a.sync.now(); assert.equal(a.state, 'ok');
  b.store.set('y', 1); await b.sync.now(); assert.equal(b.state, 'unknown'); await b.sync.link(a.store.code); assert.equal(b.state, 'ok'); await a.sync.now(); assert.equal(a.store.get('y'), 1);
});
test('стерти із сервера: на пристрої все лишається', async () => { const a = dev(); a.store.addSolution('t', 'A'); await a.sync.begin(); const n = users(); await a.sync.forget(); assert.equal(users(), n - 1); assert.equal(a.store.code, null); assert.equal(solutions(a.store.items).t.length, 1); });
test('код читається з пробілами й малими літерами, зайве не проходить', () => { const c = newCode(); assert.equal(cleanCode(' ' + c.toLowerCase().replace(/-/g, ' ')), c); assert.equal(cleanCode('ABC'), null); });
