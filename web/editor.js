import { EditorState, Prec } from '@codemirror/state';
import { EditorView, keymap, lineNumbers, highlightActiveLine, highlightActiveLineGutter, drawSelection, tooltips, placeholder } from '@codemirror/view';
import { defaultKeymap, history, historyKeymap, indentMore, indentLess } from '@codemirror/commands';
import { StreamLanguage, indentUnit, bracketMatching, syntaxHighlighting, HighlightStyle, indentOnInput } from '@codemirror/language';
import { csharp } from '@codemirror/legacy-modes/mode/clike';
import { closeBrackets, closeBracketsKeymap, autocompletion, completionKeymap, completionStatus, acceptCompletion, selectedCompletion, closeCompletion, insertCompletionText, hasNextSnippetField, nextSnippetField, prevSnippetField } from '@codemirror/autocomplete';
import { search, searchKeymap } from '@codemirror/search';
import { linter, setDiagnostics, forceLinting } from '@codemirror/lint';
import { tags as t } from '@lezer/highlight';
import { smart, paint, snippets, addUsing, docOf } from './smart.js';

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
export function createEditor(parent, { doc = '', hint = '', ask, say, onChange, onRun, onCheck, onProblems } = {}) {
  const words = c => {
    const w = c.matchBefore(/[A-Za-z_]\w*/); if (!w || w.text.length < 2 && !c.explicit) return null;
    const own = new Set(c.state.doc.toString().match(/\b[A-Za-z_]\w+\b/g)); own.delete(w.text); return { from: w.from, options: [...new Set([...WORDS, ...own])].map(label => ({ label })), validFor: /^\w*$/ };
  };
  const complete = async c => {
    if (!c.explicit && !/[\w.]/.test(c.state.sliceDoc(c.pos - 1, c.pos))) return null;
    const r = await ask('complete', { code: c.state.doc.toString(), pos: c.pos }); if (!r) return words(c); if (c.aborted) return null;
    const snips = r.open ? snippets(c.state.sliceDoc(r.from, c.pos)) : [], own = new Set(snips.map(s => s.label)); if (!r.list.length && !snips.length) return null;
    const options = r.list.filter(x => !own.has(x.label)).map((x, i) => ({
      label: x.label, detail: x.detail, type: x.kind, boost: 50 - i, commitCharacters: x.kind === 'keyword' ? undefined : ['.', '('], info: x.doc ? async () => { const text = await docOf(x.doc); if (!text) return null; const n = document.createElement('div'); n.textContent = text; return n; } : undefined,
      apply: x.using ? (v, _, from, to) => { const u = addUsing(v, x.using), tr = insertCompletionText(v.state, x.label, from, to); v.dispatch(u ? { changes: [u, { from, to, insert: x.label }], selection: { anchor: from + u.insert.length + x.label.length }, userEvent: 'input.complete' } : tr); } : undefined,
    }));
    return { from: r.from, options: [...snips, ...options], validFor: r.full && !r.open ? /^\w*$/ : undefined };
  };
  const show = (d, list) => list.filter(p => p.line > 0).map(p => ({ ...range(d, p), severity: p.warn ? 'warning' : 'error', message: p.text, actions: p.using?.map(ns => ({ name: `using ${ns};`, apply: v => use(v, ns) })) }));
  const use = (v, ns) => { const u = addUsing(v, ns); if (u) v.dispatch({ changes: u, userEvent: 'input' }); }; let last = [];
  const fix = v => { const n = v.state.doc.lineAt(v.state.selection.main.head).number, p = last.find(p => p.using && p.line === n) || last.find(p => p.using); if (p) use(v, p.using[0]); else say?.('Тут немає що виправити одним натиском.'); return true; };
  const brain = smart(ask, { say });
  const take = v => completionStatus(v.state) === 'active' && acceptCompletion(v);
  const enter = v => { const c = completionStatus(v.state) === 'active' && selectedCompletion(v.state); if (c && c.type !== 'snippet' && v.state.sliceDoc(0, v.state.selection.main.head).endsWith(c.label)) closeCompletion(v); return false; }; // слово вже дописане: Enter це новий рядок
  const expand = v => { // cw і Tab швидше, ніж з'явиться список
    const s = v.state.selection.main, word = s.empty && /(?:^|[\s;{}])([a-z]+)$/.exec(v.state.sliceDoc(v.state.doc.lineAt(s.head).from, s.head))?.[1], snip = word && snippets(word).find(x => x.label === word);
    if (snip) snip.apply(v, snip, s.head - word.length, s.head); return !!snip;
  };
  const tab = v => { if (take(v) || expand(v)) return true; if (hasNextSnippetField(v.state)) return nextSnippetField(v); if (v.state.selection.ranges.some(r => !r.empty)) return indentMore(v); v.dispatch(v.state.replaceSelection('    ')); return true; };
  const view = new EditorView({
    parent,
    state: EditorState.create({
      doc,
      extensions: [
        Prec.highest(keymap.of([
          { key: 'Tab', run: tab, shift: v => prevSnippetField(v) || indentLess(v) }, { key: 'Enter', run: enter }, { key: 'Mod-.', run: fix, preventDefault: true }, { key: 'Mod-Enter', run: () => (onCheck?.(), true), preventDefault: true }, { key: 'F5', run: () => (onRun?.(), true), preventDefault: true }, { key: 'Mod-F5', run: () => (onRun?.(), true), preventDefault: true }])),
        lineNumbers(), history(), drawSelection(), indentOnInput(), bracketMatching(), closeBrackets(), highlightActiveLine(), highlightActiveLineGutter(), placeholder(hint),
        StreamLanguage.define(csharp), syntaxHighlighting(colors), brain.extensions, search({ top: true }), EditorState.phrases.of({ Find: 'Знайти', Replace: 'Замінити', next: 'далі', previous: 'назад', all: 'усі', 'match case': 'як у зразку', 'by word': 'цілі слова', regexp: 'regex', replace: 'замінити', 'replace all': 'замінити всі', close: 'закрити' }), indentUnit.of('    '), EditorState.tabSize.of(4), tooltips({ parent: document.body }),
        EditorView.contentAttributes.of({ 'aria-label': 'Редактор коду', autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false' }),
        autocompletion({ override: [complete], icons: true, interactionDelay: 0, activateOnTypingDelay: 60 }),
        linter(async v => { const d = v.state.doc, r = await ask('check', { code: d.toString() }); if (!r) return []; if (v.state.doc.eq(d)) { last = r.problems; paint(v, r.paint); onProblems?.(r.problems); } return show(d, r.problems); }, { delay: 350 }),
        keymap.of([...closeBracketsKeymap, ...completionKeymap, ...searchKeymap, ...historyKeymap, ...defaultKeymap]),
        EditorView.updateListener.of(u => {
          if (u.docChanged) onChange?.(u.state.doc.toString());
          if (u.transactions.some(t => t.isUserEvent('input.complete') || t.isUserEvent('input.format'))) queueMicrotask(() => { if (!view?.dom.isConnected) return; view.dispatch(setDiagnostics(view.state, [])); forceLinting(view); }); // старе підкреслення не розтягується на вставлене
        }),
      ],
    }),
  });
  return {
    view, get text() { return view.state.doc.toString(); },
    set text(s) { view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: s } }); },
    focus() { view.focus(); }, format() { return brain.format(view); }, use(ns) { use(view, ns); view.focus(); },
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
