import { Store, solutions, versions, solvedDays, serie, stateOf, daily, dayOf, shiftDay } from './store.js';
import { Sync } from './sync.js';
import { $, $$, esc, head, icon, plural, when, color, syntaxHtml, cats } from './ui.js';
import { sticker } from './stickers.js';
import { createBoard } from './board.js';
import { offer } from './offer.js';
import { createTask } from './task.js';
import { applyTheme } from './themes.js';
import { createSettings } from './settings.js';
import * as runner from './runner.js';

$('.gear').innerHTML = icon('gear');
const store = new Store(localStorage);
let blocks = [], tasks = {}, order = [], last = null, fresh = null, board, work;
applyTheme(store.get('settings')?.theme);
const sync = new Sync(store, () => set.paintSync());
store.onFull = () => toast('На цьому пристрої скінчилося місце, нове не зберігається. Збережи копію у файл і звільни місце.', 'До копії', () => go('#/settings'));
addEventListener('storage', e => { if (!e.key || e.key === store.key) store.pull(); }); // інша вкладка щось записала

const sols = () => Object.fromEntries(Object.entries(solutions(store.items)).filter(([id]) => tasks[id]));
const startId = () => tasks[store.get('start')] ? store.get('start') : order[0], blockTasks = b => b.topics.flatMap(x => x.tasks);
const nextDaily = (by = sols()) => daily(order, id => !!by[id], id => !!store.get('skip:' + id), startId());
/** Після задачі з блоку веде далі по блоку, інакше за щоденним планом. */
function nextId() {
  const by = sols(), t = last && tasks[last]; if (!t) return nextDaily(by);
  const l = blockTasks(t.block); return (l.slice(l.indexOf(t) + 1).find(x => !by[x.id] && !store.get('skip:' + x.id)) || {}).id ?? nextDaily(by);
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
  const t = tasks[id], mine = versions(sols()[id] || []), s = mine.find(x => x.id === pick) || mine.at(-1), row = Object.assign(document.createElement('div'), { className: 'row2' });
  const stuck = Object.assign(document.createElement('button'), { className: 'btn alt', textContent: board.has(id) ? 'Зняти з дошки' : 'Приклеїти на дошку', onclick() { const on = board.has(id); on ? board.off(id) : board.on(id); box.close(); toast(on ? 'Наклейка в колекції.' : 'Приклеєно на дошку.'); } });
  if (location.hash !== '#/t/' + id) row.innerHTML = `<a class="btn go" href="#/t/${id}">Відкрити задачу</a>`; row.append(...[extra, stuck].filter(Boolean));
  sheet(t.title, `<p>${esc(t.block.title)}, ${esc(t.topic)}. ${when(s.at)}</p>${mine.length > 1 ? `<div class="tabs">${mine.map((x, i) => `<button data-p="${esc(x.id)}" aria-pressed="${x === s}">Версія ${i + 1}</button>`).join('')}</div>` : ''}<pre>${color(s.code)}</pre>`, row);
  for (const b of $$('[data-p]', box)) b.onclick = () => look(id, extra, b.dataset.p);
}

const set = createSettings({
  store, sync, toast, sheet, home: text => { swap('#/'); toast(text); },
  start() { const t = tasks[startId()], l = blockTasks(t.block); return { block: t.block.title, n: l.indexOf(t) + 1, of: l.length }; }, pickStart: () => {},
});

// ---------- маршрути ----------
// Номер екрана в історії: «Назад» не виходить з апки, поки є куди вертатися всередині.
let step = 0;
const go = h => { if (location.hash === h) route(); else location.hash = h; };
const swap = h => { history.replaceState({ step }, '', h); route(); };
const back = () => step > 0 ? history.back() : swap('#/');
document.addEventListener('click', e => { if (e.target.closest('[data-back]')) back(); else if (box.open && e.target.closest('#look a')) box.close(); });
function route(keep) { // keep: лише оновити те, що на екрані
  const y = scrollY;
  if (history.state?.step == null) history.replaceState({ step: step + (route.ran ? 1 : 0) }, ''); step = history.state?.step ?? step; route.ran = true;
  const [, page = '', arg = '', sub = ''] = location.hash.split('/'); box.close?.();
  if (page === 'today') { const id = nextId(); return swap(id && !solvedDays(store.items).has(dayOf()) ? '#/t/' + id : '#/'); }
  if (page === 'nowidget') { swap('#/settings'); return toast('Віджет ще не встановлено. Спершу завантаж його.'); }
  const at = page === 't' && tasks[arg] || page === 'sandbox' ? 'task' : page === 'b' && blocks.some(b => b.id === arg) ? 'block' : { tasks: 'tasks', codes: 'codes', settings: 'set', link: 'set' }[page] || 'home';
  if (at !== 'task') work.hide(); if (at !== 'home') board.hide();
  document.body.dataset.at = at; for (const m of $$('main')) m.hidden = m.id !== at;
  const name = { tasks: showTasks, block: () => showBlock(blocks.find(b => b.id === arg), sub === 'syntax'), codes: showCodes, task: () => { const t = page === 't' ? tasks[arg] : null; work.show(t); return t ? t.title : 'Пісочниця'; }, set: () => page === 'link' ? set.link(arg) : set.show(), home: () => { const f = fresh; fresh = null; board.show(f); } }[at]();
  document.title = name ? name + ', Тренажер C#' : 'Тренажер C#'; scrollTo(0, keep === true ? y : 0); for (const q of cats) q.wake();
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
  $('#codes').innerHTML = head('Мої коди') + (l.length ? `<ul class="paper codes">${l.map(([t, v]) => `<li><button data-look="${t.id}"><i>${sticker(t)[1]}</i><span><b>${esc(t.title)}</b><small>${when(v.at(-1).at)}, ${esc(t.topic)}${versions(v).length > 1 ? `, ${versions(v).length} ${plural(versions(v).length, 'версія', 'версії', 'версій')}` : ''}</small></span></button></li>`).join('')}</ul>` : '<div class="paper empty"><p>Тут будуть усі твої зараховані коди. Розв\'яжи першу задачу, і вона з\'явиться.</p><a class="btn go" href="#/">Виконати задачу дня</a></div>');
  for (const b of $$('[data-look]')) b.onclick = () => look(b.dataset.look); return 'Мої коди';
}

// ---------- запуск ----------
async function tellWorker() { // щоб нагадування знало про сьогодні навіть без сервера
  try { const c = await caches.open('trener-state'); const d = solvedDays(store.items); await c.put('/state', new Response(JSON.stringify(stateOf(d, dayOf()))));
    if (d.has(dayOf())) for (const n of await (await navigator.serviceWorker.ready).getNotifications({ tag: 'daily' })) n.close(); // задачу зроблено, нагадування вже зайве
  } catch { }
}
store.on((keys, local) => {
  if (!local && keys.includes('settings')) applyTheme(store.get('settings')?.theme);
  if (local) sync.soon(); if (keys.some(k => k.startsWith('sol:'))) tellWorker();
  if (!local && ['home', 'tasks', 'codes', 'block'].includes(document.body.dataset.at) && !box.open && !$('#board .up, .drawing')) route(true);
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
  try { // місця наклейок зі старої версії переїжджають один раз
    const old = JSON.parse(localStorage.getItem('nakleiky')); if (old) { for (const s of ['w', 'p']) { const mine = Object.fromEntries(Object.entries(old[s] || {}).filter(([id, p]) => tasks[id] && Array.isArray(p) && p.length === 3 && p.every(Number.isFinite))); if (Object.keys(mine).length && !store.get('board:' + s)) store.set('board:' + s, mine); } if (!store.stuck) localStorage.removeItem('nakleiky'); }
  } catch { }
  board = createBoard({
    task: id => tasks[id], look, sheet, toast, get: k => store.get(k), set: (k, v) => store.set(k, v), stuck: () => setTimeout(() => { if (document.body.dataset.at === 'home' && !box.open) offer({ store, sync, toast, sheet, go }); }, 900),
    solved: () => Object.entries(sols()).sort((a, b) => a[1].at(-1).at - b[1].at(-1).at).map(([id]) => id),
    today() {
      const by = sols(), today = dayOf(), d = solvedDays(store.items), run = serie(d, today), all = Object.values(by).flat().sort((a, b) => a.at - b.at);
      return { id: nextId(), done: d.has(today), n: d.size + (d.has(today) ? 0 : 1), streak: run.n, lives: run.lives, total: Object.keys(by).length, all: order.length,
        week: Array.from({ length: 7 }, (_, i) => { const day = shiftDay(today, i - 6); return { id: all.findLast(s => s.day === day)?.task, saved: run.saved.includes(day), n: +day.slice(8), label: when(day + 'T12:00') }; }) };
    },
    open: id => go(id ? '#/t/' + id : '#/sandbox'),
  });
  work = createTask({
    store, toast, look, sheet, solved: t => versions(sols()[t.id] || []), isToday: t => t.id === nextDaily() && !sols()[t.id], isStart: t => t.id === startId(),
    startCode(t) { // продовження проєкту відкривається з твоїм кодом; якщо в ньому ще не було Main, додаємо
      const old = t.from && sols()[t.from]?.at(-1)?.code; if (!old) return t.start || ''; const i = (t.start || '').indexOf('class Program'); return t.unity || i < 0 || /\bMain\s*\(/.test(old) ? old : old.trimEnd() + '\n\n' + t.start.slice(i);
    },
    before: t => t.from && !sols()[t.from] ? tasks[t.from] : null,
    skip(t) { store.set('skip:' + t.id, true); go('#/'); toast('Відкладено. Вона повернеться в кінці, а в блоці доступна завжди.'); },
    startHere(t) { last = null; store.set('start', t.id); toast('Щоденні задачі тепер ідуть звідси.'); },
    /** Зараховано: нова наклейка їде на головну; повтор лише зберігає ще одну версію. */
    pass(t, code, here) {
      const again = !!sols()[t.id]; store.addSolution(t.id, code); if (store.get('skip:' + t.id)) store.set('skip:' + t.id, null); last = t.id;
      if (!here) return toast('Зараховано: ' + t.title); if (again) { work.show(t); return toast('Зараховано. Код збережено в «Мої коди».'); }
      fresh = t.id; swap('#/');
    },
  });
  if (location.hostname === 'localhost') window.T = { sticker, blocks, store, sync, tasks, order, cats, runner, route, nextId, get ed() { return work.editor; } }; // для перевірок
  route.day = dayOf(); route(); tellWorker(); sync.now().then(() => sync.refreshPush()); runner.boot()?.catch?.(() => {});
} catch (e) { console.error(e); $('#set').hidden = false; $('#set').innerHTML = '<div class="paper empty"><h1>Задачі не завантажилися</h1><p>Перевір інтернет і онови сторінку.</p></div>'; }
