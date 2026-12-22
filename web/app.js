import { Store, solutions, solvedDays, streak, bestStreak, daily, dayOf, shiftDay } from './store.js';
import { Sync, cleanCode, hasServer } from './sync.js';
import { createEditor } from './editor.js';
import * as runner from './runner.js';
import qrcode from 'qrcode-generator';

const $ = (s, r = document) => r.querySelector(s), main = $('#main');
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const plural = (n, a, b, c) => { const d = n % 10, h = n % 100; return d === 1 && h !== 11 ? a : d >= 2 && d <= 4 && (h < 12 || h > 14) ? b : c; };
const when = at => new Date(at).toLocaleDateString('uk', { day: 'numeric', month: 'long' });

const store = new Store(localStorage);
let blocks = [], tasks = {}, order = [], leave = () => {}, syncState = '';
const sync = new Sync(store, s => { syncState = s; paintSync(); });

const sols = () => solutions(store.items);
const startId = () => store.get('start') || order[0];
const nextDaily = (by = sols()) => daily(order, id => !!by[id], id => !!store.get('skip:' + id), startId());

/** Після задачі з блоку веде далі по блоку, інакше за щоденним планом. */
function nextAfter(t) {
  const by = sols(), l = t.block.topics.flatMap(x => x.tasks); return (l.slice(l.indexOf(t) + 1).find(x => !by[x.id]) || {}).id ?? nextDaily(by);
}

function toast(text, action, fn) {
  const t = $('#toast'); t.textContent = text; clearTimeout(toast.t);
  if (action) { const b = document.createElement('button'); b.textContent = action; b.onclick = fn; t.append(b); }
  else toast.t = setTimeout(() => { t.textContent = ''; }, 5000);
}

// ---------- текст умови ----------
function rich(text) {
  return text.split(/\n{2,}/).map(p => {
    const f = s => esc(s).replace(/`([^`]+)`/g, '<code>$1</code>');
    const lines = p.split('\n');
    return lines.every(l => l.startsWith('- ')) ? '<ul>' + lines.map(l => `<li>${f(l.slice(2))}</li>`).join('') + '</ul>' : `<p>${lines.map(f).join('<br>')}</p>`;
  }).join('');
}
const tagOf = t => t.tag === 'олімп' ? '<span class="tag olymp">олімпіадна</span>' : t.tag === 'проєкт' ? '<span class="tag proj">проєкт</span>' : '';

// ---------- навігація ----------
const pages = [['', 'Задачі'], ['codes', 'Мої коди'], ['sandbox', 'Пісочниця'], ['settings', 'Налаштування']];
function paintNav(cur) {
  $('#nav').innerHTML = pages.map(([p, t]) => `<a href="#/${p}"${p === cur ? ' aria-current="page"' : ''}>${t}</a>`).join('') + '<span class="sync"></span>';
  paintSync();
}
function paintSync() { const e = $('#nav .sync'); if (e) e.textContent = { sync: 'Синхронізую…', ok: 'Збережено на всіх пристроях', offline: 'Без інтернету, збережено тут', error: 'Сервер не відповідає, збережено тут' }[syncState] || ''; }

function route() {
  leave(); leave = () => {};
  const [, page = '', arg = ''] = location.hash.split('/');
  document.body.className = page === 't' || page === 'sandbox' ? page === 't' ? 'task' : '' : '';
  main.className = page === 't' || page === 'sandbox' ? 'wide' : '';
  paintNav(page === 't' ? '' : page);
  if (page === 't' && tasks[arg]) showTask(tasks[arg]);
  else if (page === 'codes') showCodes(); else if (page === 'sandbox') showSandbox(); else if (page === 'settings') showSettings();
  else if (page === 'link') linkFrom(arg); else showHome();
  scrollTo(0, 0);
}

// ---------- головна ----------
function showHome() {
  document.title = 'Тренажер C#';
  const by = sols(), days = solvedDays(store.items), today = dayOf(), n = streak(days, today), done = order.filter(id => by[id]).length;
  const id = nextDaily(by), t = tasks[id], doneToday = days.has(today), openBlock = t?.block.id;
  const strip = Array.from({ length: 14 }, (_, i) => shiftDay(today, i - 13));
  const wd = ['нд', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];
  main.innerHTML = `
  <section class="card" aria-label="Прогрес">
    <div class="stats">
      <div class="streak ${doneToday ? 'on' : ''}"><b>${n}</b><span>${plural(n, 'день', 'дні', 'днів')} поспіль<br><span class="soft small">найдовше: ${bestStreak(days)}</span></span></div>
      <div class="days" role="img" aria-label="Останні 14 днів: зроблено ${strip.filter(d => days.has(d)).length}">${strip.map(d => `<span class="${days.has(d) ? 'on' : ''} ${d === today ? 'today' : ''}"><i></i>${wd[new Date(d + 'T12:00').getDay()]}</span>`).join('')}</div>
    </div>
    <div><div class="row small soft" style="justify-content:space-between;margin-bottom:6px"><span>Зроблено задач</span><span class="count">${done} з ${order.length}</span></div><div class="bar"><i style="width:${done / order.length * 100}%"></i></div></div>
  </section>
  <section class="card">
    ${t ? `<h3>${doneToday ? 'Сьогодні зараховано. Є настрій, ось наступна' : 'Задача на сьогодні'}</h3>
    <div><h1>${esc(t.title)}</h1><p class="soft small" style="margin-top:4px">${esc(t.block.title)} · ${esc(t.topic)} ${tagOf(t)}</p></div>
    <div>${rich(t.text)}</div>
    <div class="row"><a class="btn main" href="#/t/${t.id}">${store.get('draft:' + t.id) ? 'Продовжити' : 'Писати код'}</a><button class="btn link" id="skip">Відкласти на потім</button></div>`
      : '<h1>Усі задачі зроблено</h1><p>Можна писати інші версії або щось своє в пісочниці.</p>'}
  </section>
  <section><h2 style="margin-bottom:10px">Блоки</h2>${blocks.map(b => {
    const all = b.topics.flatMap(x => x.tasks), d = all.filter(x => by[x.id]).length;
    return `<details class="block" ${b.id === openBlock ? 'open' : ''}><summary><h2>${esc(b.title)}</h2><span class="count">${d} з ${all.length}</span><span class="bar"><i style="width:${d / all.length * 100}%"></i></span></summary>
    <div class="in">${b.topics.map(x => `<div><h3>${esc(x.title)}</h3><ul class="tasks">${x.tasks.map(y => `<li><a href="#/t/${y.id}"><span class="mark ${by[y.id] ? 'on' : ''}" role="img" aria-label="${by[y.id] ? 'зроблено' : 'не зроблено'}">${by[y.id] ? '✓' : ''}</span><span>${esc(y.title)}</span>${tagOf(y)}</a></li>`).join('')}</ul></div>`).join('')}
    <div>${all.some(x => x.id === startId()) ? '<span class="small soft">Щоденний план почався в цьому блоці.</span>' : `<button class="btn link start" data-id="${all[0].id}">Почати щоденний план звідси</button>`}</div></div></details>`;
  }).join('')}</section>`;
  $('#skip')?.addEventListener('click', () => { store.set('skip:' + id, true); route(); toast('Відкладено. Вона повернеться в кінці плану, а в блоці доступна завжди.'); });
  main.querySelectorAll('.start').forEach(b => b.onclick = () => { store.set('start', b.dataset.id); route(); toast('Щоденний план тепер іде звідси.'); });
}

// ---------- задача ----------
const keys = ['⇥', '{', '}', '(', ')', '[', ']', ';', '"', '=', '<', '>', '+', '-', '.', ',', '!', '&', '|', '$', "'"];
const keysHtml = `<div class="keys" aria-label="Символи">${keys.map(k => `<button type="button" tabindex="-1" data-k="${esc(k)}">${esc(k)}</button>`).join('')}</div>`;
const bindKeys = ed => main.querySelectorAll('.keys button').forEach(b => { b.onpointerdown = e => e.preventDefault(); b.onclick = () => ed.type(b.dataset.k); });
const stateHtml = '<span class="state small soft" role="status"></span>';
const watchState = () => runner.onStatus(s => { const e = $('.state', main); if (e) e.textContent = { loading: 'Готую компілятор…', ready: '', broken: 'Компілятор не завантажився' }[s]; });

function showTask(t, writing = !sols()[t.id], pick = null, banner = false) {
  leave(); document.title = t.title + ' · Тренажер C#'; runner.boot()?.catch?.(() => {});
  const mine = sols()[t.id] || [], ex = t.tests[0], draftKey = 'draft:' + t.id;
  const fromSol = t.from && sols()[t.from]?.at(-1)?.code;
  const blank = fromSol || t.start || (t.from && tasks[t.from]?.sol) || '';
  const side = `<div class="row small"><a href="#/">Усі задачі</a></div>
    <div><h1>${esc(t.title)}</h1><p class="soft small" style="margin-top:4px">${esc(t.block.title)} · ${esc(t.topic)} ${tagOf(t)}</p></div>
    <div style="display:grid;gap:12px">${rich(t.text)}</div>
    ${t.need?.length ? `<p class="small">Використай: ${t.need.map(n => `<code>${esc(n)}</code>`).join(' ')}</p>` : ''}${t.ban?.length ? `<p class="small">Без: ${t.ban.map(n => `<code>${esc(n)}</code>`).join(' ')}</p>` : ''}
    ${ex.main != null ? `<div class="io"><h3>Як твій код використають</h3><pre>${esc(ex.main)}</pre></div>` : ex.in ? `<div class="io"><h3>Приклад вводу</h3><pre>${esc(ex.in)}</pre></div>` : ''}
    <div class="io"><h3>${ex.main != null || ex.in ? 'Що має вивести' : 'Очікуваний вивід'}</h3><pre>${esc(ex.out)}</pre></div>
    ${t.id !== startId() ? '<div><button class="btn link small" id="from" style="padding:0">Почати щоденний план з цієї задачі</button></div>' : ''}`;
  if (writing) {
    main.innerHTML = `<div class="work"><section class="side">${side}</section><section class="pane" aria-label="Код">
      <div class="bar2">${mine.length ? '<button class="btn link" id="back">До моїх версій</button>' : '<b class="small">Твій код</b>'}<button class="btn link small" id="reset">Почати спочатку</button>${stateHtml}</div>
      <div class="ed"></div>${keysHtml}<div class="res" aria-live="polite"></div>
      <div class="actions"><button class="btn" id="run">Запустити</button><button class="btn main" id="check" title="Ctrl+Enter">Перевірити</button></div></section></div>`;
    let timer; const saveDraft = () => { clearTimeout(timer); if (timer) { timer = 0; store.set(draftKey, ed.text === blank ? null : ed.text); } };
    const ed = createEditor($('.ed'), { doc: store.get(draftKey) ?? blank, onRun: () => check(), onChange: () => { clearTimeout(timer); timer = setTimeout(saveDraft, 800); } });
    const stop = watchState(); addEventListener('pagehide', saveDraft); document.addEventListener('visibilitychange', saveDraft);
    leave = () => { saveDraft(); stop(); removeEventListener('pagehide', saveDraft); document.removeEventListener('visibilitychange', saveDraft); ed.destroy(); leave = () => {}; };
    bindKeys(ed); let busy = false;
    const go = async (all) => {
      if (busy) return; busy = true; const code = ed.text, btn = all ? $('#check') : $('#run'), old = btn.textContent;
      btn.textContent = runner.status.state === 'ready' ? 'Працює…' : 'Готую компілятор…'; $('#run').disabled = $('#check').disabled = true;
      const r = await runner.run({ code, unity: !!t.unity, need: all ? t.need : [], ban: all ? t.ban : [], tests: all ? t.tests : [{ in: ex.in, main: ex.main }] });
      busy = false; if (!btn.isConnected) { if (all && r.status === 'ok') { store.addSolution(t.id, code); toast('Зараховано: ' + t.title); } return; }
      btn.textContent = old; $('#run').disabled = $('#check').disabled = false; ed.marks(r.problems);
      if (all && r.status === 'ok') { clearTimeout(timer); timer = 0; const id = store.addSolution(t.id, code); store.set(draftKey, null); if (store.get('skip:' + t.id)) store.set('skip:' + t.id, null); return showTask(t, false, id, true); }
      paintResult(r, all, t, ed);
    };
    const check = () => go(true); $('#check').onclick = check; $('#run').onclick = () => go(false);
    $('#back')?.addEventListener('click', () => showTask(t, false));
    $('#reset').onclick = () => { const old = ed.text; ed.text = blank; toast('Код очищено.', 'Повернути', () => { ed.text = old; $('#toast').textContent = ''; }); toast.t = setTimeout(() => { $('#toast').textContent = ''; }, 8000); };
    if (matchMedia('(min-width: 761px)').matches) ed.focus();
  } else {
    const cur = pick === 'ref' ? null : mine.find(s => s.id === pick) || mine.at(-1), next = nextAfter(t);
    main.innerHTML = `<div class="work"><section class="side">${side}</section><section class="pane" aria-label="Зроблені версії">
      <div class="bar2"><div class="tabs">${mine.map((s, i) => `<button data-p="${s.id}" aria-pressed="${s === cur}">Версія ${i + 1} · ${when(s.at)}</button>`).join('')}<button data-p="ref" aria-pressed="${!cur}">Мій приклад розв'язку</button></div></div>
      <div class="ed"></div><span></span><div class="res" aria-live="polite">${banner ? `<div class="good"><h2>Зараховано</h2><p>${streakLine()}</p></div>` : ''}</div>
      <div class="actions"><button class="btn" id="again">Написати іншу версію</button>${banner && next ? `<a class="btn main" href="#/t/${next}">Наступна: ${esc(tasks[next].title)}</a>` : ''}</div></section></div>`;
    main.querySelector('[data-p=ref]').textContent = 'Зразок';
    const ed = createEditor($('.ed'), { doc: cur ? cur.code : t.sol, readOnly: true });
    leave = () => { ed.destroy(); leave = () => {}; };
    main.querySelectorAll('.tabs button').forEach(b => b.onclick = () => showTask(t, false, b.dataset.p, banner));
    $('#again').onclick = () => showTask(t, true);
  }
  $('#from')?.addEventListener('click', () => { store.set('start', t.id); $('#from').remove(); toast('Щоденний план тепер іде з цієї задачі.'); });
}
function streakLine() { const n = streak(solvedDays(store.items), dayOf()); return `Стрік: ${n} ${plural(n, 'день', 'дні', 'днів')} поспіль. Код збережено.`; }

function markDiff(got, exp) {
  const a = got.replace(/\s+$/, '').split('\n'), b = exp.split('\n');
  return a.map((l, i) => l.trimEnd() === (b[i] ?? null) ? esc(l) : `<mark>${esc(l) || ' '}</mark>`).join('\n');
}
function paintResult(r, all, t, ed) {
  const box = $('.res', main), last = r.tests.at(-1); let h = '';
  if (r.status === 'compile') h = `<div class="badbox"><h2>Код не компілюється</h2><ul class="probs">${r.problems.map(p => `<li><button data-l="${p.line}" title="${esc(p.raw || '')}">${p.line ? `<b>рядок ${p.line}</b>` : ''}${esc(p.text)}</button></li>`).join('')}</ul></div>`;
  else if (last?.error) h = `<div class="badbox"><h2>Програма зупинилася з помилкою</h2><p>${esc(last.error)}</p>${all && r.tests.length > 1 ? inBox(last) : ''}${last.got ? `<div class="io"><h3>Встигла вивести</h3><pre class="out">${esc(last.got.slice(0, 3000))}</pre></div>` : ''}</div>`;
  else if (!all) h = `<div><h2>Вивід</h2><pre class="out">${esc(last.got) || 'Нічого не виведено.'}</pre></div>`;
  else if (r.status === 'rules') h = `<div class="badbox"><h2>Відповідь правильна, але умова просить інакше</h2>${r.problems.map(p => `<p>${esc(p.text)}</p>`).join('')}</div>`;
  else h = `<div class="badbox"><h2>${r.tests.length > 1 ? `Тест ${r.tests.length} з ${t.tests.length} не пройшов` : 'Вивід не збігається'}</h2>${r.tests.length > 1 ? inBox(last) : ''}<div class="cmp"><div class="io"><h3>Має бути</h3><pre class="out">${esc(last.expected)}</pre></div><div class="io"><h3>У тебе</h3><pre class="out">${last.got.trim() ? markDiff(last.got, last.expected) : 'нічого не виведено'}</pre></div></div></div>`;
  box.innerHTML = h; box.querySelectorAll('[data-l]').forEach(b => b.onclick = () => +b.dataset.l && ed.goto(+b.dataset.l));
  if (matchMedia('(max-width: 760px)').matches) box.scrollIntoView({ block: 'center' });
}
const inBox = x => x.main != null ? `<div class="io"><h3>Перевірка</h3><pre class="out">${esc(x.main)}</pre></div>` : x.in ? `<div class="io"><h3>Ввід</h3><pre class="out">${esc(x.in)}</pre></div>` : '';

// ---------- мої коди ----------
function showCodes(byDate = showCodes.byDate) {
  showCodes.byDate = byDate; document.title = 'Мої коди · Тренажер C#';
  const by = sols(), n = Object.values(by).reduce((a, l) => a + l.length, 0);
  const row = (t, s, i, extra) => `<li><a href="#/t/${t.id}" data-s="${s.id}"><span class="mark on">✓</span><span>${esc(t.title)}${i ? ` <span class="soft small">версія ${i}</span>` : ''}</span><span class="small soft">${extra}</span></a></li>`;
  let body = '';
  if (!n) body = '<p class="soft">Тут з\'являться всі твої зараховані коди. Перший чекає на головній.</p>';
  else if (byDate) {
    const all = Object.values(by).flat().filter(s => tasks[s.task]).sort((a, b) => b.at - a.at); let d = '';
    for (const s of all) { if (s.day !== d) { body += (d ? '</ul></div>' : '') + `<div><h3>${when(s.at)}</h3><ul class="tasks">`; d = s.day; } body += row(tasks[s.task], s, by[s.task].length > 1 ? by[s.task].findIndex(x => x.id === s.id) + 1 : 0, esc(tasks[s.task].block.title)); }
    body += '</ul></div>';
  } else for (const b of blocks) {
    const l = b.topics.flatMap(x => x.tasks).filter(t => by[t.id]);
    if (l.length) body += `<div><h3>${esc(b.title)}</h3><ul class="tasks">${l.map(t => row(t, by[t.id].at(-1), 0, by[t.id].length > 1 ? by[t.id].length + ' ' + plural(by[t.id].length, 'версія', 'версії', 'версій') : when(by[t.id][0].at))).join('')}</ul></div>`;
  }
  main.innerHTML = `<h1>Мої коди</h1>${n ? `<div class="tabs"><button aria-pressed="${!byDate}" id="bt">За темами</button><button aria-pressed="${!!byDate}" id="bd">За датами</button></div>` : ''}<section class="card">${body}</section>`;
  $('#bt')?.addEventListener('click', () => showCodes(false)); $('#bd')?.addEventListener('click', () => showCodes(true));
  main.querySelectorAll('[data-s]').forEach(a => a.onclick = () => { openPick = a.dataset.s; });
}
let openPick = null;

// ---------- пісочниця ----------
function showSandbox() {
  document.title = 'Пісочниця · Тренажер C#'; runner.boot()?.catch?.(() => {});
  const s = store.get('sandbox') || { code: 'Console.WriteLine("Привіт!");\n', input: '' };
  main.innerHTML = `<div class="work"><section class="side"><h1>Пісочниця</h1><p class="soft">Пиши що завгодно, код збережеться. Перевірок і заліку тут немає.</p>
    <label>Що ввести з клавіатури<textarea id="in" rows="5" placeholder="Кожен рядок для одного Console.ReadLine()">${esc(s.input)}</textarea></label></section>
    <section class="pane"><div class="bar2"><b class="small">Код</b>${stateHtml}</div><div class="ed"></div>${keysHtml}<div class="res" aria-live="polite"></div><div class="actions"><button class="btn main" id="run" title="Ctrl+Enter">Запустити</button></div></section></div>`;
  let timer; const save = () => { if (!timer) return; clearTimeout(timer); timer = 0; store.set('sandbox', { code: ed.text, input: $('#in').value }); };
  const later = () => { clearTimeout(timer); timer = setTimeout(save, 800); };
  const go = async () => {
    const b = $('#run'); if (b.disabled) return; b.disabled = true; b.textContent = 'Працює…';
    const r = await runner.run({ code: ed.text, tests: [{ in: $('#in')?.value ?? '' }], limitMs: 8000 });
    if (!b.isConnected) return; b.disabled = false; b.textContent = 'Запустити'; ed.marks(r.problems); paintResult(r, false, null, ed);
  };
  const ed = createEditor($('.ed'), { doc: s.code, onChange: later, onRun: go }); const stop = watchState();
  $('#in').oninput = later; $('#run').onclick = go; bindKeys(ed); addEventListener('pagehide', save);
  leave = () => { save(); stop(); removeEventListener('pagehide', save); ed.destroy(); leave = () => {}; };
}

// ---------- налаштування ----------
const settings = () => ({ times: ['12:00', '17:00', '21:00'], ...(store.get('settings') || {}) });
function showSettings() {
  document.title = 'Налаштування · Тренажер C#';
  const s = settings(), slots = Array.from({ length: 48 }, (_, i) => `${String(i >> 1).padStart(2, '0')}:${i % 2 ? '30' : '00'}`);
  const qr = () => { const q = qrcode(0, 'M'); q.addData(location.origin + location.pathname + '#/link/' + store.code); q.make(); return q.createSvgTag({ cellSize: 4, margin: 0, scalable: true }); };
  main.innerHTML = `<h1>Налаштування</h1>
  ${hasServer ? `<section class="card"><h2>Нагадування</h2><p class="soft">Приходять, доки за день не зроблено жодної задачі. Після першої замовкають до завтра.</p>
    <div class="row">${s.times.map((t, i) => `<label class="small">${i + 1}-ше<select data-t="${i}"><option value="">немає</option>${slots.map(x => `<option${x === t ? ' selected' : ''}>${x}</option>`).join('')}</select></label>`).join('')}</div>
    <div class="row" id="push"></div></section>
  <section class="card"><h2>Другий пристрій</h2><p>Відкрий апку на телефоні через цей QR або введи там код. Прогрес, коди й чернетки стануть спільними.</p>
    <div class="row" style="align-items:start;gap:20px"><div class="qr">${store.code ? qr() : ''}</div><div style="display:grid;gap:10px;flex:1;min-width:220px"><div class="code">${esc(store.code)}</div><p class="small soft">Не показуй код іншим: з ним видно всі твої коди.</p><div><button class="btn" id="copy">Скопіювати код</button></div></div></div>
    <form id="link" class="row"><label style="flex:1;min-width:220px">Код з іншого пристрою<input type="text" name="c" autocomplete="off" autocapitalize="characters" placeholder="XXXXX-XXXXX-XXXXX-XXXXX"></label><button class="btn" style="align-self:end">Приєднати</button></form></section>` : ''}
  <section class="card"><h2>Копія у файл</h2><p class="soft">У файлі весь прогрес і всі коди. Його можна тримати на Google Диску.</p>
    <div class="row"><button class="btn" id="exp">Зберегти копію у файл</button><label class="btn">Відновити з файлу<input type="file" id="imp" accept=".json,application/json" hidden></label></div></section>`;
  main.querySelectorAll('[data-t]').forEach(e => e.onchange = () => { const v = settings(); v.times = v.times.map((t, i) => i === +e.dataset.t ? e.value : t); store.set('settings', v); toast('Час збережено.'); });
  $('#exp').onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([store.exportText()], { type: 'application/json' })); a.download = `csharp-kopiia-${dayOf()}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1e4); };
  $('#imp').onchange = async e => { try { const n = store.importText(await e.target.files[0].text()); toast(n ? `Відновлено записів: ${n}.` : 'У файлі немає нічого нового.'); sync.soon(0); } catch { toast('Це не схоже на копію тренажера.'); } e.target.value = ''; };
  if (!hasServer) return;
  $('#copy').onclick = async () => { await navigator.clipboard.writeText(store.code); toast('Код скопійовано.'); };
  $('#link').onsubmit = async e => { e.preventDefault(); const c = cleanCode(e.target.c.value); if (!c) return toast('У коді має бути 20 літер і цифр. Перевір, чи все введено.'); await sync.link(c); toast('Пристрої з\'єднано.'); showSettings(); };
  paintPush();
}
async function paintPush() {
  const on = await sync.pushOn(), box = $('#push'); if (!box) return;
  box.innerHTML = on ? '<button class="btn" id="ptest">Надіслати пробне</button><button class="btn link" id="poff">Вимкнути на цьому пристрої</button>' : '<button class="btn main" id="pon">Увімкнути на цьому пристрої</button>';
  const act = (id, f, ok) => { const b = $(id); if (b) b.onclick = async () => { b.disabled = true; try { await f(); if (ok) toast(ok); } catch (e) { toast(e.message); } paintPush(); }; };
  act('#pon', () => sync.enablePush(), 'Сповіщення ввімкнено.'); act('#poff', () => sync.disablePush(), 'Сповіщення вимкнено.'); act('#ptest', () => sync.test(), 'Надіслано. Якщо за хвилину не видно, перевір, чи дозволені сповіщення в налаштуваннях телефона.');
}
function linkFrom(arg) {
  const c = cleanCode(arg); history.replaceState(null, '', '#/');
  if (!c || !hasServer) { showHome(); return toast('Посилання для з\'єднання неправильне.'); }
  if (c === store.code) { showHome(); return toast('Цей пристрій уже під\'єднано.'); }
  main.className = ''; paintNav('');
  main.innerHTML = '<section class="card"><h1>З\'єднати цей пристрій?</h1><p>Прогрес і коди з обох пристроїв складуться разом. Нічого не зникне.</p><div class="row"><button class="btn main" id="yes">З\'єднати</button><a class="btn link" href="#/" id="no">Не зараз</a></div></section>';
  $('#no').onclick = () => setTimeout(route); $('#yes').onclick = async e => { e.target.disabled = true; await sync.link(c); route(); toast(syncState === 'ok' ? 'Пристрої з\'єднано.' : 'Код збережено. З\'єднаю, щойно сервер відповість.'); };
}

// ---------- запуск ----------
async function tellWorker() { // щоб нагадування знало про сьогодні навіть без сервера
  try { const c = await caches.open('trener-state'); await c.put('/last-day', new Response([...solvedDays(store.items)].sort().at(-1) || '')); } catch { }
}
store.on((keys, local) => {
  if (local) sync.soon(); if (keys.some(k => k.startsWith('sol:'))) tellWorker();
  const page = location.hash.split('/')[1] || '';
  if (!local && ['', 'codes'].includes(page) && !$('#yes')) route();
});
addEventListener('hashchange', () => { const p = openPick; openPick = null; route(); const id = location.hash.split('/')[2]; if (p && tasks[id]) showTask(tasks[id], false, p); });
document.addEventListener('visibilitychange', () => { if (document.hidden) sync.now(); else { sync.now(); if (!location.hash.split('/')[1] && dayOf() !== route.day) { route.day = dayOf(); route(); } } });
addEventListener('online', () => sync.now()); setInterval(() => { if (!document.hidden) sync.now(); }, 60000);

if ('serviceWorker' in navigator && location.hostname !== 'localhost') {
  const had = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('sw.js').then(reg => {
    const watch = w => w?.addEventListener('statechange', () => { if (w.state === 'installed' && had) toast('Є нова версія апки.', 'Оновити', () => { leave(); w.postMessage('go'); }); });
    if (reg.waiting && had) toast('Є нова версія апки.', 'Оновити', () => { leave(); reg.waiting.postMessage('go'); });
    reg.addEventListener('updatefound', () => watch(reg.installing));
  }).catch(() => {});
  let once; navigator.serviceWorker.addEventListener('controllerchange', () => { if (had && !once) { once = true; location.reload(); } });
}
navigator.storage?.persist?.().catch(() => {});

try {
  blocks = (await (await fetch('tasks.json')).json()).blocks;
  for (const b of blocks) for (const x of b.topics) for (const t of x.tasks) { t.block = b; t.topic = x.title; tasks[t.id] = t; order.push(t.id); }
  route.day = dayOf(); route(); tellWorker(); sync.now().then(() => sync.refreshPush()); runner.boot()?.catch?.(() => {});
} catch (e) { console.error(e); main.innerHTML = '<section class="card"><h1>Задачі не завантажилися</h1><p>Перевір інтернет і онови сторінку.</p></section>'; }
