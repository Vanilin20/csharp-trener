import { Store, solutions, solvedDays, streak, daily, dayOf, shiftDay } from './store.js';
import { Sync, cleanCode, hasServer } from './sync.js';
import { $, $$, esc, head, icon, plural, when, color, syntaxHtml, cats } from './ui.js';
import { sticker } from './stickers.js';
import { createLid } from './lid.js';
import { createTask } from './task.js';
import { applyTheme, themePicker } from './themes.js';
import { remind, days } from './remind.js';
import * as runner from './runner.js';
import qrcode from 'qrcode-generator';

$('.gear').innerHTML = icon('gear');
const store = new Store(localStorage);
let blocks = [], tasks = {}, order = [], syncState = '', last = null, fresh = null, lid, work;
applyTheme(store.get('settings')?.theme);
const sync = new Sync(store, s => { syncState = s; paintSync(); });

const sols = () => Object.fromEntries(Object.entries(solutions(store.items)).filter(([id]) => tasks[id]));
const startId = () => store.get('start') || order[0], blockTasks = b => b.topics.flatMap(x => x.tasks);
const nextDaily = (by = sols()) => daily(order, id => !!by[id], id => !!store.get('skip:' + id), startId());
/** Після задачі з блоку веде далі по блоку, інакше за щоденним планом. */
function nextId() {
  const by = sols(), t = last && tasks[last]; if (!t) return nextDaily(by);
  const l = blockTasks(t.block); return (l.slice(l.indexOf(t) + 1).find(x => !by[x.id]) || {}).id ?? nextDaily(by);
}

function toast(text, action, fn) {
  const t = $('#toast'); t.textContent = text; clearTimeout(toast.t);
  if (action) { const b = document.createElement('button'); b.textContent = action; b.onclick = () => { t.textContent = ''; fn(); }; t.append(b); }
  if (action !== 'Оновити') toast.t = setTimeout(() => { t.textContent = ''; }, action ? 8000 : 5000);
}

// ---------- вікно поверх екрана ----------
const box = $('#look'); box.onclick = e => { if (e.target === box) box.close(); };
function sheet(title, html, ...more) {
  box.innerHTML = `<button class="ic" aria-label="Закрити">${icon('x')}</button><h2>${esc(title)}</h2>${html}`; $('.ic', box).onclick = () => box.close(); box.append(...more); if (!box.open) box.showModal(); box.scrollTop = 0;
}
/** Мій код до задачі, усі версії. */
function look(id, extra, pick) {
  const t = tasks[id], mine = sols()[id] || [], s = mine.find(x => x.id === pick) || mine.at(-1), row = Object.assign(document.createElement('div'), { className: 'row2' });
  if (location.hash !== '#/t/' + id) row.innerHTML = `<a class="btn go" href="#/t/${id}">Відкрити задачу</a>`; if (extra) row.append(extra);
  sheet(t.title, `<p>${esc(t.block.title)}, ${esc(t.topic)}. ${when(s.at)}</p>${mine.length > 1 ? `<div class="tabs">${mine.map((x, i) => `<button data-p="${x.id}" aria-pressed="${x === s}">Версія ${i + 1}</button>`).join('')}</div>` : ''}<pre>${color(s.code)}</pre>`, row);
  for (const b of $$('[data-p]', box)) b.onclick = () => look(id, extra, b.dataset.p);
}

// ---------- маршрути ----------
// Номер екрана в історії: «Назад» не виходить з апки, поки є куди вертатися всередині.
let step = 0;
const go = h => { if (location.hash === h) route(); else location.hash = h; };
const swap = h => { history.replaceState({ step }, '', h); route(); };
const back = () => step > 0 ? history.back() : swap('#/');
document.addEventListener('click', e => { if (e.target.closest('[data-back]')) back(); else if (box.open && e.target.closest('#look a')) box.close(); });
function route() {
  if (history.state?.step == null) history.replaceState({ step: step + (route.ran ? 1 : 0) }, ''); step = history.state?.step ?? step; route.ran = true;
  const [, page = '', arg = '', sub = ''] = location.hash.split('/'); box.close?.();
  if (page === 'today') { const id = nextId(); return swap(id && !solvedDays(store.items).has(dayOf()) ? '#/t/' + id : '#/'); }
  if (page === 'nowidget') { swap('#/settings'); return toast('Віджет ще не встановлено. Спершу завантаж його.'); }
  const at = page === 't' && tasks[arg] || page === 'sandbox' ? 'task' : page === 'b' && blocks.some(b => b.id === arg) ? 'block' : { tasks: 'tasks', codes: 'codes', settings: 'set', link: 'set' }[page] || 'home';
  if (at !== 'task') work.hide(); if (at !== 'home') lid.hide();
  document.body.dataset.at = at; for (const m of $$('main')) m.hidden = m.id !== at;
  const name = { tasks: showTasks, block: () => showBlock(blocks.find(b => b.id === arg), sub === 'syntax'), codes: showCodes, task: () => { const t = page === 't' ? tasks[arg] : null; work.show(t); return t ? t.title : 'Пісочниця'; }, set: () => page === 'link' ? linkFrom(arg) : showSettings(), home: () => { const f = fresh; fresh = null; lid.show(f); } }[at]();
  document.title = name ? name + ', Тренажер C#' : 'Тренажер C#'; scrollTo(0, 0); for (const q of cats) q.wake();
}

// ---------- задачі й блоки ----------
const bit = (t, by) => `<i class="bit${by[t.id] ? ' on' : ''}">${by[t.id] ? sticker(t)[1] : ''}</i>`;
function showTasks() {
  const by = sols(); $('#tasks').innerHTML = head('Усі задачі', `<span class="sum">${Object.keys(by).length} з ${order.length}</span>`) + `<ul class="paper blocks">${blocks.map(b => { const l = blockTasks(b), n = l.filter(t => by[t.id]).length; return `<li><a href="#/b/${b.id}"><b>${esc(b.title)}</b><small>${n ? n + ' з ' : ''}${l.length}</small><span class="row">${l.map(t => bit(t, by)).join('')}</span></a></li>`; }).join('')}</ul>`;
  return 'Усі задачі';
}
function showBlock(b, syntax) {
  const by = sols(), l = blockTasks(b), today = nextId(), at = '#/b/' + b.id, tab = (h, t, on) => `<a role="tab" href="${h}" aria-selected="${on}">${t}</a>`;
  $('#block').innerHTML = head(esc(b.title), `<span class="sum">${l.filter(t => by[t.id]).length} з ${l.length}</span>`) + `<div class="tabs2" role="tablist">${tab(at + '/syntax', 'Синтаксис', syntax)}${tab(at, 'Вправи', !syntax)}</div>` + (syntax ? `<div class="paper syntax" role="tabpanel">${syntaxHtml(b.syntax)}</div>`
    : `<div class="paper topics" role="tabpanel">${b.topics.map(x => `<section><h2>${esc(x.title)}</h2><ul>${x.tasks.map(t => `<li><a href="#/t/${t.id}">${bit(t, by)}<span>${esc(t.title)}</span>${t.id === today ? '<small class="now">сьогодні</small>' : t.tag ? `<small>${t.tag === 'олімп' ? 'олімпіадна' : 'проєкт'}</small>` : ''}</a></li>`).join('')}</ul></section>`).join('')}</div>${l.some(t => t.id === startId()) ? '' : '<button class="btn alt" id="start">Іти щодня з цього блоку</button>'}`);
  for (const a of $$('.tabs2 a')) a.onclick = e => { e.preventDefault(); if (a.getAttribute('aria-selected') === 'true') return; swap(a.getAttribute('href')); }; // вкладка не додає кроку в «Назад»
  $('#start')?.addEventListener('click', () => { last = null; store.set('start', l[0].id); showBlock(b, syntax); toast('Щоденні задачі тепер ідуть звідси.'); });
  return b.title;
}
function showCodes() {
  const by = sols(), l = Object.entries(by).map(([id, v]) => [tasks[id], v]).sort((a, b) => b[1].at(-1).at - a[1].at(-1).at);
  $('#codes').innerHTML = head('Мої коди') + (l.length ? `<ul class="paper codes">${l.map(([t, v]) => `<li><button data-look="${t.id}"><i>${sticker(t)[1]}</i><span><b>${esc(t.title)}</b><small>${when(v.at(-1).at)}, ${esc(t.topic)}${v.length > 1 ? `, ${v.length} ${plural(v.length, 'версія', 'версії', 'версій')}` : ''}</small></span></button></li>`).join('')}</ul>` : '<div class="paper empty"><p>Тут будуть усі твої зараховані коди. Розв\'яжи першу задачу, і вона з\'явиться.</p><a class="btn go" href="#/">Виконати задачу дня</a></div>');
  for (const b of $$('[data-look]')) b.onclick = () => look(b.dataset.look); return 'Мої коди';
}

// ---------- налаштування ----------
const settings = () => ({ times: ['12:00', '17:00', '21:00'], ...(store.get('settings') || {}) });
function paintSync() { const e = $('#sync'); if (e) e.textContent = { sync: 'Синхронізую…', ok: 'Усе збережено на всіх пристроях.', offline: 'Немає інтернету, збережено тут.', error: 'Сервер не відповідає, збережено тут.' }[syncState] || ''; }
const widgetLink = () => `intent://link/${store.code}#Intent;scheme=sharpyk;S.browser_fallback_url=${encodeURIComponent(location.origin + location.pathname + '#/nowidget')};end`;
function widget() { // так само виглядає справжній: widget/res/layout/wide.xml
  const d = solvedDays(store.items), today = dayOf(), n = streak(d, today), done = d.has(today), i = (new Date().getDay() + 6) % 7, r = remind(new Date(), [...d].sort().at(-1) || '', n);
  return `<img alt="" src="im/n-${r.mood}.webp"><div><b>${n ? days(n) + ' поспіль' : 'Почни серію'}</b><p${done ? '' : ' class="hot"'}>${esc(r.title)}</p><ol>${[...'ПВСЧПСН'].map((c, j) => `<li class="${d.has(shiftDay(today, j - i)) ? 'on' : j === i ? 'now' : ''}">${c}</li>`).join('')}</ol></div>`;
}
/** Зразки нагадувань на різний час і різний настрій, з тією самою картинкою й текстом, що прийдуть на телефон. */
function paintNote(i) {
  const now = new Date(), at = (h, d = 0) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + d, h), ago = n => shiftDay(dayOf(), -n);
  const l = [[at(12), ago(1), 12], [at(17), ago(1), 12], [at(21), ago(1), 12], [at(17), ago(3), 4], [at(12), ago(9), 4], [at(12), ago(1), 29]], [h, last, n] = l[i % l.length], x = remind(h, last, n), e = $('#note'); if (!e) return;
  e.innerHTML = `<span class="nt"><small>Тренажер C#, ${h.getHours()}:00</small><b>${esc(x.title)}</b><span>${esc(x.body)}</span></span><img class="ni" alt="" src="im/n-${x.mood}-i.webp"><img class="nb" alt="" src="im/n-${x.mood}.webp"><span class="na">Виконати задачу</span>`; e.onclick = () => paintNote(i + 1);
}
const HOT = Object.entries({
  'F5': 'запустити програму', 'Shift+F5': 'зупинити', 'Tab': 'взяти підказку; cw, for, foreach, if, while, prop, ctor, try і switch розгортаються', 'Ctrl+K Ctrl+D': 'вирівняти код', 'Ctrl+.': 'дописати using, якого бракує',
  'F2': 'перейменувати всюди', 'F12': 'перейти туди, де це створено', 'Ctrl+Shift+Space': 'параметри методу', 'Ctrl+K Ctrl+C': 'закоментувати', 'Ctrl+K Ctrl+U': 'розкоментувати', 'Ctrl+D': 'подвоїти рядок', 'Alt+↑ Alt+↓': 'посунути рядок', 'Ctrl+F': 'знайти й замінити',
});
function showSettings() {
  const s = settings(), slots = Array.from({ length: 48 }, (_, i) => `${String(i >> 1).padStart(2, '0')}:${i % 2 ? '30' : '00'}`);
  const qr = () => { const q = qrcode(0, 'M'); q.addData(location.origin + location.pathname + '#/link/' + store.code); q.make(); return q.createSvgTag({ cellSize: 4, margin: 0, scalable: true }); };
  $('#set').innerHTML = head('Налаштування') + `<div class="paper" id="set-body">
  <section class="wide"><h2>Тема</h2>${themePicker(s.theme)}</section>
  ${hasServer ? `<section class="rem"><h2>Нагадування</h2><p>Приходять, доки за день немає жодної задачі.</p>
    <div class="times">${s.times.map((t, i) => `<select data-t="${i}" aria-label="Нагадування ${i + 1}"><option value="">немає</option>${slots.map(x => `<option${x === t ? ' selected' : ''}>${x}</option>`).join('')}</select>`).join('')}</div>
    <button class="note" id="note" aria-label="Показати інше нагадування"></button><p class="under">Настрій залежить від години й серії. Торкнись, щоб побачити інші.</p><div class="row2" id="push"></div></section>
  <section class="wid"><h2>Віджет на телефон</h2><div class="wd" aria-hidden="true">${widget()}</div>${/Android/.test(navigator.userAgent) ? `<p>Шарпик із серією на головному екрані. Спершу встанови, потім з'єднай.</p><div class="row2"><a class="btn alt" href="sharpyk.apk" download>Завантажити віджет</a><a class="btn alt" href="${widgetLink()}">З'єднати віджет</a></div><p class="under">Телефон спитає дозволу встановити апку з Chrome, бо її немає в Google Play.</p>` : '<p>Шарпик із серією на головному екрані. Працює на Android: відкрий ці налаштування на телефоні, і тут з\'являться кнопки.</p>'}</section>
  <section><h2>Телефон і ноутбук разом</h2><p>Відкрий камерою цей QR на іншому пристрої або введи там код. Усі коди стануть спільними.</p>
    <div class="pair"><div class="qr">${store.code ? qr() : ''}</div><div><p class="sync">${esc(store.code)}</p><button class="btn alt" id="copy">Скопіювати код</button><p>Не показуй код іншим: з ним видно всі твої коди.</p></div></div>
    <form id="link"><label for="other">Код з іншого пристрою</label><input id="other" type="text" name="c" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="XXXXX-XXXXX-XXXXX-XXXXX"><button class="btn alt">Приєднати</button></form><p id="sync" role="status"></p></section>` : ''}
  <section class="wide"><details class="hot"><summary><h2>Клавіші редактора</h2></summary><p>Такі самі, як у Visual Studio. На телефоні код вирівнює кнопка Format над клавіатурою.</p><dl>${HOT.map(([k, t]) => `<div><dt>${k.split(' ').map(x => `<kbd>${x}</kbd>`).join(' ')}</dt><dd>${t}</dd></div>`).join('')}</dl></details></section>
  <section><h2>Копія у файл</h2><p>У файлі всі твої коди й дні.</p><div class="row2"><button class="btn alt" id="exp">Зберегти копію</button><label class="btn alt" tabindex="0">Відновити з файлу<input type="file" id="imp" accept=".json,application/json" hidden></label></div></section></div>`;
  for (const b of $$('.themes button')) b.onclick = () => { store.set('settings', { ...settings(), theme: b.dataset.theme }); applyTheme(b.dataset.theme); for (const x of $$('.themes button')) x.setAttribute('aria-pressed', x === b); };
  $$('[data-t]').forEach(e => e.onchange = () => { const v = settings(); v.times = v.times.map((t, i) => i === +e.dataset.t ? e.value : t); store.set('settings', v); toast('Час збережено.'); });
  $('#exp').onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([store.exportText()], { type: 'application/json' })); a.download = `csharp-kopiia-${dayOf()}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1e4); };
  $('#imp').onchange = async e => { try { const n = store.importText(await e.target.files[0].text()); toast(n ? `Відновлено записів: ${n}.` : 'У файлі немає нічого нового.'); sync.soon(0); } catch { toast('Це не схоже на копію тренажера.'); } e.target.value = ''; };
  if (!hasServer) return 'Налаштування';
  $('#copy').onclick = async () => { await navigator.clipboard.writeText(store.code); toast('Код скопійовано.'); };
  $('#link').onsubmit = async e => { e.preventDefault(); const c = cleanCode(e.target.c.value); if (!c) return toast('У коді має бути 20 літер і цифр. Перевір, чи все введено.'); await sync.link(c); toast('Пристрої з\'єднано.'); showSettings(); };
  $('label.btn').onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); $('#imp').click(); } };
  paintPush(); paintSync(); paintNote(0); return 'Налаштування';
}
async function paintPush() {
  const on = await sync.pushOn(), box = $('#push'); if (!box) return;
  box.innerHTML = on ? '<button class="btn alt" id="ptest">Надіслати пробне</button><button class="btn quiet" id="poff">Вимкнути тут</button>' : '<button class="btn go" id="pon">Увімкнути тут</button>';
  const act = (id, f, ok) => { const b = $(id); if (b) b.onclick = async () => { b.disabled = true; try { await f(); if (ok) toast(ok); } catch (e) { toast(e.message); } paintPush(); }; };
  act('#pon', () => sync.enablePush(), 'Сповіщення ввімкнено.'); act('#poff', () => sync.disablePush(), 'Сповіщення вимкнено.'); act('#ptest', () => sync.test(), 'Надіслано. Якщо за хвилину не видно, перевір, чи дозволені сповіщення в налаштуваннях телефона.');
}
function linkFrom(arg) {
  const c = cleanCode(arg), home = text => setTimeout(() => { swap('#/'); toast(text); });
  if (!c || !hasServer) return home('Посилання для з\'єднання неправильне.'); if (c === store.code) return home('Цей пристрій уже під\'єднано.');
  $('#set').innerHTML = head('З\'єднати цей пристрій?') + '<div class="paper empty"><p>Задачі й коди з обох пристроїв складуться разом. Нічого не зникне.</p><div class="row2"><button class="btn go" id="yes">З\'єднати</button><a class="btn alt" href="#/">Не зараз</a></div></div>';
  $('#yes').onclick = async e => { e.target.disabled = true; await sync.link(c); home(syncState === 'ok' ? 'Пристрої з\'єднано.' : 'Код збережено. З\'єднаю, щойно сервер відповість.'); }; return 'З\'єднання';
}

// ---------- запуск ----------
async function tellWorker() { // щоб нагадування знало про сьогодні навіть без сервера
  try { const c = await caches.open('trener-state'); const d = solvedDays(store.items); await c.put('/last-day', new Response([...d].sort().at(-1) || '')); await c.put('/streak', new Response(String(streak(d, dayOf()))));
    if (d.has(dayOf())) for (const n of await (await navigator.serviceWorker.ready).getNotifications({ tag: 'daily' })) n.close(); // задачу зроблено, нагадування вже зайве
  } catch { }
}
store.on((keys, local) => {
  if (!local && keys.includes('settings')) applyTheme(settings().theme);
  if (local) sync.soon(); if (keys.some(k => k.startsWith('sol:'))) tellWorker();
  if (!local && ['home', 'tasks', 'codes', 'block'].includes(document.body.dataset.at) && !box.open && !$('#lid .st.up')) route();
});
addEventListener('hashchange', route);
document.addEventListener('visibilitychange', () => { if (document.hidden) sync.now(); else { sync.now(); if (dayOf() !== route.day) { route.day = dayOf(); last = null; if (document.body.dataset.at === 'home') route(); } } });
addEventListener('online', () => sync.now()); setInterval(() => { if (!document.hidden) sync.now(); }, 60000);

if ('serviceWorker' in navigator) {
  const had = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('sw.js').then(reg => {
    const watch = w => w?.addEventListener('statechange', () => { if (w.state === 'installed' && had) toast('Є нова версія апки.', 'Оновити', () => { work.save(); w.postMessage('go'); }); });
    if (reg.waiting && had) toast('Є нова версія апки.', 'Оновити', () => { work.save(); reg.waiting.postMessage('go'); });
    reg.addEventListener('updatefound', () => watch(reg.installing));
  }).catch(() => {});
  navigator.serviceWorker.addEventListener('message', e => { if (e.data === 'today') go('#/today'); });
  let once; navigator.serviceWorker.addEventListener('controllerchange', () => { if (had && !once) { once = true; location.reload(); } });
}
navigator.storage?.persist?.().catch(() => {});

try {
  blocks = (await (await fetch('tasks.json')).json()).blocks;
  for (const b of blocks) for (const x of b.topics) for (const t of x.tasks) { t.block = b; t.topic = x.title; tasks[t.id] = t; order.push(t.id); }
  lid = createLid({
    task: id => tasks[id], look,
    solved: () => Object.entries(sols()).sort((a, b) => a[1].at(-1).at - b[1].at(-1).at).map(([id]) => id),
    today() {
      const by = sols(), today = dayOf(), d = solvedDays(store.items), all = Object.values(by).flat().sort((a, b) => a.at - b.at);
      return { id: nextId(), done: d.has(today), streak: streak(d, today), week: Array.from({ length: 7 }, (_, i) => { const day = shiftDay(today, i - 6); return { id: all.findLast(s => s.day === day)?.task, n: +day.slice(8), label: when(day + 'T12:00') }; }) };
    },
    open: id => go(id ? '#/t/' + id : '#/sandbox'),
  });
  work = createTask({
    store, toast, look, sheet, solved: t => sols()[t.id] || [], isToday: t => t.id === nextDaily() && !sols()[t.id], isStart: t => t.id === startId(),
    startCode(t) { // продовження проєкту відкривається з твоїм кодом; якщо в ньому ще не було Main, додаємо
      const old = t.from && sols()[t.from]?.at(-1)?.code; if (!old) return t.start || ''; const i = (t.start || '').indexOf('class Program'); return t.unity || i < 0 || /\bMain\s*\(/.test(old) ? old : old.trimEnd() + '\n\n' + t.start.slice(i);
    },
    before: t => t.from && !sols()[t.from] ? tasks[t.from] : null,
    skip(t) { store.set('skip:' + t.id, true); go('#/'); toast('Відкладено. Вона повернеться в кінці, а в блоці доступна завжди.'); },
    startHere(t) { last = null; store.set('start', t.id); toast('Щоденні задачі тепер ідуть звідси.'); },
    /** Зараховано: нова наклейка їде на головну; повтор лише зберігає ще одну версію. */
    pass(t, code, here) {
      const again = !!sols()[t.id]; store.addSolution(t.id, code); if (store.get('skip:' + t.id)) store.set('skip:' + t.id, null); last = t.id;
      if (!here) return toast('Зараховано: ' + t.title); if (again) { work.show(t); return toast('Зараховано. Версію збережено в «Мої версії».'); }
      fresh = t.id; swap('#/');
    },
  });
  if (location.hostname === 'localhost') window.T = { sticker, blocks, store, tasks, order, cats, runner, route, get ed() { return work.editor; } }; // для перевірок
  route.day = dayOf(); route(); tellWorker(); sync.now().then(() => sync.refreshPush()); runner.boot()?.catch?.(() => {});
} catch (e) { console.error(e); $('#set').hidden = false; $('#set').innerHTML = '<div class="paper empty"><h1>Задачі не завантажилися</h1><p>Перевір інтернет і онови сторінку.</p></div>'; }
