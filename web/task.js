// Екран задачі й пісочниці: умова, підказка, редактор, рядок стану з Шарпиком у кутку, вивід.
import { $, esc, icon, rich, color, skeleton, syntaxHtml, wide, cat, plural } from './ui.js';
import { createEditor } from './editor.js';
import { createTerm } from './term.js';
import * as runner from './runner.js';
import { wrap } from './wrap.js';
import { unlike } from './diff.js';
import { sameCode } from './store.js';

const KEYS = ['Tab', 'Format', ';', '{', '}', '(', ')', '"', '=', '<', '>', '+', '-', '.', ',', '[', ']', '!', '&', '|', '$', "'"];
const FRIENDS = [['black', 'Чорний кіт'], ['calico', 'Триколірна кішка'], ['siam', 'Сіамський кіт'], ['grey', 'Смугастий кіт']];
const SAND = `using System;

class Program
{
    static void Main(string[] args)
    {
        Console.Write("Як тебе звати? ");
        string name = Console.ReadLine();
        Console.WriteLine($"Привіт, {name}!");
    }
}
`;
/** Клавіші як у Visual Studio. */
const HOT = [['F5', 'Запустити програму'], ['Shift+F5', 'Зупинити'], ['Ctrl+Enter', 'Перевірити розв\'язок'], ['Tab', 'Взяти підказку або зробити відступ'], ['Esc, потім Tab', 'Вийти з редактора'], ['Ctrl+K, Ctrl+D', 'Вирівняти код'], ['Ctrl+.', 'Швидке виправлення'], ['F2', 'Перейменувати'], ['F12', 'До оголошення'], ['Ctrl+Shift+Space', 'Параметри методу'], ['Ctrl+K, Ctrl+C', 'Закоментувати'], ['Ctrl+K, Ctrl+U', 'Розкоментувати'], ['Ctrl+D', 'Подвоїти рядок'], ['Alt+↑, Alt+↓', 'Пересунути рядок'], ['Ctrl+F', 'Знайти в коді']];
const keys = k => k.replace(/[^,+ ]+/g, w => /^(потім)$/.test(w) ? w : `<kbd>${w}</kbd>`);
const io = (title, text, mark) => `<div><b>${title}</b><pre>${mark ? text : esc(text)}</pre></div>`;
const input = x => x.main != null ? io('Перевірка', x.main) : x.in ? io('Ввід', x.in) : '';

/** app: { store, solved(t) → версії, isToday(t), startCode(t), toast, back, look, sheet, skip, pass(t, code) } */
export function createTask(app) {
  const box = $('#task'), store = app.store; let now = null, ed, busy = '', warns = 0, errs = [], verdict = '', known = null; // busy: 'run' чи 'check'; verdict: результат у рядку стану, який тримається, доки не змінять код; known: текст, що вже лежить у пам'яті
  box.innerHTML = `<header><button class="ic" data-back aria-label="Назад">${icon('back')}</button><h1 lang="en"></h1><button class="btn alt" id="anew" title="Почати спочатку" aria-label="Почати спочатку">${icon('undo')}<span>Почати спочатку</span></button></header>
    <div id="act"><button class="btn" id="run" title="F5">${icon('play')}<span>Запустити</span></button><button class="btn go" id="check" title="Ctrl+Enter">Перевірити</button></div>
    <details id="cond"><summary><span>Умова</span>${icon('down')}</summary><div class="tabs2" role="tablist"><button role="tab" id="tab-text" aria-controls="t-text">Умова</button><button role="tab" id="tab-syn" aria-controls="t-syn">Синтаксис</button></div><div id="t-text" role="tabpanel" aria-labelledby="tab-text"></div><div id="t-syn" class="syntax one" role="tabpanel" aria-labelledby="tab-syn" hidden></div></details><button class="syn link">Синтаксис</button><div id="code"></div>
    <div id="stat"><div role="status"></div><canvas id="pet"></canvas><div class="crew">${FRIENDS.map(() => '<canvas></canvas>').join('')}</div></div><div id="out" tabindex="0" aria-live="polite"></div><div id="keys" aria-label="Символи">${KEYS.map(k => `<button type="button" tabindex="-1">${esc(k)}</button>`).join('')}</div>`;
  const crew = [cat($('#pet'), 'face', { pad: 0, tab: -1 }), ...[...box.querySelectorAll('.crew canvas')].map((c, i) => cat(c, 'crew-' + FRIENDS[i][0], { pad: 0, tab: -1, who: FRIENDS[i][1] }))], out = $('#out'), cond = $('#cond'), text = $('#t-text'), side = matchMedia('(min-width:56.25em),(min-width:35em) and (max-height:30em)'); // side: умова стоїть поруч з кодом
  $('#keys').addEventListener('pointerdown', e => e.target.closest('button') && e.preventDefault()); $('#keys').addEventListener('mousedown', e => e.preventDefault());
  $('#keys').onclick = e => { const b = e.target.closest('button'); if (b) b.textContent === 'Format' ? ed?.format() : ed?.type(b.textContent); };
  $('#run').onclick = () => go(false); $('#check').onclick = () => go(true);
  $('#anew').onclick = () => { if (term.live) runner.stop(); term.close(); renew(now ? blank : SAND); };
  document.addEventListener('keydown', e => { if (e.key === 'F5' && !box.hidden && !e.defaultPrevented) { e.preventDefault(); if (!e.shiftKey) go(false); else if (term.live) runner.stop(); } });
  const syntax = () => { const p = now.block.syntax, one = p.filter(x => x.title === now.topic); return [one.length ? now.topic : now.block.title, syntaxHtml(one.length ? one : p) + `<p class="all"><a href="#/b/${now.block.id}/syntax">Синтаксис усього блоку</a></p>`]; };
  $('.syn', box).onclick = () => { const [t, h] = syntax(); app.sheet(t, `<div class="syntax one">${h}</div>`); };
  const tabs = [$('#tab-text'), $('#tab-syn')], tab = i => { if (i && !$('#t-syn').innerHTML) $('#t-syn').innerHTML = syntax()[1]; tabs.forEach((b, j) => { b.setAttribute('aria-selected', i === j); b.tabIndex = i === j ? 0 : -1; }); text.hidden = !!i; $('#t-syn').hidden = !i; cond.scrollTop = 0; };
  tabs.forEach((b, i) => { b.onclick = () => tab(i); b.onkeydown = e => { if (/^Arrow(Left|Right)$/.test(e.key)) { e.preventDefault(); tab(1 - i); tabs[1 - i].focus(); } }; });
  /** Панель результату нікуди не зникає: доки відповіді немає, вона каже, де та з'явиться. */
  const rest = () => { out.hidden = false; out.className = 'rest'; out.innerHTML = `<p>Тут буде результат. <kbd>F5</kbd> запускає програму${now ? ', <kbd>Ctrl</kbd>+<kbd>Enter</kbd> перевіряє розв\'язок' : ''}. <button>Усі клавіші</button></p>`; $('button', out).onclick = () => app.sheet('Клавіші', `<dl class="hotk">${HOT.map(([k, t]) => `<div><dt>${keys(k)}</dt><dd>${t}</dd></div>`).join('')}</dl>`); };
  // клавіатура телефона відкрита: внизу ряд символів, закрита: дві великі кнопки
  const vv = globalThis.visualViewport; let tall = 0, broad = 0;
  const kb = () => { if (!vv || box.hidden) return; const h = vv.height * vv.scale; if (broad !== innerWidth) { broad = innerWidth; tall = 0; } tall = Math.max(tall, h); const on = h < tall * .78 && !!ed?.view.hasFocus; box.classList.toggle('kb', on); box.style.height = on && innerHeight > h + 60 ? h + 'px' : ''; if (box.style.height) scrollTo(0, 0); };
  vv?.addEventListener('resize', kb);
  new ResizeObserver(() => box.style.setProperty('--act', $('#act').offsetWidth + 'px')).observe($('#act')); // шапка лишає місце кнопкам, хоч який великий текст

  const loading = () => { const p = Math.floor((runner.status.part || 0) * 100); return p > 99 ? 'Запускаю компілятор…' : p ? `Завантажую компілятор, ${p} %` : 'Завантажую компілятор…'; };
  const say = (html, cls = '') => { $('#stat').className = cls; $('#stat [role=status]').innerHTML = html; };
  const term = createTerm(out, {
    answer: runner.answer, stop: runner.stop, goto: line => { if (!wide.matches) term.close(); ed?.goto({ line, col: 1, endLine: line, endCol: 1 }); },
    change() { box.classList.toggle('con', term.open); if (term.live) say(term.waiting ? 'Waiting for input' : 'Running…', 'dim'); }, close: () => { if (verdict === 'run') verdict = ''; rest(); idle(); if (wide.matches) ed?.focus(); },
  });
  function idle() {
    if (busy || verdict) return; if (runner.status.state === 'broken') return say('Компілятор не завантажився. Перевір інтернет і онови сторінку.', 'bad'); if (runner.status.state !== 'ready') return say(loading(), 'dim');
    if (!errs.length) return say(warns ? `0 errors, ${warns} ${warns > 1 ? 'warnings' : 'warning'}` : ed?.text.trim() ? 'No issues found' : 'Ready'); const e = errs[0];
    say(`<button>${esc(e.text)}</button><span>${errs.length > 1 ? `<em>${errs.length} errors, </em>` : ''}${e.line ? `Ln ${e.line}, Col ${e.col}` : ''}</span>${e.using ? `<button class="fix">using ${esc(e.using[0])};</button>` : ''}`, 'bad'); $('#stat button').onclick = () => e.line && ed.goto(e); $('#stat .fix')?.addEventListener('click', () => ed.use(e.using[0]));
  }
  runner.onStatus(idle);

  function print(html) { term.close(); if (!html) return rest(); out.className = ''; out.innerHTML = html; out.scrollTop = 0; if (!wide.matches) { if (!side.matches) cond.open = false; ed.view.contentDOM.blur(); } }
  function paint(r) {
    const x = r.tests.at(-1); if (r.status !== 'compile') verdict = 'check';
    if (r.status === 'compile') { errs = r.problems; idle(); if (errs[0]?.line) ed.goto(errs[0]); if (errs.length > 1) say(`${errs.length} errors`, 'bad'); print(errs.length > 1 ? `<ul>${errs.map((p, i) => `<li><button data-i="${i}">${esc(p.text)}${p.line ? `<small>Ln ${p.line}, Col ${p.col}</small>` : ''}</button></li>`).join('')}</ul>` : ''); for (const b of out.querySelectorAll('button')) b.onclick = () => { const p = errs[b.dataset.i]; if (p.line) ed.goto(p); }; return; }
    if (x?.error) { say(r.tests.length > 1 ? `Тест ${r.tests.length} з ${now.tests.length} не пройшов` : 'Program crashed', 'bad'); return print(`<pre class="err">${esc(x.error)}</pre><div class="io">${input(x)}${x.got ? io('Встигла вивести', x.got.slice(0, 3000)) : ''}</div>`); }
    if (r.status === 'rules') { say('Відповідь правильна, але умова просить інакше', 'bad'); return print(r.problems.map(p => `<p>${esc(p.text)}</p>`).join('')); }
    const need = x.expected.split('\n'), got = x.got.replace(/\s+$/, '').split('\n'), bad = unlike(need, x.got.trim() ? got : []), lines = (l, wrong) => l.map((t, i) => wrong.includes(i) ? `<mark>${esc(t) || ' '}</mark>` : esc(t)).join('\n');
    say(now.tests.length > 1 ? `Тест ${r.tests.length} з ${now.tests.length} не пройшов` : 'Вивід не збігається', 'bad'); print(`<div class="io">${r.tests.length > 1 || x.main != null ? input(x) : ''}${io('Має бути', lines(need, bad.need), true)}${io('У тебе', x.got.trim() ? lines(got, bad.got) : 'нічого не виведено', true)}</div>`);
  }
  /** «Запустити»: справжня консоль. Main запускається як є; клас без Main показуємо на прикладі з умови. */
  async function play() {
    if (busy || !ed) return; const t = now, me = ed, code = ed.text, ex = t?.tests[0], main = ex?.main != null && !/\bMain\s*\(/.test(code) ? ex.main : null, sample = ex?.in ? ex.in.split('\n') : [];
    busy = 'run'; verdict = ''; $('#run').disabled = $('#check').disabled = true; if (term.open) term.close(); say(runner.status.state !== 'ready' ? loading() : 'Building…', 'dim');
    const open = () => { if (!term.open) { out.className = ''; term.start(sample); cond.open = side.matches; if (!wide.matches) me.view.contentDOM.blur(); } };
    let late; // програма мовчить: консоль усе одно відкривається, бо в ній «Зупинити»
    const r = await runner.live({ code, unity: !!t?.unity, tests: [main != null ? { main } : { in: '' }], limitMs: 10000 }, { hold: s => { say(s, 'dim'); clearTimeout(late); if (/^Building/.test(s)) late = setTimeout(() => { if (busy && ed === me) { open(); say('Running…', 'dim'); } }, 1500); }, write: s => { open(); term.write(s); }, ask: a => { open(); term.ask(a); } });
    clearTimeout(late); busy = ''; $('#run').disabled = $('#check').disabled = false; if (ed !== me) return idle();
    me.marks(r.problems); const x = r.tests.at(-1); if (r.status === 'compile') return paint(r); verdict = 'run';
    open(); if (x.error === 'stopped') { term.end('^C\nProgram.exe exited with code -1073741510 (0xc000013a).'); return say('Stopped', 'dim'); }
    const c = x.code || 0; term.end(`Program.exe exited with code ${c} (0x${(c >>> 0).toString(16)}).${wide.matches ? '\nPress any key to close this window . . .' : ''}`, x.error); say(x.error ? 'Program crashed' : 'Program finished', x.error ? 'bad' : '');
  }
  async function go(all) {
    if (!all || !now) return play(); if (busy || !ed) return; const t = now, me = ed, code = ed.text; busy = 'check'; verdict = ''; $('#run').disabled = $('#check').disabled = true; term.close(); say(runner.status.state !== 'ready' ? loading() : 'Перевіряю…', 'dim');
    const r = await runner.run({ code, unity: !!t.unity, need: t.need, ban: t.ban, tests: t.tests });
    busy = ''; $('#run').disabled = $('#check').disabled = false; const here = ed === me; if (!here) idle();
    if (r.status === 'ok') { // дописане, поки йшла перевірка, лишається чернеткою
      if (here && ed.text === code) { drop(); known = null; store.set('draft:' + t.id, null); } else if (here) { later(); save(); } else if (store.get('draft:' + t.id) === code) store.set('draft:' + t.id, null);
      return app.pass(t, code, here);
    }
    if (here) { me.marks(r.problems); paint(r); }
  }

  // ---------- чернетка ----------
  const keyOf = t => t ? 'draft:' + t.id : 'sandbox', put = (t, code) => store.set(keyOf(t), t ? code : { code }), stored = t => { const v = store.get(keyOf(t)); return typeof v === 'string' ? v : v?.code ?? null; };
  let timer = 0, blank = ''; const drop = () => { clearTimeout(timer); timer = 0; };
  const save = () => { if (!timer || !ed) return; drop(); const text = now && ed.text === blank ? null : ed.text; if (text === (stored(now) ?? null)) return; known = ed.text; put(now, text); };
  const later = () => { verdict = ''; clearTimeout(timer); timer = setTimeout(save, 800); };
  addEventListener('pagehide', save); document.addEventListener('visibilitychange', save);
  /** Чистий початок. «Повернути» працює, навіть якщо людина вже пішла з цієї задачі. */
  function renew(text) {
    const t = now, me = ed, old = me.text; if (old === text) return; me.text = text; if (t) me.home();
    app.toast('Код очищено.', 'Повернути', () => { if (ed === me) me.text = old; else { put(t, old); if (ed && now === t) ed.text = old; } });
  }
  /** Той самий код змінили на іншому пристрої. Тут ще не чіпали: просто оновлюємо. Чіпали: лишаємо обидва. */
  store.on((keys, local) => {
    const k = keyOf(now); if (local || !ed || !keys.includes(k)) return; const code = stored(now), mine = ed.text; if (code == null || code === mine) return;
    if (mine === known && store.get('other:' + k)?.code !== mine) { known = code; ed.text = code; drop(); return app.toast('Тут уже новіший код з іншого пристрою.'); }
    drop(); known = mine; put(now, mine); store.set('other:' + k, { code, at: Date.now() }); app.toast('Цей код змінено й на іншому пристрої. Збережено обидва.', 'Показати', other); links();
  });
  /** Друга чернетка: подивитися, узяти чи прибрати. */
  function other() {
    const t = now, k = 'other:' + keyOf(t), v = store.get(k); if (!v) return; const row = Object.assign(document.createElement('div'), { className: 'row2', innerHTML: '<button class="btn go">Взяти цей код</button><button class="btn alt">Видалити його</button>' }), [take, kill] = row.children;
    take.onclick = () => { const old = ed.text; ed.text = v.code; store.set(k, { code: old, at: Date.now() }); $('#look').close(); app.toast('Узято. Попередній код лишився на його місці.'); }; kill.onclick = () => { store.set(k, null); $('#look').close(); links(); };
    app.sheet('Код з іншого пристрою', `<pre>${color(v.code)}</pre>`, row);
  }
  const links = () => { const b = $('#other'); if (b) b.hidden = !store.get('other:' + keyOf(now)); };

  return {
    /** t: задача або null для пісочниці. */
    show(t) {
      this.hide(); if (busy) runner.stop(); now = t; errs = []; warns = 0; verdict = ''; const mine = t ? app.solved(t) : [], sand = t ? null : store.get('sandbox'), ex = t?.tests[0]; blank = t ? app.startCode(t) : '';
      $('h1', box).textContent = t ? t.title : 'Пісочниця'; $('h1', box).lang = t ? 'en' : 'uk'; box.classList.toggle('sand', !t); $('#check').hidden = !t; $('#run').className = 'btn ' + (t ? 'alt' : 'go'); $('.syn', box).hidden = !t; $('#t-syn').innerHTML = ''; tab(0); print('');
      const before = t && app.before(t); text.innerHTML = !t ? '' : `${rich(t.text)}${before ? `<p>Це продовження задачі <a href="#/t/${before.id}">${esc(before.title)}</a>. Розв'яжи спершу її, і твій код уже чекатиме тут.</p>` : ''}
        ${t.need?.length ? `<p>Використай: ${t.need.map(n => `<code>${esc(n)}</code>`).join(', ')}</p>` : ''}${t.ban?.length ? `<p>Не використовуй: ${t.ban.map(n => `<code>${esc(n)}</code>`).join(', ')}</p>` : ''}
        <div class="io">${ex.main != null ? t.unity ? io('Як твій код використають', ex.main) : '' : ex.in ? io('Ввід', ex.in) : ''}${io(ex.main != null && !t.unity ? 'Що має вивести Main' : 'Вивід', ex.out)}</div>
        <details class="hint"><summary>Підказка ${icon('down')}</summary><pre>${skeleton(t.hint)}</pre></details>
        <div class="more">${mine.length ? `<button id="mine">Мої коди: ${mine.length}</button>` : ''}<button id="other" hidden>Код з іншого пристрою</button>${app.isToday(t) ? '<button id="skip">Відкласти на потім</button>' : ''}</div>`;
      const old = t && store.get('draft:' + t.id); cond.open = !!t || wide.matches; text.scrollTop = cond.scrollTop = 0;
      ed = createEditor($('#code'), { doc: t ? old == null ? blank : t.unity || ex.main != null ? old : wrap(old) : !sand?.code?.trim() || sand.code === 'Console.WriteLine("Привіт!");\n' ? SAND : wrap(sand.code), hint: mine.length ? 'Твій код збережено в «Мої коди». Тут можна написати інакше.' : '', ask: (k, d) => runner.ask(k, { ...d, unity: !!t?.unity }), say: app.toast, onChange: later, onRun: () => go(false), onCheck: () => go(!!t), onProblems: p => { errs = p.filter(x => !x.warn); warns = p.length - errs.length; idle(); } });
      known = ed.text; ed.view.contentDOM.addEventListener('focus', () => { if (!side.matches) cond.open = false; kb(); }); ed.view.contentDOM.addEventListener('blur', () => box.classList.remove('kb'));
      if (ed.text === blank) ed.home(); $('#mine')?.addEventListener('click', () => app.look(t.id)); $('#skip')?.addEventListener('click', () => app.skip(t));
      $('#other')?.addEventListener('click', other); links();
      runner.boot()?.catch?.(() => {}); idle(); for (const c of crew) c.wake(); if (wide.matches) ed.focus();
    },
    hide() { if (!ed) return; if (busy === 'run') runner.stop(); term.close(); save(); drop(); ed.destroy(); ed = null; },
    save, get editor() { return ed; },
  };
}
