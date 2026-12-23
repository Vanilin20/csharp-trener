// Доступність і перший запуск: клавіатура, великий текст, повільний чи зламаний старт, контраст у всіх темах.
import test, { after } from 'node:test'; import assert from 'node:assert/strict'; import { launch } from './browser.mjs';
const B = await launch(); after(() => B.close()); const dev = o => B.device(o);
/** Відкриває апку, в якій частина файлів не приходить. */
async function broken(t, urls, h = '') { await t.s('Network.enable'); await t.s('Network.setBypassServiceWorker', { bypass: true }); await t.s('Network.setCacheDisabled', { cacheDisabled: true }); await t.s('Network.setBlockedURLs', { urls }); await t.s('Page.navigate', { url: 'about:blank' }); await t.s('Page.navigate', { url: B.url + h }); }

test('після переходу клавіатура й озвучення починають із заголовка екрана', async () => {
  const t = await (await dev({ w: 390, h: 844 })).tab('#/'), at = () => t.ev(`document.activeElement.tagName+' '+document.activeElement.closest('main')?.id`);
  for (const [h, id] of [['#/tasks', 'tasks'], ['#/b/02-umovy', 'block'], ['#/codes', 'codes'], ['#/settings', 'set'], ['#/t/stan', 'task'], ['#/', 'home']]) { await t.go(h); assert.equal(await at(), 'H1 ' + id); }
  assert.equal(await t.ev(`getComputedStyle(document.activeElement).outlineStyle`), 'none');
});
test('подвоєний текст: усе видно, нічого не обрізано', async () => {
  const bad = []; await Promise.all([[390, 844], [1366, 768]].map(async ([w, h]) => {
    const t = await (await dev({ w, h })).tab('#/'); await t.s('Page.setFontSizes', { fontSizes: { standard: 32, fixed: 26 } }); await t.open('#/'); assert.equal(await t.ev(`getComputedStyle(document.documentElement).fontSize`), '32px');
    for (const at of ['#/', '#/tasks', '#/b/02-umovy', '#/codes', '#/settings', '#/t/stan', '#/sandbox']) { await t.go(at); await B.wait(100);
      bad.push(...(await t.ev(`(()=>{const o=[];for(const e of document.querySelectorAll('main:not([hidden]) :is(button,a,h1,select,input)')){if(!e.checkVisibility()||e.closest('#keys,.drum,#stick,#tray,.cm-editor,[aria-hidden=true]'))continue;e.scrollIntoView({block:'nearest'});const r=e.getBoundingClientRect(),n=e.id||e.innerText||e.className;if(!r.width||!r.height)continue;if(r.left<-1||r.right>${w}+1||r.bottom>innerHeight+1||r.top<-1)o.push('за краєм '+n);else if(e.scrollWidth>e.clientWidth+2&&e.tagName!=='INPUT'&&e.tagName!=='H1'&&getComputedStyle(e).display!=='inline')o.push('не вміщає напис '+n);}const c=document.querySelector('main:not([hidden]) #code');if(c&&c.getBoundingClientRect().height<120)o.push('редактор стиснуто до '+Math.round(c.getBoundingClientRect().height));return o})()`)).map(x => `${w} ${at} ${x}`)); }
  })); assert.deepEqual(bad, []);
});
test('перший екран видно ще до того, як приїхала апка', async () => {
  const d = await dev({ w: 390, h: 844 }), t = await d.tab('#/'), seen = q => t.ev(`!!document.querySelector('${q}')?.checkVisibility({visibilityProperty:true})`);
  await broken(t, ['*/app.js*']); await t.until(`document.readyState==='complete'`); assert.equal(await seen('#board'), true); assert.equal(await seen('#open'), false);
  await broken(t, ['*/app.js*'], '#/t/stan'); await t.until(`document.readyState==='complete'`); assert.equal(await seen('#board'), false);
});
test('зламаний старт пояснює причину й дає забрати свої коди', async () => {
  const t = await (await dev({ w: 390, h: 844 })).tab('#/'), text = () => t.ev(`document.querySelector('#set').innerText`);
  await t.ev(`T.store.set('sol:d1',{task:T.order[0],code:'x',at:Date.now(),day:'2026-12-01'})`);
  await broken(t, ['*/tasks.json*']); await t.until(`/Задачі не завантажилися/.test(document.querySelector('#set').innerText)`); assert.match(await text(), /інтернет/); assert.equal(await t.ev(`document.querySelector('#board').checkVisibility()`), false);
  await t.s('Network.setBlockedURLs', { urls: [] }); await t.s('Page.addScriptToEvaluateOnNewDocument', { source: `const f=fetch;self.fetch=(...a)=>/tasks\\.json/.test(a[0])?Promise.resolve(new Response('{"blocks":[{"bad":1}]}')):f(...a)` }); await t.s('Page.navigate', { url: 'about:blank' }); await t.s('Page.navigate', { url: B.url });
  await t.until(`/Апка не запустилася/.test(document.querySelector('#set').innerText)`); assert.doesNotMatch(await text(), /інтернет/); assert.match(await text(), /Зберегти копію/);
});

/** Найгірший контраст кожного напису: тло береться зі справжнього знімка без тексту. */
async function pale(t) {
  const l = await t.ev(`(()=>{const o=[],w=document.createTreeWalker(document.querySelector('main:not([hidden])'),4);let n;const c=document.createElement('canvas').getContext('2d',{willReadFrequently:true}),rgb=s=>{c.clearRect(0,0,1,1);c.fillStyle=s;c.fillRect(0,0,1,1);return[...c.getImageData(0,0,1,1).data]};while(n=w.nextNode()){const e=n.parentElement,x=n.data.trim();if(!x||!e.checkVisibility({opacityProperty:true,visibilityProperty:true})||e.closest('svg,option,.sr,#here,:disabled'))continue;const g=document.createRange();g.selectNodeContents(n);const r=g.getClientRects()[0],s=getComputedStyle(e);if(!r||r.width<4||r.top<0||r.left<0||r.bottom>innerHeight||r.right>innerWidth||e.closest('.cm-editor')&&!e.closest('.cm-line'))continue;const p=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);if(!p||!(e.contains(p)||p.contains(e)))continue;let a=1;for(let q=e;q;q=q.parentElement)a*=+getComputedStyle(q).opacity;const k=rgb(s.color);k[3]=k[3]/255*a;const f=parseFloat(s.fontSize);o.push({x:x.slice(0,26),r:[r.x,r.y,r.width,r.height],k,big:f>=24||f>=18.6&&+s.fontWeight>=700})}return o})()`);
  await t.ev(`(()=>{const s=document.createElement('style');s.id='nt';s.textContent='*,*::before,*::after{color:transparent!important;-webkit-text-fill-color:transparent!important;text-decoration-color:transparent!important;caret-color:transparent!important;transition:none!important}canvas,svg,img{visibility:hidden!important}';document.head.append(s)})()`);
  const png = (await t.s('Page.captureScreenshot')).data; await t.ev(`document.querySelector('#nt').remove()`);
  return t.ev(`(async()=>{const i=new Image;i.src='data:image/png;base64,${png}';await i.decode();const c=document.createElement('canvas');c.width=i.width;c.height=i.height;const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(i,0,0);const L=k=>{const f=v=>(v/=255)<=.04045?v/12.92:((v+.055)/1.055)**2.4;return .2126*f(k[0])+.7152*f(k[1])+.0722*f(k[2])},o=[];for(const t of ${JSON.stringify(l)}){const d=g.getImageData(...t.r.map(Math.round)).data,a=[];for(let q=0;q<d.length;q+=4*7){const b=[d[q],d[q+1],d[q+2]],k=t.k.slice(0,3).map((v,j)=>v*t.k[3]+b[j]*(1-t.k[3])),x=L(k),y=L(b);a.push((Math.max(x,y)+.05)/(Math.min(x,y)+.05))}a.sort((p,q)=>p-q);const v=a[Math.floor(a.length*.05)];if(v<(t.big?3:4.5))o.push(t.x+' '+v.toFixed(2))}return[...new Set(o)]})()`);
}
test('написи читаються в усіх восьми темах', async () => {
  const all = [], one = ['teal', 'light', 'dark', 'navy'], two = ['ochre', 'red', 'violet', 'black']; await Promise.all([[390, 844, one], [390, 844, two], [1366, 768, one], [1366, 768, two]].map(async ([w, h, half]) => {
    const t = await (await dev({ w, h })).tab('#/'); await t.ev(`(()=>{for(let i=1;i<=9;i++){const d=new Date(Date.now()-i*864e5);T.store.set('sol:d'+i,{task:T.order[i],code:'int x = 1; // так',at:+d,day:d.toLocaleDateString('sv')})}})()`);
    for (const th of half) { await t.ev(`document.documentElement.dataset.theme='${th}'`); for (const at of ['#/', '#/tasks', '#/b/02-umovy/syntax', '#/b/02-umovy', '#/codes', '#/settings', '#/t/stan']) { await t.go(at); all.push(...(await pale(t)).map(x => `${th} ${w} ${at} ${x}`)); } }
  })); assert.deepEqual(all, []);
});
