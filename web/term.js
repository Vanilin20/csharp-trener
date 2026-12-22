// Консоль програми: вивід іде наживо, а коли програма дійшла до ReadLine, просто тут вводиш рядок.
import { esc } from './ui.js';
const COLOR = ['#5b6b70', '#5c8dff', '#3fbf5f', '#33b5c0', '#e5564a', '#c56bd6', '#d9a520', '', '#8fa9af', '#7fb2ff', '#8df0a8', '#7be9f2', '#ff9a8d', '#f3a2ff', '#ffe066', '#fff'];
const KEYS = { ' ': ' ', Enter: 'Enter', Escape: 'Escape', Backspace: 'Backspace', Tab: 'Tab', ArrowUp: 'UpArrow', ArrowDown: 'DownArrow', ArrowLeft: 'LeftArrow', ArrowRight: 'RightArrow' };

/** o: { answer(id, рядок), stop(), close(), goto(рядок коду), change() } */
export function createTerm(out, o) {
  let tx, tin, bar, now = null, queue = [], color = '', open = false, live = false;
  function start(sample) {
    out.innerHTML = `<div class="bar"><b>Консоль</b><button data-t="fill" hidden>Ввести приклад</button><button data-t="stop">Зупинити</button></div><div class="tty"><span></span><span class="tin" contenteditable="plaintext-only" role="textbox" aria-label="Ввід програми" enterkeyhint="send" autocapitalize="off" autocorrect="off" spellcheck="false" hidden></span></div>`;
    [bar, tx] = [out.firstChild, out.querySelector('.tty span')]; tin = out.querySelector('.tin'); now = null; queue = []; color = ''; open = live = true; out.hidden = false; out.classList.add('live');
    bar.onclick = e => { const k = e.target.dataset.t; if (k === 'fill') { queue = [...sample]; bar.children[1].hidden = true; if (now) feed(); } else if (k === 'stop') live ? o.stop() : close(); };
    bar.children[1].dataset.has = sample?.length ? 1 : '';
    out.querySelector('.tty').onclick = e => { const l = e.target.dataset.line; if (l) return o.goto(+l); if (now && !String(getSelection())) tin.focus(); };
    tin.onkeydown = e => { if (e.isComposing || e.ctrlKey || e.metaKey || e.altKey) { if (e.ctrlKey && e.key.toLowerCase() === 'z' && now && !now.key) { e.preventDefault(); send(null); } return; } if (now?.key) { const k = KEYS[e.key] ?? (e.key.length === 1 ? e.key : null); if (k) { e.preventDefault(); send(k); } } else if (e.key === 'Enter') { e.preventDefault(); send(tin.textContent); } };
    // клавіатура телефона не завжди шле Enter, а вставити можна й кілька рядків одразу
    tin.oninput = () => { const s = tin.textContent; if (now?.key) { if (s) send(s[0]); } else if (/\n/.test(s)) { const l = s.replace(/\r/g, '').split('\n'); const rest = l.pop(); queue = rest ? [...l, rest] : l; feed(); } };
    o.change();
  }
  const add = (text, cls) => { if (!text) return; const s = document.createElement('span'); if (cls) s.className = cls; else if (color) s.style.cssText = color; s.textContent = text; tx.append(s); };
  const down = () => { out.scrollTop = out.scrollHeight; };
  function write(text) {
    for (const p of text.split(/(\x1b\[\d+;\d+m|\f)/)) {
      if (p === '\f') tx.textContent = ''; else if (p[0] === '\x1b') { const [f, b] = p.slice(2, -1).split(';'); color = (COLOR[f] ? `color:${COLOR[f]};` : '') + (+b ? `background:${COLOR[b] || '#b9cdd1'}` : ''); } else add(p);
    } down();
  }
  const feed = () => { if (now && queue.length) send(queue.shift()); };
  function send(line) {
    const a = now; if (!a) return; now = null; tin.hidden = true; tin.textContent = ''; if (!a.key) add((line ?? '^Z') + '\n', 'me'); down(); o.answer(a.id, line); o.change();
  }
  function ask(a) {
    now = a; if (queue.length && !a.key) return feed(); tin.hidden = false; tin.dataset.hint = a.key ? 'натисни клавішу' : 'введи рядок'; bar.children[1].hidden = a.key || !bar.children[1].dataset.has; down(); tin.focus({ preventScroll: true }); o.change();
  }
  function end(text, bad) {
    live = false; now = null; tin.hidden = true; bar.children[1].hidden = true; bar.children[2].textContent = 'Закрити'; if (tx.textContent && !tx.textContent.endsWith('\n')) add('\n');
    if (bad) { const s = document.createElement('span'); s.className = 'err'; s.innerHTML = esc(bad).replace(/Program\.cs:line (\d+)/g, '<button data-line="$1">$&</button>') + '\n'; tx.append(s); }
    add('\n' + text, 'dim'); down(); o.change();
  }
  function close() { if (!open) return; open = live = false; now = null; out.classList.remove('live'); out.hidden = true; out.innerHTML = ''; o.close(); o.change(); }
  return { start, write, ask, end, close, get open() { return open; }, get live() { return live; }, get waiting() { return !!now; } };
}
