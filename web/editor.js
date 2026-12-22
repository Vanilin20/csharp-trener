import { EditorState, Prec } from '@codemirror/state';
import { EditorView, keymap, lineNumbers, highlightActiveLine, highlightActiveLineGutter, drawSelection, tooltips, placeholder } from '@codemirror/view';
import { defaultKeymap, history, historyKeymap, indentMore, indentLess } from '@codemirror/commands';
import { StreamLanguage, indentUnit, bracketMatching, syntaxHighlighting, HighlightStyle, indentOnInput } from '@codemirror/language';
import { csharp } from '@codemirror/legacy-modes/mode/clike';
import { closeBrackets, closeBracketsKeymap, autocompletion, completionKeymap, completionStatus, acceptCompletion } from '@codemirror/autocomplete';
import { linter, setDiagnostics } from '@codemirror/lint';
import { tags as t } from '@lezer/highlight';

const colors = HighlightStyle.define([
  { tag: [t.keyword, t.modifier, t.controlKeyword, t.atom, t.bool, t.null, t.standard(t.variableName), t.standard(t.typeName), t.typeName], color: 'var(--kw)' },
  { tag: [t.string, t.character, t.special(t.string)], color: 'var(--str)' }, { tag: t.number, color: 'var(--num)' }, { tag: [t.comment, t.meta], color: 'var(--rem,var(--com))' },
]);
// Поки компілятор ще вантажиться, підказуємо слова мови й те, що вже є в коді.
const WORDS = 'Console Math List Dictionary int string double bool char var void if else while for foreach in do switch case break continue return new true false null class public private static using try catch'.split(' ');

/** Місце помилки в тексті. «Бракує ;» не має довжини, тому підкреслюється останнє слово перед ним. */
function range(doc, p) {
  const l = doc.line(Math.min(Math.max(1, p.line), doc.lines)), e = doc.line(Math.min(Math.max(p.line, p.endLine || p.line), doc.lines));
  let from = Math.min(l.to, l.from + Math.max(0, p.col - 1)), to = Math.min(e.to, e.from + Math.max(0, (p.endCol || p.col) - 1));
  if (to <= from) { const w = l.text.slice(0, from - l.from).match(/(\w+\W*|.)$/); to = from; if (w) from -= w[0].length; else to = Math.min(l.to, from + 1); }
  return { from, to };
}

/** ask(kind, data) питає компілятор: 'check' → problems, 'complete' → { from, full, list }; null, якщо він ще не готовий. */
export function createEditor(parent, { doc = '', hint = '', ask, onChange, onRun, onCheck, onProblems } = {}) {
  const words = c => {
    const w = c.matchBefore(/[A-Za-z_]\w*/); if (!w || w.text.length < 2 && !c.explicit) return null;
    const own = new Set(c.state.doc.toString().match(/\b[A-Za-z_]\w+\b/g)); own.delete(w.text); return { from: w.from, options: [...new Set([...WORDS, ...own])].map(label => ({ label })), validFor: /^\w*$/ };
  };
  const complete = async c => {
    if (!c.explicit && !/[\w.]/.test(c.state.sliceDoc(c.pos - 1, c.pos))) return null;
    const r = await ask('complete', { code: c.state.doc.toString(), pos: c.pos }); if (!r) return words(c); if (c.aborted || !r.list.length) return null;
    return { from: r.from, options: r.list.map((x, i) => ({ label: x.label, detail: x.detail, boost: 50 - i })), validFor: r.full ? /^\w*$/ : undefined };
  };
  const show = (d, list) => list.filter(p => p.line > 0).map(p => ({ ...range(d, p), severity: p.warn ? 'warning' : 'error', message: p.text }));
  const take = v => completionStatus(v.state) === 'active' && acceptCompletion(v);
  const tab = v => { if (take(v)) return true; if (v.state.selection.ranges.some(r => !r.empty)) return indentMore(v); v.dispatch(v.state.replaceSelection('    ')); return true; };
  const view = new EditorView({
    parent,
    state: EditorState.create({
      doc,
      extensions: [
        Prec.highest(keymap.of([
          { key: 'Tab', run: tab, shift: indentLess }, { key: 'Mod-Enter', run: () => (onCheck?.(), true), preventDefault: true }, { key: 'F5', run: () => (onRun?.(), true), preventDefault: true }])),
        lineNumbers(), history(), drawSelection(), indentOnInput(), bracketMatching(), closeBrackets(), highlightActiveLine(), highlightActiveLineGutter(), placeholder(hint),
        StreamLanguage.define(csharp), syntaxHighlighting(colors), indentUnit.of('    '), EditorState.tabSize.of(4), tooltips({ parent: document.body }),
        EditorView.contentAttributes.of({ 'aria-label': 'Редактор коду', autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false' }),
        autocompletion({ override: [complete], icons: false, interactionDelay: 0, activateOnTypingDelay: 60 }),
        linter(async v => { const d = v.state.doc, r = await ask('check', { code: d.toString() }); if (!r) return []; if (v.state.doc.eq(d)) onProblems?.(r.problems); return show(d, r.problems); }, { delay: 350 }),
        keymap.of([...closeBracketsKeymap, ...completionKeymap, ...historyKeymap, ...defaultKeymap]),
        EditorView.updateListener.of(u => { if (u.docChanged) onChange?.(u.state.doc.toString()); }),
      ],
    }),
  });
  return {
    view, get text() { return view.state.doc.toString(); },
    set text(s) { view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: s } }); },
    focus() { view.focus(); },
    /** Кнопки символів на телефоні. */
    type(s) {
      if (s === 'Tab') { tab(view); return view.focus(); }
      const close = { '{': '}', '(': ')', '[': ']', '"': '"' }[s] || '', { from, to } = view.state.selection.main;
      view.dispatch({ changes: { from, to, insert: s + close }, selection: { anchor: from + s.length }, scrollIntoView: true, userEvent: 'input.type' }); view.focus();
    },
    /** Курсор одразу там, де писати: у першому порожньому рядку між дужками. */
    home() { const s = view.state.doc.toString(), m = s.match(/\{\n([ \t]*)\n[ \t]*\}/); if (!m) return; const at = m.index + 2 + m[1].length, pad = m[1] ? '' : '    '; view.dispatch({ changes: { from: at, insert: pad }, selection: { anchor: at + pad.length } }); },
    goto(p) { const r = range(view.state.doc, p); view.dispatch({ selection: { anchor: r.to }, scrollIntoView: true }); view.focus(); },
    marks(problems) { view.dispatch(setDiagnostics(view.state, show(view.state.doc, problems))); },
    destroy() { view.destroy(); },
  };
}
