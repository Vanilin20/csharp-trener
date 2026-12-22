import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
globalThis.document ??= { querySelector: () => null, documentElement: { style: {} } }; globalThis.matchMedia ??= () => ({ matches: false, addEventListener() { } });
const { drawn, sticker } = await import('../web/stickers.js');
const ids = fs.readdirSync('tasks').filter(f => f.endsWith('.txt')).flatMap(f => [...fs.readFileSync('tasks/' + f, 'utf8').matchAll(/^### (\S+)/gm)].map(m => m[1]));
test('у кожної задачі своя намальована наклейка', () => assert.deepEqual(ids.filter(id => !drawn(id)), []));
test('двох однакових наклейок немає', () => assert.equal(new Set(ids.map(id => sticker({ id })[1])).size, ids.length));
