// Те, що робить редактор схожим на Visual Studio: кольори за змістом, параметри методу, опис при наведенні, усі згадки, перейменування, форматування.
import { StateField, StateEffect, Prec } from '@codemirror/state';
import { EditorView, Decoration, ViewPlugin, showTooltip, hoverTooltip, keymap } from '@codemirror/view';
import { completionStatus, snippetCompletion } from '@codemirror/autocomplete';
import { lineComment, lineUncomment, copyLineDown } from '@codemirror/commands';

let docs, loading; const loadDocs = () => loading ??= fetch('./docs.json').then(r => r.json()).then(d => docs = d).catch(() => { loading = null; return docs = {}; });
export const docOf = async id => id ? (docs || await loadDocs())[id] || '' : '';
const el = (cls, ...kids) => { const n = document.createElement('div'); n.className = cls; n.append(...kids); return n; }, span = (cls, text) => { const n = document.createElement('span'); if (cls) n.className = cls; n.textContent = text; return n; };

/** Заготовки, як у Visual Studio: набираєш cw, натискаєш Tab. */
const SNIPS = Object.entries({
  cw: 'Console.WriteLine(${});${}', cr: 'Console.ReadLine()${}', for: 'for (int ${i} = 0; ${i} < ${n}; ${i}++)\n{\n\t${}\n}', forr: 'for (int ${i} = ${n} - 1; ${i} >= 0; ${i}--)\n{\n\t${}\n}', foreach: 'foreach (var ${item} in ${collection})\n{\n\t${}\n}', while: 'while (${true})\n{\n\t${}\n}', if: 'if (${true})\n{\n\t${}\n}',
  switch: 'switch (${value})\n{\n\tcase ${1}:\n\t\t${}\n\t\tbreak;\n\tdefault:\n\t\tbreak;\n}', try: 'try\n{\n\t${}\n}\ncatch (${Exception} ${ex})\n{\n\t${}\n}', prop: 'public ${int} ${Name} { get; set; }${}', ctor: 'public ${Name}()\n{\n\t${}\n}', svm: 'static void Main(string[] args)\n{\n\t${}\n}',
}).map(([label, t]) => snippetCompletion(t, { label, type: 'snippet', detail: 'Tab', boost: 60 }));
export const snippets = word => SNIPS.filter(s => s.label.startsWith(word));

/** Дописує using туди, де решта. */
export function addUsing(view, ns) {
  const d = view.state.doc; let at = 0, any = false; for (let i = 1; i <= d.lines; i++) { const l = d.line(i); if (/^\s*using\s+[\w.]+\s*;/.test(l.text)) { if (l.text.trim() === `using ${ns};`) return null; at = Math.min(d.length, l.to + 1); any = l; } else if (l.text.trim() && !/^\s*(\/\/|#)/.test(l.text)) break; }
  const change = any && any.to === d.length ? { from: d.length, insert: `\nusing ${ns};` } : { from: at, insert: `using ${ns};\n${any ? '' : '\n'}` }; return change;
}

const setPaint = StateEffect.define(), setRefs = StateEffect.define(), setSign = StateEffect.define(), setAsk = StateEffect.define();
const LOOK = [...'0123456789'].map(k => Decoration.mark({ class: 's' + k })), REF = Decoration.mark({ class: 'ref' });
const marks = effect => StateField.define({ create: () => Decoration.none, update(v, tr) { v = v.map(tr.changes); for (const e of tr.effects) if (e.is(effect)) v = e.value; return v; }, provide: f => EditorView.decorations.from(f) });
const paintField = marks(setPaint), refField = marks(setRefs);
const spans = (list, step, deco, max) => { const o = []; for (let i = 0; i + step <= list.length; i += step) if (list[i + 1] && list[i] + list[i + 1] <= max) o.push(deco(list[i + 2]).range(list[i], list[i] + list[i + 1])); return Decoration.set(o, true); };
export const paint = (view, list) => list && view.dispatch({ effects: setPaint.of(spans(list, 3, k => LOOK[k], view.state.doc.length)) });

const signField = StateField.define({
  create: () => null, update(v, tr) { for (const e of tr.effects) if (e.is(setSign)) return e.value; return v && tr.docChanged ? { ...v, pos: tr.changes.mapPos(v.pos), tip: null } : v; },
  provide: f => showTooltip.computeN([f], s => { const v = s.field(f); return v ? [v.tip ??= { pos: v.pos, above: true, strictSide: true, arrow: false, create: view => ({ dom: signDom(view, v) }) }] : []; }),
});
function signDom(view, v) {
  const s = v.list[v.i], line = el('sline'), box = el('sign', line);
  if (v.list.length > 1) { const pick = document.createElement('button'); pick.type = 'button'; pick.className = 'many'; pick.textContent = `▲ ${v.i + 1} of ${v.list.length} ▼`; pick.onpointerdown = e => { e.preventDefault(); turn(view, 1); }; line.append(pick); }
  line.append(s.name + (s.index ? '[' : '(')); let doc = ''; s.args.forEach((a, k) => { const on = k === Math.min(v.arg, s.args.length - 1) && (k === v.arg || a.startsWith('params ')); if (k) line.append(', '); line.append(span(on ? 'on' : '', a)); }); line.append(s.index ? ']' : ')');
  docOf(s.doc).then(t => { if (t) box.append(el('doc', t)); }); return box;
}
const turn = (view, by) => { const v = view.state.field(signField, false); if (!v || v.list.length < 2 || completionStatus(view.state) === 'active') return false; view.dispatch({ effects: setSign.of({ ...v, i: (v.i + by + v.list.length) % v.list.length, own: true, tip: null }) }); return true; };

const askField = StateField.define({ create: () => null, update(v, tr) { for (const e of tr.effects) if (e.is(setAsk)) return e.value; return tr.docChanged ? null : v; }, provide: f => showTooltip.from(f, v => v) });

export function smart(ask, { say } = {}) {
  const text = v => v.state.doc.toString(), q = (kind, v, pos) => ask(kind, { code: text(v), pos });
  const live = ViewPlugin.fromClass(class {
    constructor(view) { this.view = view; }
    destroy() { clearTimeout(this.a); clearTimeout(this.b); this.gone = true; }
    update(u) {
      if (!u.docChanged && !u.selectionSet) return; const v = this.view, now = v.state.field(signField), pos = v.state.selection.main.head;
      let typed = ''; for (const tr of u.transactions) if (tr.isUserEvent('input')) tr.changes.iterChanges((a, b, c, d, t) => { typed = t.toString(); });
      if (now || /^[(,[]/.test(typed) || /\($/.test(typed) || /[(]\)?;?$/.test(typed) && typed.length > 1) { clearTimeout(this.a); this.a = setTimeout(() => this.sign(), 40); }
      clearTimeout(this.b); if (v.state.field(refField).size) queueMicrotask(() => !this.gone && u.docChanged && v.dispatch({ effects: setRefs.of(Decoration.none) })); this.b = setTimeout(() => this.refs(pos), 320);
    }
    async sign() {
      const v = this.view, d = v.state.doc, pos = v.state.selection.main.head, r = await q('sign', v, pos); if (this.gone || !v.state.doc.eq(d) || v.state.selection.main.head !== pos) return; const old = v.state.field(signField); if (!r) return old && v.dispatch({ effects: setSign.of(null) });
      const same = old?.own && old.pos === r.at; v.dispatch({ effects: setSign.of({ pos: r.at, arg: r.arg, list: r.list, i: same ? old.i : r.best, own: same }) });
    }
    async refs(pos) {
      const v = this.view, d = v.state.doc; if (!v.hasFocus || !v.state.selection.main.empty) return; const near = /[\p{L}\p{N}_]/u.test(v.state.sliceDoc(Math.max(0, pos - 1), pos + 1)), r = near ? await q('find', v, pos) : null;
      if (!this.gone && v.state.doc.eq(d) && (r?.at.length || v.state.field(refField).size)) v.dispatch({ effects: setRefs.of(r?.at.length ? spans(r.at, 2, () => REF, d.length) : Decoration.none) });
    }
  });
  const go = v => { q('find', v, v.state.selection.main.head).then(r => { if (r?.home >= 0) v.dispatch({ selection: { anchor: r.home }, scrollIntoView: true }); else if (r?.name) say?.(`${r.name}: частина .NET, її коду тут немає.`); }); return true; };
  const rename = v => {
    const pos = v.state.selection.main.head, d = v.state.doc; q('find', v, pos).then(r => {
      if (!v.state.doc.eq(d)) return; if (!r?.at.length || r.home < 0) return say?.('Перейменувати можна те, що є у твоєму коді. Постав курсор на назву.');
      const input = Object.assign(document.createElement('input'), { value: r.name, spellcheck: false, autocapitalize: 'off' }); input.setAttribute('aria-label', 'Нова назва'); const shut = () => { v.dispatch({ effects: setAsk.of(null) }); v.focus(); };
      input.onkeydown = e => { e.stopPropagation(); if (e.key === 'Escape') { e.preventDefault(); shut(); } else if (e.key === 'Enter') { e.preventDefault(); const name = input.value.trim(); if (!/^[\p{L}_][\p{L}\p{N}_]*$/u.test(name)) return input.setAttribute('aria-invalid', 'true'); const changes = []; for (let i = 0; i < r.at.length; i += 2) changes.push({ from: r.at[i], to: r.at[i] + r.at[i + 1], insert: name }); v.dispatch({ changes, effects: setAsk.of(null) }); v.focus(); } };
      input.oninput = () => input.removeAttribute('aria-invalid'); const at = r.at.find((x, i) => i % 2 === 0 && x <= pos && x + r.at[i + 1] >= pos) ?? pos;
      v.dispatch({ effects: setAsk.of({ pos: at, above: false, create: () => ({ dom: el('rename', 'Нова назва ', input), mount() { input.focus(); input.select(); } }) }) });
    }); return true;
  };
  const format = async v => {
    const d = v.state.doc, r = await q('format', v, 0); if (!r || !v.state.doc.eq(d)) return; if (!r.text) return say?.('Спершу виправ помилки: зламаний код вирівняти не можна.');
    const old = d.toString(); if (old === r.text) return; const n = old.slice(0, v.state.selection.main.head).replace(/\s/g, '').length; let at = 0; for (let k = 0; k < n && at < r.text.length; at++) if (/\S/.test(r.text[at])) k++;
    v.dispatch({ changes: { from: 0, to: d.length, insert: r.text }, selection: { anchor: at }, scrollIntoView: true, userEvent: 'input.format' });
  };
  const hover = hoverTooltip(async (v, pos) => {
    const r = await q('info', v, pos); if (!r?.text) return null; const doc = await docOf(r.doc);
    return { pos: r.from, end: r.to, above: true, create: () => ({ dom: el('sign', el('sline', r.text), ...(doc ? [el('doc', doc)] : [])) }) };
  }, { hoverTime: 350 });
  const keys = Prec.high(keymap.of([
    { key: 'ArrowUp', run: v => turn(v, -1) }, { key: 'ArrowDown', run: v => turn(v, 1) }, { key: 'Escape', run: v => { if (completionStatus(v.state) || !v.state.field(signField)) return false; v.dispatch({ effects: setSign.of(null) }); return true; } },
    { key: 'Mod-Shift-Space', run: v => { v.plugin(live)?.sign(); return true; } }, { key: 'F12', run: go, preventDefault: true }, { key: 'F2', run: rename, preventDefault: true },
    { key: 'Mod-k Mod-d', run: v => (format(v), true), preventDefault: true }, { key: 'Shift-Alt-f', run: v => (format(v), true), preventDefault: true }, { key: 'Mod-k Mod-c', run: lineComment, preventDefault: true }, { key: 'Mod-k Mod-u', run: lineUncomment, preventDefault: true }, { key: 'Mod-d', run: copyLineDown, preventDefault: true },
  ]));
  return { extensions: [paintField, refField, signField, askField, live, hover, keys], format };
}
