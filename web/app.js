import { Store, solutions, versions, solvedDays, serie, stateOf, daily, dayOf, shiftDay } from './store.js';
import { Sync } from './sync.js';
import { $, $$, esc, head, icon, plural, when, color, syntaxHtml, cats } from './ui.js';
import { sticker } from './stickers.js';
import { createBoard } from './board.js'; import { oldBoard } from './ink.js';
import { offer, cheer } from './offer.js';
import { wheel } from './wheel.js';
import { createTask } from './task.js';
import { applyTheme } from './themes.js';
import { createSettings, saveCopy } from './settings.js';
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
  const btn = (textContent, onclick) => Object.assign(document.createElement('button'), { className: 'btn alt', textContent, onclick }), on = board.has(id);
  if (location.hash !== '#/t/' + id) row.innerHTML = `<a class="btn go" href="#/t/${id}">Розв'язати ще раз</a>`;
  row.append(btn('Скопіювати', async () => { try { await navigator.clipboard.writeText(s.code); toast('Код скопійовано.'); } catch { getSelection().selectAllChildren($('pre', box)); toast('Браузер не дав скопіювати. Код виділено, скопіюй його вручну.'); } }));
  row.append(...[extra, btn(on ? 'Зняти з дошки' : 'Приклеїти на дошку', () => { on ? board.off(id) : board.on(id); box.close(); toast(on ? 'Наклейка в колекції.' : 'Приклеєно на дошку.'); })].filter(Boolean));
  sheet(t.title, `<p>${esc(t.block.title)}, ${esc(t.topic)}. ${when(s.at)}</p>${mine.length > 1 ? `<div class="tabs">${mine.map((x, i) => `<button data-p="${esc(x.id)}" aria-pressed="${x === s}">Версія ${i + 1}</button>`).join('')}</div>` : ''}<pre>${color(s.code)}</pre>`, row); $('h2', box).lang = 'en';
  for (const b of $$('[data-p]', box)) b.onclick = () => look(id, extra, b.dataset.p);
}
/** Два колеса: блок і задача в ньому. Звідси далі йдуть щоденні задачі. */
function pickStart(after) {
  const by = sols(), first = tasks[startId()], note = document.createElement('p'), pair = Object.assign(document.createElement('div'), { className: 'wheels' }), yes = Object.assign(document.createElement('button'), { className: 'btn go', textContent: 'Іти звідси' }); let list = [];
  const say = () => { const id = daily(order, x => !!by[x], x => !!store.get('skip:' + x), list[two.at].id); note.innerHTML = id ? `Наступна щоденна: <b lang="en">${esc(tasks[id].title)}</b>` : 'Усі задачі вже розв\'язано.'; };
  const fill = (i, at = 0) => { list = blockTasks(blocks[i]); two.set(list.map(t => ({ html: esc(t.title), lang: 'en', off: !!by[t.id] })), at); say(); };
  const one = wheel({ label: 'Блок', turn: i => { const l = blockTasks(blocks[i]); fill(i, Math.max(0, l.findIndex(t => !by[t.id]))); } }), two = wheel({ label: 'Задача в блоці', turn: say });
  pair.append(one.el, two.el); yes.onclick = () => { last = null; store.set('start', list[two.at].id); box.close(); toast('Щоденні задачі тепер ідуть звідси.'); after?.(); };
  sheet('Звідки йти щодня', '', pair, note, yes); note.className = 'pick'; const b = blocks.indexOf(first.block); one.set(blocks.map(x => ({ html: esc(x.title) })), b); fill(b, blockTasks(first.block).indexOf(first)); one.focus();
}

const set = createSettings({
  store, sync, toast, sheet, home: text => { swap('#/'); toast(text); },
  start() { const t = tasks[startId()], l = blockTasks(t.block); return { block: t.block.title, n: l.indexOf(t) + 1, of: l.length }; }, pickStart,
});

// ---------- маршрути ----------
// Номер екрана в історії: «Назад» не виходить з апки, поки є куди вертатися всередині.
let step = 0;
const go = h => { if (location.hash === h) route(); else location.hash = h; };
const swap = h => { history.replaceState({ step }, '', h); route(); };
const back = () => step > 0 ? history.back() : swap('#/');
document.addEventListener('click', e => { if (e.target.closest('[data-back]')) back(); else if (box.open && e.target.closest('#look a')) box.close(); });
function route(keep) { // keep: лише оновити те, що на екрані
  const y = scrollY, first = !route.ran;
  if (history.state?.step == null) history.replaceState({ step: step + (route.ran ? 1 : 0) }, ''); step = history.state?.step ?? step; route.ran = true;
  const [, page = '', arg = '', sub = ''] = location.hash.split('/'); box.close?.();
  if (page === 'today') { const id = nextId(); return swap(id && !solvedDays(store.items).has(dayOf()) ? '#/t/' + id : '#/'); }
  if (page === 'nowidget') { swap('#/settings'); return toast('Віджет ще не встановлено. Спершу завантаж його.'); }
  const at = page === 't' && tasks[arg] || page === 'sandbox' ? 'task' : page === 'b' && blocks.some(b => b.id === arg) ? 'block' : { tasks: 'tasks', codes: 'codes', settings: 'set', link: 'set' }[page] || 'home';
  if (at !== 'task') work.hide(); if (at !== 'home') board.hide();
  document.body.dataset.at = at; for (const m of $$('main')) m.hidden = m.id !== at;
  const name = { tasks: showTasks, block: () => showBlock(blocks.find(b => b.id === arg), sub === 'syntax'), codes: showCodes, task: () => { const t = page === 't' ? tasks[arg] : null; work.show(t); return t ? t.title : 'Пісочниця'; }, set: () => page === 'link' ? set.link(arg) : set.show(), home: () => { const f = fresh; fresh = null; board.show(f); } }[at]();
  document.title = name ? name + ', Тренажер C#' : 'Тренажер C#'; scrollTo(0, keep === true ? y : 0);
  if (!first && keep !== true && !document.activeElement?.closest('main:not([hidden]),dialog[open]')) { const h = $('main:not([hidden]) h1'); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); } } // інакше клавіатура й озвучення губляться на початку сторінки
  for (const q of cats) q.wake();
}

// ---------- задачі й блоки ----------
/** Розв'язана задача скрізь однаково: наклейка відкриває твій код. */
const opens = e => { const a = e.target.closest('[data-look]'); if (a) { e.preventDefault(); look(a.dataset.look); } };
for (const id of ['tasks', 'block', 'codes']) $('#' + id).addEventListener('click', opens);
const nothing = (img, text, more = '') => `<div class="paper empty"><img src="im/${img}.webp" alt="" width="170" height="170"><div><p>${text}</p>${more}</div></div>`;
function showTasks() {
  const by = sols(), today = nextDaily(by), s = tasks[today];
  $('#tasks').innerHTML = head('Усі задачі', `<span class="sum">${Object.keys(by).length} з ${order.length}</span>`) + `<button class="paper from"><span>${s ? `Далі за планом <b lang="en">${esc(s.title)}</b>, блок «${esc(s.block.title)}»` : 'Усі задачі розв\'язано'}</span><u>Змінити</u></button><ul class="paper blocks">${blocks.map(b => { const l = blockTasks(b), n = l.filter(t => by[t.id]).length; return `<li><h2><a href="#/b/${b.id}">${esc(b.title)}</a></h2><small>${n ? n + ' з ' : ''}${l.length}</small><span class="row" aria-hidden="true">${l.map(t => `<a tabindex="-1" class="bit${by[t.id] ? ' on' : t.id === today ? ' now' : ''}" href="#/t/${t.id}" title="${esc(t.title)}"${by[t.id] ? ` data-look="${t.id}"` : ''}>${by[t.id] ? sticker(t)[1] : ''}</a>`).join('')}</span></li>`; }).join('')}</ul>`;
  $('.from').onclick = () => pickStart(showTasks); return 'Усі задачі';
}
function showBlock(b, syntax) {
  const by = sols(), l = blockTasks(b), today = nextId(), at = '#/b/' + b.id, tab = (h, t, on) => `<a role="tab" href="${h}" aria-selected="${on}" tabindex="${on ? 0 : -1}">${t}</a>`, tag = t => t.id === today ? '<small class="now">сьогодні</small>' : t.tag ? `<small>${t.tag === 'олімп' ? 'олімпіадна' : 'проєкт'}</small>` : '';
  $('#block').innerHTML = head(esc(b.title), `<span class="sum">${l.filter(t => by[t.id]).length} з ${l.length}</span>`) + `<div class="tabs2" role="tablist">${tab(at + '/syntax', 'Синтаксис', syntax)}${tab(at, 'Вправи', !syntax)}</div>` + (syntax ? `<div class="paper syntax" role="tabpanel">${syntaxHtml(b.syntax)}</div>`
    : `<div class="paper leaf" role="tabpanel">${b.topics.map(x => `<section><h2>${esc(x.title)}</h2><ul>${x.tasks.map(t => `<li><a href="#/t/${t.id}" class="${by[t.id] ? 'on' : t.id === today ? 'now' : ''}"${by[t.id] ? ` data-look="${t.id}"` : ''}><i>${sticker(t)[1]}</i><span lang="en">${esc(t.title)}</span>${by[t.id] ? '<small class="sr">розв\'язано</small>' : tag(t)}</a></li>`).join('')}</ul></section>`).join('')}</div>`);
  const flip = a => { if (a.getAttribute('aria-selected') === 'true') return; const h = a.getAttribute('href'); swap(h); $(`.tabs2 a[href="${h}"]`).focus({ preventScroll: true }); }; // вкладка не додає кроку в «Назад»
  for (const a of $$('.tabs2 a')) { a.onclick = e => { e.preventDefault(); flip(a); }; a.onkeydown = e => { if (/^Arrow(Left|Right)$/.test(e.key)) { e.preventDefault(); flip(a.nextElementSibling || a.previousElementSibling); } }; }
  return b.title;
}
function showCodes() {
  const by = sols(), l = Object.entries(by).map(([id, v]) => [tasks[id], v]).sort((a, b) => b[1].at(-1).at - a[1].at(-1).at), many = l.length > 8;
  $('#codes').innerHTML = head('Мої коди', l.length ? `<span class="sum">${l.length}</span>` : '') + (l.length ? `${many ? `<label class="find"><span class="sr">Пошук у моїх кодах</span><input type="search" placeholder="Назва, тема або слово з коду" autocomplete="off" spellcheck="false" enterkeyhint="search" value="${esc(showCodes.q || '')}"></label>` : ''}<ul class="paper codes">${l.map(([t, v]) => `<li><button data-look="${t.id}"><i>${sticker(t)[1]}</i><span><b lang="en">${esc(t.title)}</b><small>${when(v.at(-1).at)}, ${esc(t.topic)}${versions(v).length > 1 ? `, ${versions(v).length} ${plural(versions(v).length, 'версія', 'версії', 'версій')}` : ''}</small></span></button></li>`).join('')}</ul><p class="none" role="status"></p>` : nothing('w-chin', 'Тут будуть усі твої зараховані коди. Розв\'яжи першу задачу, і вона з\'явиться.', '<a class="btn go" href="#/">До задачі дня</a>'));
  const f = $('.find input'); if (f) (f.oninput = () => { const q = (showCodes.q = f.value).trim().toLowerCase(); let n = 0; $$('.codes li').forEach((li, i) => { const [t, v] = l[i]; n += !(li.hidden = !(t.title + ' ' + t.topic + ' ' + t.block.title + ' ' + v.map(x => x.code).join(' ')).toLowerCase().includes(q)); }); $('.codes').hidden = !n; $('.none').textContent = n ? '' : 'Нічого такого не знайшлося.'; })();
  return 'Мої коди';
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
  if (!local) moved = Date.now(); const at = document.body.dataset.at;
  if (!local && at === 'home' && (box.open || $('#board .up, .drawing') || keys.every(k => k === 'ink' || k.startsWith('st:')))) board.fresh();
  else if (!local && ['home', 'tasks', 'codes', 'block'].includes(at) && !box.open) route(true);
});
addEventListener('hashchange', route);
const newDay = () => { if (dayOf() === route.day) return; route.day = dayOf(); last = null; if (document.body.dataset.at === 'home' && !box.open && !$('.drawing')) route(); };
document.addEventListener('visibilitychange', () => { sync.now(); if (!document.hidden) newDay(); });
// Дошка спільна, тому поки на неї дивляться, питаємо частіше: інший пристрій має побачити штрих за кілька секунд.
let moved = Date.now(); for (const n of ['pointerdown', 'keydown']) addEventListener(n, () => { moved = Date.now(); }, { capture: true, passive: true });
setInterval(() => { if (!document.hidden && document.body.dataset.at === 'home' && Date.now() - moved < 180000) sync.now(); }, 6000);
addEventListener('online', () => sync.now()); setInterval(() => { if (!document.hidden) { sync.now(); newDay(); } }, 60000);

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

let came = false;
try {
  blocks = (await (await fetch('tasks.json')).json()).blocks; came = true;
  for (const b of blocks) for (const x of b.topics) for (const t of x.tasks) { t.block = b; t.topic = x.title; tasks[t.id] = t; order.push(t.id); }
  try { // місця наклейок зі старої версії переїжджають один раз
    const old = JSON.parse(localStorage.getItem('nakleiky')); if (old) { for (const s of ['w', 'p']) { const mine = Object.fromEntries(Object.entries(old[s] || {}).filter(([id, p]) => tasks[id] && Array.isArray(p) && p.length === 3 && p.every(Number.isFinite))); if (Object.keys(mine).length && !store.get('board:' + s)) store.set('board:' + s, mine); } if (!store.stuck) localStorage.removeItem('nakleiky'); }
  } catch { }
  store.adopt(oldBoard(store.items)); // дві старі дошки стають однією
  board = createBoard({
    task: id => tasks[id], look, sheet, toast, get: k => store.get(k), set: (k, v) => store.set(k, v), keys: () => Object.keys(store.items), stuck: () => setTimeout(() => { if (document.body.dataset.at === 'home' && !box.open) cheer({ store, sheet }) || offer({ store, sync, toast, sheet, go }); }, 900),
    solved: () => Object.entries(sols()).sort((a, b) => a[1].at(-1).at - b[1].at(-1).at).map(([id]) => id),
    today() {
      const by = sols(), today = dayOf(), d = solvedDays(store.items), run = serie(d, today), all = Object.values(by).flat().sort((a, b) => a.at - b.at);
      const old = Object.entries(by).filter(([, v]) => v.at(-1).day !== today).sort((a, b) => a[1].at(-1).at - b[1].at(-1).at)[0]?.[0]; // найдавніша розв'язана: коли нових уже немає
      return { id: nextId(), old, done: d.has(today), n: d.size + (d.has(today) ? 0 : 1), streak: run.n, lives: run.lives, total: Object.keys(by).length, all: order.length,
        week: Array.from({ length: 7 }, (_, i) => { const day = shiftDay(today, i - 6); return { id: all.findLast(s => s.day === day)?.task, saved: run.saved.includes(day), n: +day.slice(8), label: when(day + 'T12:00') }; }) };
    },
    open: id => go(id ? '#/t/' + id : '#/sandbox'),
  });
  work = createTask({
    store, toast, look, sheet, solved: t => versions(sols()[t.id] || []), isToday: t => t.id === nextDaily() && !sols()[t.id],
    startCode(t) { // продовження проєкту відкривається з твоїм кодом; якщо в ньому ще не було Main, додаємо
      const old = t.from && sols()[t.from]?.at(-1)?.code; if (!old) return t.start || ''; const i = (t.start || '').indexOf('class Program'); return t.unity || i < 0 || /\bMain\s*\(/.test(old) ? old : old.trimEnd() + '\n\n' + t.start.slice(i);
    },
    before: t => t.from && !sols()[t.from] ? tasks[t.from] : null,
    skip(t) { store.set('skip:' + t.id, true); go('#/'); toast('Відкладено. Вона повернеться в кінці, а в блоці доступна завжди.'); },
    /** Зараховано: нова наклейка їде на головну; повтор лише зберігає ще одну версію. */
    pass(t, code, here) {
      const again = !!sols()[t.id]; store.addSolution(t.id, code); if (store.get('skip:' + t.id)) store.set('skip:' + t.id, null); last = t.id;
      if (!here) return toast('Зараховано: ' + t.title); if (again) { work.show(t); return toast('Зараховано. Код збережено в «Мої коди».'); }
      fresh = t.id; swap('#/');
    },
  });
  if (location.hostname === 'localhost') window.T = { sticker, blocks, store, sync, tasks, order, cats, runner, route, nextId, get ed() { return work.editor; } }; // для перевірок
  route.day = dayOf(); route(); tellWorker(); sync.now().then(() => sync.refreshPush()); runner.boot()?.catch?.(() => {});
} catch (e) {
  console.error(e); for (const m of $$('main')) m.hidden = m.id !== 'set'; document.body.dataset.at = 'set';
  $('#set').innerHTML = `<div class="paper empty"><div><h1>${came ? 'Апка не запустилася' : 'Задачі не завантажилися'}</h1><p>${came ? 'Твої коди на місці. Онови сторінку. Якщо не допоможе, збережи копію: з файлу все можна відновити.' : 'Перевір інтернет і онови сторінку. Твої коди на місці.'}</p><div class="row2"><button class="btn go" id="again">Оновити</button><button class="btn alt" id="exp">Зберегти копію</button></div></div></div>`;
  $('#again').onclick = () => location.reload(); $('#exp').onclick = () => saveCopy(store);
}
