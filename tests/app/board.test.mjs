import test, { after } from 'node:test'; import assert from 'node:assert/strict'; import { launch } from './browser.mjs';
const B = await launch(); after(() => B.close()); const dev = o => B.device(o);
const did = (n, on = true) => `(()=>{for(let i=1;i<=${n};i++){const d=new Date(Date.now()-i*864e5);T.store.set('sol:d'+i,{task:T.order[i],code:'x',at:+d,day:d.toLocaleDateString('sv')})}})()`;
const box = q => `(()=>{const r=document.querySelector(${JSON.stringify(q)}).getBoundingClientRect();return[r.x,r.y,r.width,r.height]})()`;
const on = async (t, q, x, y) => { const [l, tp, w, h] = await t.ev(box(q)); return [l + w * x, tp + h * y]; };
const lines = async (t, s) => (await t.ev(`T.store.get('ink:${s}')||''`)).split(';').length - 1;

for (const [name, o, s] of [['на ноутбуці', { w: 1366, h: 768 }, 'w'], ['на телефоні', { w: 390, h: 844 }, 'p']]) test('маркер малює, гумка стирає, малюнок лишається ' + name, async () => {
  const t = await (await dev(o)).tab('#/'); await t.click('[data-tool="1"]'); await t.drag(await on(t, '#board', .15, .5), await on(t, '#board', .45, .55));
  assert.equal(await lines(t, s), 6); assert.match(await t.ev(`T.store.get('ink:${s}').split(';').at(-1)`), /^1 /); // п'ять ліній напису C# і нова
  await t.click('[data-tool="e"]'); await t.drag(await on(t, '#board', .3, .4), await on(t, '#board', .3, .66)); assert.equal(await lines(t, s), 7); // лінія розділилася
  await t.click('#wipe'); assert.equal(await lines(t, s), 0); await t.click('#toast button'); assert.equal(await lines(t, s), 7);
  await t.open('#/'); assert.equal(await lines(t, s), 7); assert.equal(await t.ev(`(()=>{const c=document.querySelector('#ink'),d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;return d.some(Boolean)})()`), true); assert.deepEqual(t.errors, []);
});
test('поки маркер у руці, наклейки не рухаються, а поклав і тягаєш далі', async () => {
  const t = await (await dev({ w: 1366, h: 768 })).tab('#/tasks'); await t.ev(did(1)); await t.ev(`T.store.set('board:w',{[T.order[1]]:[.3,.6,0]})`); await t.go('#/'); const at = () => t.ev(`T.store.get('board:w')[T.order[1]].slice(0,2)`), was = await at();
  await t.click('[data-tool="0"]'); await t.drag(await on(t, '.st:not(.prize)', .5, .5), await on(t, '#board', .1, .8)); assert.deepEqual(await at(), was);
  await t.click('[data-tool="0"]'); await t.drag(await on(t, '.st:not(.prize)', .5, .5), await on(t, '#board', .1, .8), 12, 150); await B.wait(700); assert.notDeepEqual(await at(), was);
});
test('наклейки самі не клеяться, їх обирають у колекції', async () => {
  const t = await (await dev({ w: 390, h: 844 })).tab('#/tasks'); await t.ev(did(6)); await t.go('#/'); assert.equal(await t.ev(`document.querySelectorAll('#stick .st').length`), 0); assert.match(await t.ev(`document.querySelector('#here').innerText`), /на поличці/);
  await t.click('.heap'); assert.equal(await t.ev(`document.querySelectorAll('.album button').length`), 6); const id = await t.ev(`document.querySelector('.album button').dataset.id`); await t.click('.album button');
  assert.deepEqual(await t.ev(`Object.keys(T.store.get('board:p'))`), [id]); assert.equal(await t.ev(`document.querySelectorAll('#stick .st').length`), 1); await t.click('.album button'); assert.deepEqual(await t.get('board:p'), {}); assert.equal(await t.ev(`document.querySelectorAll('#stick .st').length`), 0);
});
test('наклейки зі старої версії лишаються на своїх місцях', async () => {
  const d = await dev({ w: 390, h: 844 }), t = await d.tab('#/tasks'); await t.ev(did(3)); await t.ev(`localStorage.setItem('nakleiky',JSON.stringify({w:{[T.order[1]]:[.2,.3,5]},p:{[T.order[2]]:[.4,.5,-3],'чуже':[1,2,3]}}))`); await t.open('#/');
  assert.deepEqual(await t.ev(`[T.store.get('board:w'),T.store.get('board:p')].map(b=>Object.values(b))`), [[[.2, .3, 5]], [[.4, .5, -3]]]); assert.equal(await t.ev(`document.querySelectorAll('#stick .st').length`), 1);
  await t.ev(`T.store.set('board:p',{})`); await t.open('#/'); assert.deepEqual(await t.get('board:p'), {}); // переносимо один раз
});
