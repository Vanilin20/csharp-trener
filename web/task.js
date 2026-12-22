// Екран задачі й пісочниці: умова, підказка, редактор, рядок стану з Шарпиком у кутку, вивід.
import { $, esc, icon, rich, skeleton, syntaxHtml, wide, cat, plural } from './ui.js';
import { createEditor } from './editor.js';
import * as runner from './runner.js';

const KEYS = ['Tab', ';', '{', '}', '(', ')', '"', '=', '<', '>', '+', '-', '.', ',', '[', ']', '!', '&', '|', '$', "'"];
const io = (title, text, mark) => `<div><b>${title}</b><pre>${mark ? text : esc(text)}</pre></div>`;
const input = x => x.main != null ? io('Перевірка', x.main) : x.in ? io('Ввід', x.in) : '';

/** app: { store, solved(t) → версії, isToday(t), isStart(t), startCode(t), toast, back, look, sheet, skip, startHere, pass(t, code) } */
export function createTask(app) {
  const box = $('#task'), store = app.store; let now = null, ed, stop = () => {}, busy = false, errs = [];
  box.innerHTML = `<header><button class="ic" data-back aria-label="Назад">${icon('back')}</button><h1></h1><button class="btn alt syn">Синтаксис</button><button class="btn" id="run" title="F5" aria-label="Запустити">${icon('play')}<span>Запустити</span></button><button class="btn go" id="check" title="Ctrl+Enter">Перевірити</button></header>
    <details id="cond"><summary><span></span>${icon('down')}</summary><div id="t-text"></div></details><button class="syn link">Синтаксис</button><div id="code"></div><div id="out" hidden tabindex="0" aria-live="polite"></div>
    <div id="stat"><div role="status"></div><canvas id="pet"></canvas></div><div id="keys" aria-label="Символи">${KEYS.map(k => `<button type="button" tabindex="-1">${esc(k)}</button>`).join('')}</div>`;
  const pet = cat($('#pet'), 'face', { pad: 0 }), out = $('#out'), cond = $('#cond'), text = $('#t-text');
  $('#keys').addEventListener('pointerdown', e => e.target.closest('button') && e.preventDefault()); $('#keys').addEventListener('mousedown', e => e.preventDefault());
  $('#keys').onclick = e => { const b = e.target.closest('button'); if (b) ed?.type(b.textContent); };
  $('#run').onclick = () => go(false); $('#check').onclick = () => go(true);
  document.addEventListener('keydown', e => { if (e.key === 'F5' && !box.hidden && !e.defaultPrevented) { e.preventDefault(); go(false); } });
  for (const b of box.querySelectorAll('.syn')) b.onclick = () => { const p = now.block.syntax, one = p.filter(x => x.title === now.topic); app.sheet(one.length ? now.topic : now.block.title, `<div class="syntax${one.length ? ' one' : ''}">${syntaxHtml(one.length ? one : p)}</div>`); };

  const say = (html, cls = '') => { $('#stat').className = cls; $('#stat [role=status]').innerHTML = html; };
  function idle() {
    if (busy) return; if (runner.status.state === 'broken') return say('Компілятор не завантажився. Перевір інтернет і онови сторінку.', 'bad'); if (runner.status.state !== 'ready') return say('Loading compiler…', 'dim');
    if (!errs.length) return say(ed?.text.trim() ? 'No issues found' : 'Ready'); const e = errs[0];
    say(`<button>${esc(e.text)}</button><span>${errs.length > 1 ? `<em>${errs.length} errors, </em>` : ''}${e.line ? `Ln ${e.line}, Col ${e.col}` : ''}</span>`, 'bad'); $('#stat button').onclick = () => e.line && ed.goto(e);
  }
  runner.onStatus(idle);

  function print(html) { out.hidden = !html; out.innerHTML = html || ''; out.scrollTop = 0; if (html && !wide.matches) { cond.open = false; ed.view.contentDOM.blur(); } }
  function paint(r, all) {
    const x = r.tests.at(-1);
    if (r.status === 'compile') { errs = r.problems; idle(); if (errs[0]?.line) ed.goto(errs[0]); if (errs.length > 1) say(`${errs.length} errors`, 'bad'); print(errs.length > 1 ? `<ul>${errs.map((p, i) => `<li><button data-i="${i}">${esc(p.text)}${p.line ? `<small>Ln ${p.line}, Col ${p.col}</small>` : ''}</button></li>`).join('')}</ul>` : ''); for (const b of out.querySelectorAll('button')) b.onclick = () => { const p = errs[b.dataset.i]; if (p.line) ed.goto(p); }; return; }
    if (x?.error) { say(all && r.tests.length > 1 ? `Тест ${r.tests.length} з ${now.tests.length} не пройшов` : 'Програма зупинилася', 'bad'); return print(`<pre class="err">${esc(x.error)}</pre>${all ? `<div class="io">${input(x)}${x.got ? io('Встигла вивести', x.got.slice(0, 3000)) : ''}</div>` : x.got ? `<pre>${esc(x.got.slice(0, 3000))}</pre>` : ''}`); }
    if (!all) { say('Готово'); return print(`<pre>${esc(x.got) || 'Нічого не виведено'}</pre>`); }
    if (r.status === 'rules') { say('Відповідь правильна, але умова просить інакше', 'bad'); return print(r.problems.map(p => `<p>${esc(p.text)}</p>`).join('')); }
    const b = x.expected.split('\n'), got = x.got.trim() ? x.got.replace(/\s+$/, '').split('\n').map((l, i) => l.trimEnd() === (b[i] ?? null) ? esc(l) : `<mark>${esc(l) || ' '}</mark>`).join('\n') : 'нічого не виведено';
    say(now.tests.length > 1 ? `Тест ${r.tests.length} з ${now.tests.length} не пройшов` : 'Вивід не збігається', 'bad'); print(`<div class="io">${r.tests.length > 1 || x.main != null ? input(x) : ''}${io('Має бути', x.expected)}${io('У тебе', got, true)}</div>`);
  }
  async function go(all) {
    if (busy || !ed || all && !now) return; const t = now, me = ed, code = ed.text, ex = t?.tests[0]; busy = true; $('#run').disabled = $('#check').disabled = true; say(runner.status.state !== 'ready' ? 'Loading compiler…' : all ? 'Перевіряю…' : 'Running…', 'dim');
    const r = await runner.run(t ? { code, unity: !!t.unity, need: all ? t.need : [], ban: all ? t.ban : [], tests: all ? t.tests : [{ in: ex.in, main: ex.main }] } : { code, tests: [{ in: $('#in').value }], limitMs: 8000 });
    busy = false; $('#run').disabled = $('#check').disabled = false; const here = ed === me; if (!here) idle();
    if (all && r.status === 'ok') { if (here) { drop(); store.set('draft:' + t.id, null); } return app.pass(t, code, here); }
    if (here) { me.marks(r.problems); paint(r, all); }
  }

  let timer = 0, blank = ''; const drop = () => { clearTimeout(timer); timer = 0; };
  const save = () => { if (!timer || !ed) return; drop(); if (now) store.set('draft:' + now.id, ed.text === blank ? null : ed.text); else store.set('sandbox', { code: ed.text, input: $('#in').value }); };
  const later = () => { clearTimeout(timer); timer = setTimeout(save, 800); };
  addEventListener('pagehide', save); document.addEventListener('visibilitychange', save);

  return {
    /** t: задача або null для пісочниці. */
    show(t) {
      this.hide(); now = t; errs = []; const mine = t ? app.solved(t) : [], sand = t ? null : store.get('sandbox') || { code: 'Console.WriteLine("Привіт!");\n', input: '' }, ex = t?.tests[0]; blank = t ? app.startCode(t) : '';
      $('h1', box).textContent = t ? t.title : 'Пісочниця'; box.classList.toggle('sand', !t); $('#check').hidden = !t; $('#run').className = 'btn ' + (t ? 'alt' : 'go'); for (const b of box.querySelectorAll('.syn')) b.hidden = !t; $('#cond summary span').textContent = t ? 'Умова' : 'Ввід'; print('');
      const before = t && app.before(t); text.innerHTML = !t ? `<label for="in">Що ввести з клавіатури</label><textarea id="in" rows="4" placeholder="Кожен рядок для одного ReadLine">${esc(sand.input)}</textarea>` : `${rich(t.text)}${before ? `<p>Це продовження задачі <a href="#/t/${before.id}">${esc(before.title)}</a>. Розв'яжи спершу її, і твій код уже чекатиме тут.</p>` : ''}
        ${t.need?.length ? `<p>Використай: ${t.need.map(n => `<code>${esc(n)}</code>`).join(', ')}</p>` : ''}${t.ban?.length ? `<p>Не використовуй: ${t.ban.map(n => `<code>${esc(n)}</code>`).join(', ')}</p>` : ''}
        <div class="io">${ex.main != null ? io('Як твій код використають', ex.main) : ex.in ? io('Ввід', ex.in) : ''}${io('Вивід', ex.out)}</div>
        <details class="hint"><summary>Підказка ${icon('down')}</summary><pre>${skeleton(t.hint)}</pre></details>
        <div class="more">${mine.length ? `<button id="mine">Мої версії: ${mine.length}</button>` : ''}<button id="reset">Почати спочатку</button>${app.isToday(t) ? '<button id="skip">Відкласти на потім</button>' : ''}${app.isStart(t) ? '' : '<button id="from">Іти щодня з цієї задачі</button>'}</div>`;
      cond.open = !!t || wide.matches; text.scrollTop = cond.scrollTop = 0;
      ed = createEditor($('#code'), { doc: t ? store.get('draft:' + t.id) ?? blank : sand.code, hint: mine.length ? 'Твій код збережено в «Мої версії». Тут можна написати інакше.' : '', ask: (k, d) => runner.ask(k, { ...d, unity: !!t?.unity }), onChange: later, onRun: () => go(false), onCheck: () => go(!!t), onProblems: p => { errs = p; idle(); } });
      const me = ed; ed.view.contentDOM.addEventListener('focus', () => { if (!wide.matches) cond.open = false; });
      if (!t) $('#in').oninput = later; $('#mine')?.addEventListener('click', () => app.look(t.id)); $('#skip')?.addEventListener('click', () => app.skip(t)); $('#from')?.addEventListener('click', e => { e.target.remove(); app.startHere(t); });
      $('#reset')?.addEventListener('click', () => { const old = me.text; me.text = blank; app.toast('Код очищено.', 'Повернути', () => { me.text = old; }); });
      runner.boot()?.catch?.(() => {}); idle(); pet.wake(); if (wide.matches) ed.focus();
    },
    hide() { if (!ed) return; save(); drop(); ed.destroy(); ed = null; },
    save, get editor() { return ed; },
  };
}
