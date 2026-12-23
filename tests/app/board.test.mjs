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
  await t.click('#wipe'); await t.until(`T.store.get('ink:${s}')===''`, 2000); await t.click('#toast button'); assert.equal(await lines(t, s), 7);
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
for (const [name, o] of [['мишею', { w: 1366, h: 768 }], ['пальцем', { w: 390, h: 844 }]]) test('барабан крутиться ' + name + ' і міняє щоденну задачу', async () => {
  const t = await (await dev(o)).tab('#/tasks'); await t.click('.from'); await B.wait(350); const [x, y, w, h] = await t.ev(box('.drum')), sel = i => t.ev(`document.querySelectorAll('.drum')[${i}].querySelector('[aria-selected=true]').innerText.trim()`), first = await sel(0);
  await t.drag([x + w / 2, y + h * .75], [x + w / 2, y + h * .35], 14, 160); await B.wait(900); const blk = await sel(0); assert.notEqual(blk, first); assert.equal(await sel(1), await t.ev(`Object.values(T.tasks).find(q=>q.block.title===${JSON.stringify(blk)}).title`)); // друге колесо стало на початок блоку
  await t.ev(`document.querySelectorAll('.drum')[1].focus()`); await t.key('ArrowDown', { vk: 40 }); await t.key('ArrowDown', { vk: 40 }); await B.wait(200); const want = await sel(1); await t.click('#look .go'); assert.equal(await t.ev(`T.tasks[T.store.get('start')].title`), want); assert.match(await t.ev(`document.querySelector('.from').innerText`), new RegExp(want.replace(/[^\w ]/g, '.'))); assert.deepEqual(t.errors, []);
});
test('розв\'язана задача в блоці й у списку відкриває свій код, нова відкриває редактор', async () => {
  const t = await (await dev({ w: 1366, h: 768 })).tab('#/tasks'); await t.ev(did(2)); await t.go('#/codes'); await t.go('#/b/' + await t.ev(`T.tasks[T.order[1]].block.id`)); await t.click('.leaf a.on'); assert.equal(await t.ev(`document.querySelector('#look').open`), true); assert.match(await t.ev(`document.querySelector('#look').innerText`), /Розв'язати ще раз/);
  await t.ev(`document.querySelector('#look').close()`); await t.go('#/tasks'); await t.click('.bit.on'); assert.equal(await t.ev(`document.querySelector('#look').open`), true); await t.ev(`document.querySelector('#look').close()`); await t.click('.bit:not(.on)'); await t.until(`document.body.dataset.at==='task'`);
});
test('пошук у моїх кодах знаходить за назвою й за кодом', async () => {
  const t = await (await dev({ w: 390, h: 844 })).tab('#/tasks'); await t.ev(did(10)); await t.ev(`T.store.set('sol:z',{task:T.order[20],code:'// жирафа',at:Date.now(),day:new Date().toLocaleDateString('sv')})`); await t.go('#/codes'); const n = () => t.ev(`[...document.querySelectorAll('.codes li')].filter(e=>e.checkVisibility()).length`);
  assert.equal(await n(), 11); await t.click('.find input'); await t.type('ЖИРАФ'); assert.equal(await n(), 1); await t.type('ъъ'); assert.equal(await n(), 0); assert.match(await t.ev(`document.querySelector('.none').innerText`), /не знайшлося/);
});
test('на сторінці немає двох елементів з однаковим id, а «Запустити» відкриває консоль', async () => {
  const t = await (await dev({ w: 1366, h: 768 })).tab('#/'); assert.deepEqual(await t.ev(`(()=>{const a=[...document.querySelectorAll('[id]')].map(e=>e.id);return a.filter((x,i)=>a.indexOf(x)!==i)})()`), []);
  await t.go('#/sandbox'); await t.ready(); await t.code('System.Console.WriteLine("ку");'); await t.click('#run'); await t.until(`/ку/.test(document.querySelector('#out').innerText)`);
});
test('клавіатура телефона відкрита: ряд символів і малі кнопки, закрита: великі кнопки', async () => {
  const t = await (await dev({ w: 390, h: 844 })).tab('#/t/stan'), see = q => t.ev(`document.querySelector('${q}').checkVisibility()`), size = h => t.s('Emulation.setDeviceMetricsOverride', { width: 390, height: h, deviceScaleFactor: 1, mobile: true });
  assert.deepEqual([await see('#keys'), await see('#check')], [false, true]); await t.click('.cm-content'); await size(520); await B.wait(200); assert.deepEqual([await see('#keys'), await see('#check')], [true, true]);
  for (const q of ['#check', '#run', '#keys button']) assert.equal(await t.ev(`(()=>{const e=document.querySelector('${q}'),r=e.getBoundingClientRect();return e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))&&r.bottom<=innerHeight})()`), true, q);
  await size(844); await B.wait(200); assert.equal(await see('#keys'), false);
});
test('нічого не вилазить за екран і кнопки не накладаються', async () => {
  const all = []; await Promise.all([[320, 568], [360, 640], [667, 375], [740, 360], [720, 450], [900, 600], [2560, 1440]].map(async ([w, h]) => { const t = await (await dev({ w, h })).tab('#/t/stan'); for (const at of ['#/t/stan', '#/sandbox', '#/', '#/tasks', '#/b/02-umovy', '#/codes', '#/settings']) { await t.go(at);
    const bad = await t.ev(`(()=>{const v=[...document.querySelectorAll('main:not([hidden]) :is(button,a,h1,input,select)')].filter(e=>e.checkVisibility()&&!e.closest('#keys,.drum,#stick,.cm-editor,.st,[aria-hidden=true]')).map(e=>[e,e.getBoundingClientRect()]).filter(([,r])=>r.width&&r.height);const out=[...document.querySelectorAll('#sheet,#tray,#board,.paper,#code,#stat,#cond,#act')].filter(e=>e.checkVisibility()&&e.getBoundingClientRect().right>${w}+1).map(e=>'обрізано '+(e.id||e.className)).concat(v.filter(([,r])=>r.left<-1||r.right>${w}+1).map(([e])=>'за краєм '+(e.id||e.innerText||e.className)));for(const [a,p] of v)for(const [b,q] of v)if(a!==b&&!a.contains(b)&&!b.contains(a)&&a.tagName!=='A'&&p.left+2<q.right&&q.left+2<p.right&&p.top+2<q.bottom&&q.top+2<p.bottom&&!a.closest('#board')&&!b.closest('#board'))out.push((a.id||a.innerText)+' × '+(b.id||b.innerText));return [...new Set(out)].slice(0,6)})()`); const wide = await t.ev('document.documentElement.scrollWidth'); if (wide > w) bad.push('сторінка ширша за екран: ' + wide); all.push(...bad.map(x => `${w}×${h} ${at} ${x}`)); } })); assert.deepEqual(all, []);
});
