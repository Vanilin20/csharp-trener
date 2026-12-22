// Консоль програми: вивід іде наживо, а коли програма дійшла до ReadLine, просто тут вводиш рядок.
import { esc } from './ui.js';
import { Screen } from './screen.js';
const NAMES = { ' ': 'Spacebar', ArrowUp: 'UpArrow', ArrowDown: 'DownArrow', ArrowLeft: 'LeftArrow', ArrowRight: 'RightArrow' }, SAME = /^(Enter|Escape|Backspace|Tab|Delete|Insert|Home|End|PageUp|PageDown|F([1-9]|1[0-2]))$/, SIGN = { Comma: 'OemComma', Period: 'OemPeriod', Minus: 'OemMinus', Equal: 'OemPlus', NumpadAdd: 'Add', NumpadSubtract: 'Subtract', NumpadMultiply: 'Multiply', NumpadDivide: 'Divide' };
const UA = 'йцукенгшщзфівапролдячсмить', EN = 'QWERTYUIOPASDFGHJKLZXCVBNM';
const PAD = [['←', 'LeftArrow', 'Вліво'], ['↑', 'UpArrow', 'Вгору'], ['↓', 'DownArrow', 'Вниз'], ['→', 'RightArrow', 'Вправо'], ['Пробіл', 'Spacebar'], ['Enter', 'Enter'], ['Esc', 'Escape']];
const bySign = c => { const i = UA.indexOf(c.toLowerCase()), u = c.toUpperCase(); return i >= 0 ? EN[i] : /^[A-Z]$/.test(u) ? u : /\d/.test(c) ? 'D' + c : c === ' ' ? 'Spacebar' : ''; };
/** Натиснута клавіша так, як її чекає Console.ReadKey: символ, назва, S/A/C. Назва не залежить від розкладки. */
export function keyOf(e) {
  const c = e.key.length === 1 ? e.key : '', at = /^(?:Key([A-Z])|Digit(\d)|Numpad(\d))$/.exec(e.code || ''), name = NAMES[e.key] || (SAME.test(e.key) ? e.key : at ? at[1] || (at[2] ? 'D' + at[2] : 'NumPad' + at[3]) : SIGN[e.code] || (c && bySign(c)));
  return c || name ? [c, name || '', (e.shiftKey ? 'S' : '') + (e.altKey ? 'A' : '') + (e.ctrlKey ? 'C' : '')].join('\t') : null;
}

/** o: { answer(id, рядок), stop(), close(), goto(рядок коду), change() } */
export function createTerm(out, o) {
  let scr, tx, tin, bar, pad, nodes = [], first = 0, now = null, queue = [], ahead = [], open = false, live = false, sent = false, plan = 0, sound;
  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; };
  function start(sample) {
    out.innerHTML = `<div class="bar"><b>Консоль</b><button data-t="fill" hidden>Ввести приклад</button><button data-t="stop">Зупинити</button></div><div class="tty"><div class="scr"></div></div><div class="pad" hidden>${PAD.map(([t, k, n]) => `<button type="button" tabindex="-1" data-k="${k}"${n ? ` aria-label="${n}"` : ''}>${t}</button>`).join('')}</div>`;
    [bar, tx, pad] = [out.firstChild, out.querySelector('.scr'), out.querySelector('.pad')]; tin = Object.assign(el('span', 'tin'), { contentEditable: 'plaintext-only', enterKeyHint: 'send', autocapitalize: 'off', spellcheck: false, hidden: true }); tin.setAttribute('role', 'textbox'); tin.setAttribute('aria-label', 'Ввід програми'); tin.setAttribute('autocorrect', 'off');
    scr = new Screen(); nodes = []; first = 0; now = null; queue = []; ahead = []; sent = false; open = live = true; out.hidden = false; out.classList.add('live');
    bar.onclick = e => { const k = e.target.dataset.t; if (k === 'fill') { queue = [...sample]; bar.children[1].hidden = true; if (now) feed(); } else if (k === 'stop') live ? o.stop() : close(); };
    bar.children[1].dataset.has = sample?.length ? 1 : '';
    out.querySelector('.tty').onclick = e => { const l = e.target.dataset.line; if (l) return o.goto(+l); if (now && !String(getSelection())) tin.focus(); };
    pad.onpointerdown = e => { const k = e.target.dataset.k; if (!k) return; e.preventDefault(); press((k === 'Spacebar' ? ' ' : '') + '\t' + k + '\t'); };
    tin.onkeydown = e => {
      if (e.isComposing) return; if (now?.key) { const k = !e.metaKey && !(e.ctrlKey && /^[cv]$/i.test(e.key)) && keyOf(e); if (k) { e.preventDefault(); e.stopPropagation(); press(k); } return; }
      if (e.ctrlKey && e.key.toLowerCase() === 'z' && now) { e.preventDefault(); send(null); } else if (e.key === 'Enter') { e.preventDefault(); send(tin.textContent); } e.stopPropagation();
    };
    // клавіатура телефона не завжди шле Enter, а вставити можна й кілька рядків одразу
    tin.oninput = () => { const s = tin.textContent; if (now?.key) { if (s) press(s[0] + '\t' + bySign(s[0]) + '\t'); } else if (/\n/.test(s)) { const l = s.replace(/\r/g, '').split('\n'); const rest = l.pop(); queue = rest ? [...l, rest] : l; feed(); } };
    paint(); out.focus({ preventScroll: true }); o.change();
  }
  // Клавіші, натиснуті, поки програма зайнята, чекають на неї, як у справжній консолі. Коли програма вже скінчилась, будь-яка клавіша закриває вікно.
  out.addEventListener('keydown', e => {
    if (open && live && e.ctrlKey && e.key.toLowerCase() === 'c' && !String(getSelection())) return o.stop();
    if (!open || e.target.closest('button') || e.metaKey || e.key === 'F5' || e.ctrlKey && /^[ca]$/i.test(e.key)) return; const k = keyOf(e); if (!k) return;
    if (!live) { if (/^(PageUp|PageDown|Home|End|ArrowUp|ArrowDown|Tab)$/.test(e.key)) return; e.preventDefault(); return close(); }
    if (e.key === 'Tab' && !sent) return; e.preventDefault(); press(k);
  });
  function press(k) { if (now?.key) send(k); else if (live && ahead.length < 200) ahead.push(k); }

  const span = ([text, look]) => { const s = el('span', look[0] === '.' ? look.slice(1) : '', text); if (look && look[0] !== '.') s.style.cssText = look; return s; };
  const paint = () => { if (!plan) plan = requestAnimationFrame(draw); };
  function draw() {
    cancelAnimationFrame(plan); plan = 0; if (!open) return; if (scr.dirty.has('all')) { tx.textContent = ''; nodes = []; first = 0; scr.dirty = new Set(scr.rows.keys()); }
    const stick = out.scrollHeight - out.scrollTop - out.clientHeight < 60, focused = document.activeElement === tin;
    if (scr.base > first) { const n = Math.min(nodes.length, scr.base - first); for (const x of nodes.splice(0, n)) x.remove(); first = scr.base; }
    const more = document.createDocumentFragment(); while (nodes.length < scr.rows.length) { const d = el('div'); nodes.push(d); more.append(d); scr.dirty.add(first + nodes.length - 1); } tx.append(more);
    if (now) scr.dirty.add(scr.y);
    for (const y of scr.dirty) { const d = nodes[y - first]; if (!d) continue; if (now && y === scr.y) d.replaceChildren(...scr.runs(y, 0, scr.x).map(span), tin, ...scr.runs(y, scr.x).map(span)); else d.replaceChildren(...scr.runs(y).map(span)); }
    scr.dirty.clear(); tx.classList.toggle('grid', scr.grid); if (scr.title) bar.firstChild.textContent = scr.title; if (focused && now) tin.focus({ preventScroll: true });
    if (scr.bell) { scr.bell = 0; beep(); }
    if (scr.grid && live) { const d = nodes[scr.y - first]; if (d && scr.rows.length > 30) d.scrollIntoView({ block: 'nearest' }); } else if (stick || now) out.scrollTop = out.scrollHeight;
  }
  function beep() { try { sound ??= new AudioContext(); const v = sound.createOscillator(), g = sound.createGain(); g.gain.value = .06; v.frequency.value = 800; v.connect(g).connect(sound.destination); v.start(); v.stop(sound.currentTime + .15); } catch { } }
  function write(text) { scr.write(text); paint(); }
  const feed = () => { if (now && queue.length) send(queue.shift()); };
  function send(line) {
    const a = now; if (!a) return; now = null; tin.remove(); tin.hidden = true; tin.textContent = ''; scr.dirty.add(scr.y); if (!a.key) scr.write((line ?? '^Z') + '\n', 'me'); out.focus({ preventScroll: true }); paint(); o.answer(a.id, line); o.change();
  }
  /** a.key: чекає клавішу. a.poll: питає, що вже натиснули, і йде далі. */
  function ask(a) {
    if (a.sync) return setTimeout(() => o.answer(a.id, ''), 30);
    if (a.poll) { pad.hidden = false; sent = true; return o.answer(a.id, ahead.splice(0).join('\n')); }
    now = a; if (a.key) { pad.hidden = false; if (ahead.length) return send(ahead.shift()); } else {
      if (queue.length) return feed(); let typed = ''; while (ahead.length) { const [c, k] = ahead.shift().split('\t'); if (k === 'Enter') return send(typed); if (k === 'Backspace') typed = typed.slice(0, -1); else typed += c; } tin.textContent = typed;
    }
    tin.hidden = false; tin.dataset.hint = a.key ? 'натисни клавішу' : 'введи рядок'; bar.children[1].hidden = a.key || !bar.children[1].dataset.has; draw(); tin.focus({ preventScroll: true });
    if (tin.textContent) getSelection().selectAllChildren(tin), getSelection().collapseToEnd(); o.change();
  }
  function end(code, bad) {
    live = false; now = null; tin.remove(); pad.hidden = true; bar.children[1].hidden = true; bar.children[2].textContent = 'Закрити'; scr.dirty.add(scr.y); draw(); const foot = el('div', 'foot');
    if (bad) { const s = el('div', 'err'); s.innerHTML = esc(bad).replace(/Program\.cs:line (\d+)/g, '<button data-line="$1">$&</button>'); foot.append(s); }
    foot.append(el('div', 'dim', code)); tx.after(foot); out.scrollTop = out.scrollHeight; o.change();
  }
  function close() { if (!open) return; open = live = false; now = null; out.classList.remove('live'); out.hidden = true; out.innerHTML = ''; o.close(); o.change(); }
  return { start, write, ask, end, close, get open() { return open; }, get live() { return live; }, get waiting() { return !!now; }, get text() { return scr?.text(); } };
}
