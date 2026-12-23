// Відкриває зібрану апку (dist/) у справжньому Chrome і проходить те, що звичайні тести не бачать. Запуск: npm run test:app
import { describe, test, before, after } from 'node:test'; import assert from 'node:assert/strict'; import { launch, cloud, solutions } from './browser.mjs';
describe('апка', { concurrency: 4 }, () => {
let B; const SOL = solutions(); before(async () => { B = await launch(); }); after(() => B.close());
const it = (name, f) => test(name, { timeout: 120000 }, async () => { const all = [], dev = async o => { const d = await B.device(o); all.push(d); return d; }; try { await f(dev); } finally { for (const d of all) await d.close().catch(() => { }); } });
const HELLO = 'using System;\n\nclass Program\n{\n    static void Main()\n    {\n        ', END = '\n    }\n}\n', main = s => HELLO + s + END;
const save = t => t.ev('new Promise(r => setTimeout(r, 950))'); // чернетка записується за 0,8 с

it('дві вкладки не стирають одна одну', async dev => {
  const d = await dev(), a = await d.tab(), b = await d.tab(); await a.ev(`T.store.addSolution('hello','A')`); await b.ev(`T.store.set('settings',{theme:'dark'})`);
  const c = await d.tab(); assert.equal(await c.ev(`Object.keys(T.store.items).filter(k=>k.startsWith('sol:')).length`), 1); assert.deepEqual(await c.get('settings'), { theme: 'dark' });
});
it('відкрита задача бачить зміни з іншого пристрою, а дві різні чернетки лишаються обидві', async dev => {
  const env = cloud(), lap = await (await dev({ env })).tab('#/t/hello'), ph = await (await dev({ env, w: 390, h: 844 })).tab();
  await lap.ev('T.sync.begin()'); await ph.ev(`T.sync.link(${JSON.stringify(await lap.ev('T.store.code'))})`); await ph.go('#/t/hello');
  await lap.code('// довгий код'); await save(lap); await lap.ev('T.sync.now()'); await ph.ev('T.sync.now()'); assert.equal(await ph.text, '// довгий код');
  await lap.code('// з ноутбука'); await save(lap); await lap.ev('T.sync.now()'); await ph.code('// з телефона'); await save(ph); await ph.ev('T.sync.now()');
  assert.equal(await ph.text, '// з телефона'); await ph.until(`document.querySelector('#toast').innerText.includes('Збережено обидва')`); assert.equal((await ph.get('other:draft:hello')).code, '// з ноутбука');
});
it('дописане під час перевірки не зникає', async dev => {
  const t = await (await dev()).tab('#/t/hello'), slow = main('System.Threading.Thread.Sleep(1500); Console.WriteLine("' + await (await dev()).tab().then(x => x.ev(`T.tasks.hello.tests[0].out`)) + '");'); await t.ready(); await t.code(slow); await t.click('#check'); await B.wait(500);
  await t.code(slow + '// ще думка'); await t.until(`Object.keys(T.store.items).some(k=>k.startsWith('sol:'))`); await t.go('#/'); await t.go('#/t/hello'); assert.ok((await t.text).endsWith('// ще думка'));
});
it('«Повернути» працює і після виходу із задачі', async dev => {
  const t = await (await dev()).tab('#/t/hello'); await t.code('// мій код'); await save(t); await t.click('#reset'); assert.notEqual(await t.text, '// мій код'); await t.go('#/tasks'); await t.click('#toast button'); await t.go('#/t/hello'); assert.match(await t.text, /\/\/ мій код/);
});
it('вихід під час нескінченної програми не заморожує інші задачі', async dev => {
  const t = await (await dev()).tab('#/sandbox'); await t.ready(); await t.code(main('while (true) { }')); await t.click('#run'); await B.wait(500); await t.go('#/'); await t.go('#/t/hello'); await t.idle(); await t.ready(); await t.code(SOL.hello); await t.click('#check'); await t.until(`Object.keys(T.store.items).some(k=>k.startsWith('sol:'))`, 40000);
});
it('причина помилки не зникає під «No issues found»', async dev => {
  const t = await (await dev()).tab('#/t/hello'); await t.ready(); await t.code(main('Console.WriteLine("не те");')); await t.ev(`document.querySelector('#check').click()`); await t.idle(); const said = await t.status(); assert.match(said, /не/); await B.wait(1500); assert.equal(await t.status(), said);
  await t.code(main('Console.WriteLine("інше");')); await t.until(`/No issues/.test(document.querySelector('#stat').innerText)`);
});
it('відкладена задача не повертається одразу', async dev => {
  const t = await (await dev()).tab(); const [a, b, c] = await t.ev('T.order.slice(0,3)'); await t.ready(); await t.go('#/t/' + a); await t.code(SOL[a]); await t.click('#check'); await t.until(`document.body.dataset.at==='home'`); await t.go('#/t/' + b); await t.click('#skip'); await t.go('#/today'); await t.go('#/t/' + b); await t.go('#/'); assert.equal(await t.ev('T.nextId()'), c);
});
it('описка в коді пристрою: апка каже правду', async dev => {
  const env = cloud(), a = await (await dev({ env })).tab(), b = await (await dev({ env })).tab('#/settings'); await a.ev('T.sync.begin()'); const code = await a.ev('T.store.code'), wrong = code.slice(0, -1) + (code.endsWith('A') ? 'B' : 'A');
  const put = async c => { await b.ev(`document.querySelector('#other-code').value=${JSON.stringify(c)}`); await b.click('#link .btn'); }; await put(wrong); await b.until(`/Такого коду немає/.test(document.querySelector('#toast').innerText)`); assert.equal(await b.ev('T.store.code'), null);
  await put(code); await b.until(`/з'єднано/.test(document.querySelector('#toast').innerText)`); assert.equal(await b.ev('T.store.code'), code);
});
it('підроблений файл копії нічого не виконує й нічого не ламає', async dev => {
  const t = await (await dev()).tab('#/settings'), v = { task: 'hello', code: '<img src=x onerror="window.HACK=1">', at: 1, day: '2026-12-01' };
  await t.ev(`T.store.importText(${JSON.stringify(JSON.stringify({ trener: 1, items: { 'sol:"><img src=x onerror="window.HACK=1">': { v, at: 1 }, 'sol:a': { v, at: 1 }, 'sol:b': { v: { ...v, code: 'b' }, at: 2 }, settings: { v: { times: 5, theme: '"><b>' }, at: 1 } } }))})`);
  await t.go('#/codes'); await t.click('.codes button'); await B.wait(300); await t.go('#/settings'); assert.equal(await t.ev('window.HACK'), undefined); assert.ok(await t.ev(`document.querySelectorAll('.times select').length===3`));
});
it('зміна з іншого пристрою не кидає список на початок', async dev => {
  const t = await (await dev({ w: 390, h: 700 })).tab('#/tasks'); await t.ev('scrollTo(0,900)'); await t.ev(`T.store.accept({start:{v:'hello',at:Date.now()}})`); await B.wait(200); assert.ok(await t.ev('scrollY') > 800);
});
});
