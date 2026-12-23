import test, { after } from 'node:test'; import assert from 'node:assert/strict'; import { launch } from './browser.mjs';
const B = await launch(); after(() => B.close()); const dev = o => B.device(o);
const did = (n, on = true) => `(()=>{for(let i=1;i<=${n};i++){const d=new Date(Date.now()-i*864e5);T.store.set('sol:d'+i,{task:T.order[i],code:'x',at:+d,day:d.toLocaleDateString('sv')})}})()`;
const box = q => `(()=>{const r=document.querySelector(${JSON.stringify(q)}).getBoundingClientRect();return[r.x,r.y,r.width,r.height]})()`;
const on = async (t, q, x, y) => { const [l, tp, w, h] = await t.ev(box(q)); return [l + w * x, tp + h * y]; };
const lines = async t => Math.max(0, (await t.ev(`T.store.get('ink')||''`)).split(';').length - 1), dots = t => t.ev(`(()=>{const c=document.querySelector('#ink'),d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let a=1,b=1,e=0,f=0;for(let i=3;i<d.length;i+=4)if(d[i]>40){const x=(i>>2)%c.width/c.width,y=((i>>2)/c.width|0)/c.height;a=Math.min(a,x);b=Math.min(b,y);e=Math.max(e,x);f=Math.max(f,y)}return e?[a,b,e,f]:null})()`);
test('нова дошка зовсім порожня', async () => {
  for (const o of [{ w: 1366, h: 768 }, { w: 390, h: 844 }]) { const t = await (await dev(o)).tab('#/'); assert.equal(await dots(t), null); assert.deepEqual(await t.ev(`[document.querySelectorAll('#board .st:not(.prize)').length,document.querySelector('#face').innerText.trim()]`), [0, '']); assert.equal(await t.ev(`getComputedStyle(document.querySelector('#face'),'::before').content`), 'none'); }
});
test('дошка одна на всіх пристроях: намалював на ноуті, з\'явилося на відкритому телефоні, і навпаки', async () => {
  const a = await dev({ w: 1366, h: 768 }), t = await a.tab('#/tasks'); await t.ev(did(2)); await t.ev('T.sync.begin()'); const p = await (await dev({ w: 390, h: 844, env: a.env })).tab('#/'); await p.ev(`T.sync.link(${JSON.stringify(await t.ev('T.store.code'))})`); await t.go('#/');
  const id = await t.ev('T.order[1]'); await t.click('.heap'); await t.click(`.album [data-id="${id}"]`); await t.ev(`document.querySelector('#look').close()`); await t.click('[data-tool="0"]'); await t.drag(await on(t, '#ink', .2, .2), await on(t, '#ink', .6, .7)); assert.equal(await lines(t), 1);
  await p.until(`T.store.get('ink')&&document.querySelectorAll('#stick .st').length===1`, 14000); await B.wait(200); const A = await dots(t), P = await dots(p); for (let i = 0; i < 4; i++) assert.ok(Math.abs(A[i] - P[i]) < .02, A + ' і ' + P); // той самий малюнок на тому самому місці
  const at = d => d.ev(`(()=>{const f=document.querySelector('#ink').getBoundingClientRect(),r=document.querySelector('.st[data-id="${id}"]').getBoundingClientRect();return[(r.x+r.width/2-f.x)/f.width,(r.y+r.height/2-f.y)/f.height]})()`), s1 = await at(t), s2 = await at(p); assert.ok(Math.hypot(s1[0] - s2[0], s1[1] - s2[1]) < .02, s1 + ' і ' + s2);
  await p.click('[data-tool="1"]'); await p.drag(await on(p, '#ink', .7, .1), await on(p, '#ink', .2, .4)); await t.until(`T.store.get('ink').split(';').length===3`, 14000); // на ноуті маркер ще в руці
  await B.wait(200); assert.ok((await dots(t))[1] < .13); await p.click('[data-tool="e"]'); await p.click('#wipe'); await t.until(`T.store.get('ink')===''`, 14000); await B.wait(200); assert.equal(await dots(t), null); assert.deepEqual([t.errors, p.errors], [[], []]);
});
test('«Повернути» після «стерти все» не губить того, що тим часом намалювали на іншому пристрої', async () => {
  const t = await (await dev({ w: 1366, h: 768 })).tab('#/'); await t.click('[data-tool="0"]'); await t.drag(await on(t, '#ink', .2, .2), await on(t, '#ink', .5, .5)); await t.click('[data-tool="e"]'); await t.click('#wipe'); await t.until(`T.store.get('ink')===''`, 2000);
  await t.ev(`T.store.accept({ink:{v:'1600,1200;2 900,900 50,50',at:Date.now()+1000}})`); await t.click('#toast button'); const l = (await t.get('ink')).split(';').slice(1); assert.equal(l.length, 2); assert.ok(l.includes('2 900,900 50,50') && l.some(x => x[0] === '0'));
});
test('чуже прийшло посеред мого штриха: лишаються обидва, а Ctrl+Z знімає лише мій', async () => {
  const t = await (await dev({ w: 1366, h: 768 })).tab('#/'); await t.ev(`document.querySelector('#face').addEventListener('pointermove',()=>T.store.accept({ink:{v:'1600,1200;2 900,900 50,50',at:Date.now()+1000}}),{once:true})`);
  await t.click('[data-tool="0"]'); await t.drag(await on(t, '#ink', .2, .2), await on(t, '#ink', .5, .5)); assert.equal(await lines(t), 2); await t.ev(`dispatchEvent(new KeyboardEvent('keydown',{code:'KeyZ',key:'z',ctrlKey:true}))`); assert.equal(await t.get('ink'), '1600,1200;2 900,900 50,50');
});
test('лінію під котом теж можна стерти гумкою', async () => {
  for (const o of [{ w: 1366, h: 768 }, { w: 390, h: 844 }]) { const t = await (await dev(o)).tab('#/tasks'); await t.ev(`T.store.set('ink','1600,1200;0 1100,1000 420,0')`); await t.go('#/'); await t.click('[data-tool="e"]'); await t.drag(await on(t, '#ink', .66, .833), await on(t, '#ink', .98, .833), 24, 300); assert.equal(await lines(t), 0); }
});
test('дошка має ті самі пропорції на кожному екрані', async () => {
  await Promise.all([[320, 568], [390, 664], [390, 844], [412, 915], [667, 375], [740, 360], [768, 1024], [960, 950], [1024, 768], [1280, 640], [1366, 768], [1920, 950], [2560, 1440]].map(async ([w, h]) => { const t = await (await dev({ w, h })).tab('#/'), [, , a, b] = await t.ev(box('#ink')); assert.ok(Math.abs(a / b - 4 / 3) < .02 && a > 180, `${w}×${h}: ${a}×${b}`); }));
});

for (const [name, o] of [['на ноутбуці', { w: 1366, h: 768 }], ['на телефоні', { w: 390, h: 844 }]]) test('маркер малює, гумка стирає, малюнок лишається ' + name, async () => {
  const t = await (await dev(o)).tab('#/'); await t.click('[data-tool="1"]'); await t.drag(await on(t, '#board', .15, .5), await on(t, '#board', .45, .55));
  assert.equal(await lines(t), 1); assert.match(await t.ev(`T.store.get('ink').split(';').at(-1)`), /^1 /);
  await t.click('[data-tool="e"]'); await t.drag(await on(t, '#board', .3, .4), await on(t, '#board', .3, .66)); assert.equal(await lines(t), 2); // лінія розділилася
  await t.click('#wipe'); await t.until(`T.store.get('ink')===''`, 2000); assert.equal(await dots(t), null); await t.click('#toast button'); assert.equal(await lines(t), 2);
  await t.open('#/'); assert.equal(await lines(t), 2); assert.ok(await dots(t)); assert.deepEqual(t.errors, []);
});
test('поки маркер у руці, наклейки не рухаються, а поклав і тягаєш далі', async () => {
  const t = await (await dev({ w: 1366, h: 768 })).tab('#/tasks'); await t.ev(did(1)); await t.ev(`T.store.set('st:'+T.order[1],[.3,.6,0])`); await t.go('#/'); const at = () => t.ev(`T.store.get('st:'+T.order[1]).slice(0,2)`), was = await at();
  await t.click('[data-tool="0"]'); await t.drag(await on(t, '.st:not(.prize)', .5, .5), await on(t, '#board', .1, .8)); assert.deepEqual(await at(), was);
  await t.click('[data-tool="0"]'); await t.drag(await on(t, '.st:not(.prize)', .5, .5), await on(t, '#board', .1, .8), 12, 150); await B.wait(700); assert.notDeepEqual(await at(), was);
});
test('наклейки самі не клеяться, їх обирають у колекції', async () => {
  const t = await (await dev({ w: 390, h: 844 })).tab('#/tasks'); await t.ev(did(6)); await t.go('#/'); assert.equal(await t.ev(`document.querySelectorAll('#stick .st').length`), 0);
  await t.click('.heap'); assert.equal(await t.ev(`document.querySelectorAll('.album button').length`), 6); const id = await t.ev(`document.querySelector('.album button').dataset.id`); await t.click('.album button');
  assert.equal(await t.ev(`T.store.get('st:${id}').length`), 3); assert.equal(await t.ev(`document.querySelectorAll('#stick .st').length`), 1); await t.click('.album button'); assert.equal(await t.get('st:' + id), null); assert.equal(await t.ev(`document.querySelectorAll('#stick .st').length`), 0);
});
test('наклейки зі старої версії лишаються на своїх місцях', async () => {
  const d = await dev({ w: 390, h: 844 }), t = await d.tab('#/tasks'); await t.ev(did(3)); await t.ev(`localStorage.setItem('nakleiky',JSON.stringify({w:{[T.order[1]]:[.2,.3,5]},p:{[T.order[2]]:[.4,.5,-3],'чуже':[1,2,3]}}))`); await t.open('#/');
  assert.deepEqual(await t.ev(`[1,2].map(i=>T.store.get('st:'+T.order[i]))`), [[.2, .3, 5], [.4, .5, -3]]); assert.equal(await t.ev(`document.querySelectorAll('#stick .st').length`), 2);
  await t.ev(`[1,2].forEach(i=>T.store.set('st:'+T.order[i],null))`); await t.open('#/'); assert.equal(await t.ev(`document.querySelectorAll('#stick .st').length`), 0); // переносимо один раз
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
