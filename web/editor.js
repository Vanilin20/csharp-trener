import { EditorState, Compartment } from '@codemirror/state';
import { EditorView, keymap, lineNumbers, highlightActiveLine, highlightActiveLineGutter, drawSelection, highlightSpecialChars } from '@codemirror/view';
import { defaultKeymap, history, historyKeymap, indentMore, indentLess, insertNewlineAndIndent } from '@codemirror/commands';
import { StreamLanguage, indentUnit, bracketMatching, syntaxHighlighting, HighlightStyle, indentOnInput } from '@codemirror/language';
import { csharp } from '@codemirror/legacy-modes/mode/clike';
import { closeBrackets, closeBracketsKeymap, autocompletion, completionKeymap, completeAnyWord } from '@codemirror/autocomplete';
import { setDiagnostics, lintGutter } from '@codemirror/lint';
import { tags as t } from '@lezer/highlight';

const colors = HighlightStyle.define([
  { tag: [t.keyword, t.modifier, t.controlKeyword, t.atom, t.bool, t.null], color: 'var(--c-key)' },
  { tag: [t.typeName, t.className, t.standard(t.variableName), t.standard(t.typeName)], color: 'var(--c-type)' },
  { tag: [t.string, t.character, t.special(t.string)], color: 'var(--c-str)' },
  { tag: t.number, color: 'var(--c-num)' },
  { tag: t.comment, color: 'var(--c-com)', fontStyle: 'italic' },
  { tag: [t.meta, t.processingInstruction], color: 'var(--c-com)' },
  { tag: [t.function(t.variableName), t.definition(t.variableName)], color: 'var(--c-fn)' },
]);
const theme = EditorView.theme({
  '&': { height: '100%', backgroundColor: 'transparent', color: 'var(--ink)', fontSize: 'var(--code-size)' },
  '.cm-scroller': { fontFamily: 'var(--mono)', lineHeight: '1.55', overflow: 'auto' },
  '.cm-content': { padding: '12px 0', caretColor: 'var(--accent)' },
  '.cm-gutters': { backgroundColor: 'transparent', color: 'var(--faint)', border: 'none' },
  '.cm-activeLine': { backgroundColor: 'var(--line-bg)' }, '.cm-activeLineGutter': { backgroundColor: 'transparent', color: 'var(--ink)' },
  '&.cm-focused': { outline: 'none' }, '.cm-cursor': { borderLeftColor: 'var(--accent)', borderLeftWidth: '2px' },
  '.cm-selectionBackground, &.cm-focused .cm-selectionBackground': { backgroundColor: 'var(--sel) !important' },
  '.cm-matchingBracket, &.cm-focused .cm-matchingBracket': { backgroundColor: 'var(--sel)', color: 'inherit' },
  '.cm-tooltip': { backgroundColor: 'var(--card)', border: '1px solid var(--edge)', color: 'var(--ink)', borderRadius: '8px', overflow: 'hidden' },
  '.cm-tooltip-autocomplete ul li[aria-selected]': { backgroundColor: 'var(--sel)', color: 'var(--ink)' },
});

export function createEditor(parent, { doc = '', readOnly = false, onChange, onRun } = {}) {
  const view = new EditorView({
    parent,
    state: EditorState.create({
      doc,
      extensions: [
        lineNumbers(), highlightSpecialChars(), history(), drawSelection(), indentOnInput(), bracketMatching(),
        StreamLanguage.define(csharp), syntaxHighlighting(colors), theme, indentUnit.of('    '), EditorState.tabSize.of(4),
        EditorState.readOnly.of(readOnly), EditorView.editable.of(!readOnly),
        EditorView.contentAttributes.of({ 'aria-label': readOnly ? 'Код' : 'Редактор коду', autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false' }),
        ...(readOnly ? [EditorView.lineWrapping] : [
          highlightActiveLine(), highlightActiveLineGutter(), closeBrackets(), lintGutter(),
          autocompletion({ override: [completeAnyWord], activateOnTyping: true }),
          keymap.of([
            { key: 'Mod-Enter', run: () => (onRun?.(), true), preventDefault: true },
            { key: 'Tab', run: v => v.state.selection.ranges.some(r => !r.empty) ? indentMore(v) : (v.dispatch(v.state.replaceSelection('    ')), true), shift: indentLess },
            ...closeBracketsKeymap, ...completionKeymap, ...historyKeymap, ...defaultKeymap,
          ]),
          EditorView.updateListener.of(u => { if (u.docChanged) onChange?.(u.state.doc.toString()); }),
        ]),
      ],
    }),
  });
  return {
    view, get text() { return view.state.doc.toString(); },
    set text(s) { view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: s } }); },
    focus() { view.focus(); },
    type(s) {
      if (s === '⏎') return void insertNewlineAndIndent(view);
      const pairs = { '{': '}', '(': ')', '[': ']', '"': '"' }; const { from, to } = view.state.selection.main;
      const ins = s === '⇥' ? '    ' : s, close = pairs[s] || '';
      view.dispatch({ changes: { from, to, insert: ins + close }, selection: { anchor: from + ins.length }, scrollIntoView: true }); view.focus();
    },
    goto(line) { const l = view.state.doc.line(Math.min(Math.max(1, line), view.state.doc.lines)); view.dispatch({ selection: { anchor: l.from }, scrollIntoView: true }); view.focus(); },
    marks(problems) {
      const d = problems.filter(p => p.line > 0).map(p => { const l = view.state.doc.line(Math.min(p.line, view.state.doc.lines)); return { from: l.from, to: Math.max(l.to, l.from), severity: 'error', message: p.text }; });
      view.dispatch(setDiagnostics(view.state, d));
    },
    destroy() { view.destroy(); },
  };
}
