/** The code editor, apart so that only the playground loads it. */
import { basicSetup, EditorView } from 'codemirror'
import { keymap } from '@codemirror/view'
import { indentWithTab } from '@codemirror/commands'
import { javascript } from '@codemirror/lang-javascript'
import { syntaxHighlighting } from '@codemirror/language'
import { classHighlighter } from '@lezer/highlight'

export function createEditor(parent: HTMLElement, doc: string, onEdit: (source: string) => void): EditorView {
  return new EditorView({
    parent,
    doc,
    extensions: [
      basicSetup,
      // Escape, then Tab, leaves the editor.
      keymap.of([indentWithTab]),
      javascript({ typescript: true }),
      // Classes, not colours: playground.css has those, for light and dark.
      syntaxHighlighting(classHighlighter),
      EditorView.contentAttributes.of({ 'aria-label': 'Code' }),
      EditorView.updateListener.of((u) => {
        if (u.docChanged) onEdit(u.state.doc.toString())
      }),
    ],
  })
}
