// Усі види іконки з одного малюнка web/icon.svg: node tools/icon.mjs. Після цього зібрати апку й віджет.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { pathToFileURL } from 'node:url'; import { launch } from '../tests/app/browser.mjs';
const svg = fs.readFileSync('web/icon.svg', 'utf8'), cat = /<g id="cat"[\s\S]*<\/g>(?=<\/g><\/svg>)/.exec(svg)[0], teal = '#0f766e', wrap = (body, box = '0 0 1024 1024') => `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="${box}">${body}</svg>`;
const at = k => `<g transform="translate(512 512) scale(${k}) translate(-512 -528)">${cat}</g>`, field = `<rect width="1024" height="1024" fill="${teal}"/>`;
/** Сама форма: голова біла, лінзи прорізані, у них C і #. Для значка сповіщення й одноколірних іконок Android. */
const head = /d="(M196[^"]+)"/.exec(cat)[1], turn = /transform="(rotate[^"]+)"/.exec(cat)[1], [C, H] = [/d="(M366[^"]+)"/, /d="(M706[^"]+)"/].map(r => r.exec(cat)[1]);
const form = `<g transform="${turn}" fill="none" stroke-linecap="round" stroke-linejoin="round"><mask id="m" maskUnits="userSpaceOnUse" x="-600" y="-600" width="2300" height="2900"><rect x="-600" y="-600" width="2300" height="2900" fill="#fff"/><circle cx="296" cy="590" r="150" fill="#000"/><circle cx="730" cy="588" r="150" fill="#000"/><path d="M462 764c32-12 68-12 100 0 8 28-18 62-50 72-32-10-58-44-50-72z" fill="#000"/><path d="M512 830v50M416 908c34-6 72-4 96-28 26 24 66 20 100 28" stroke="#000" stroke-width="38"/></mask><g mask="url(#m)"><path d="${head}" fill="#fff" stroke="#fff" stroke-width="30"/><path d="M66 562l80 16M960 552l-80 20" stroke="#fff" stroke-width="58"/><circle cx="296" cy="590" r="202" fill="#fff"/><circle cx="730" cy="588" r="202" fill="#fff"/></g><path d="${C}" stroke="#fff" stroke-width="60"/><path d="${H}" stroke="#fff" stroke-width="42"/></g>`;
const layer = b => wrap(`<g transform="translate(512 512) scale(${72 / 108 * .88}) translate(-512 -528)">${b}</g>`); // у Android видно середні 72 із 108
const out = { 'web/icon-192.png': [192, svg], 'web/icon-512.png': [512, svg], 'web/icon-mask-192.png': [192, wrap(field + at(.86))], 'web/icon-mask-512.png': [512, wrap(field + at(.86))], 'web/icon-180.png': [180, wrap(field + at(.94))], 'web/badge.png': [96, wrap(form, '-6 60 1036 1036')],
  'widget/res/drawable-nodpi/icon_cat.webp': [432, layer(cat)], 'widget/res/drawable-nodpi/icon_form.webp': [432, layer(form)] };
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'icon-')); fs.writeFileSync(dir + '/i.html', `<!doctype html><body data-at="1"><script>window.T={}</script>`);
const B = await launch(pathToFileURL(dir + '/')), t = await (await B.device()).tab('i.html');
for (const [f, [z, s]] of Object.entries(out)) {
  const url = await t.ev(`(async()=>{const i=new Image();i.src='data:image/svg+xml,'+encodeURIComponent(${JSON.stringify(s.replace('<svg xmlns="http://www.w3.org/2000/svg" viewBox', '<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox'))});await i.decode();const c=document.createElement('canvas');c.width=c.height=${z};c.getContext('2d').drawImage(i,0,0,${z},${z});return c.toDataURL('image/${f.endsWith('webp') ? "webp',1" : "png'"})})()`);
  fs.writeFileSync(f, Buffer.from(url.split(',')[1], 'base64')); console.log(f, z, fs.statSync(f).size);
}
await B.close(); fs.rmSync(dir, { recursive: true, force: true });
