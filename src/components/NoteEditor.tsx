import { useEffect, useRef, useState } from 'react'
import { EditorContent, useEditor, useEditorState, type Editor, type JSONContent } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import { TaskItem, TaskList } from '@tiptap/extension-list'
import { Placeholder } from '@tiptap/extensions'
import Highlight from '@tiptap/extension-highlight'
import {
  Bold, Code, Highlighter, Italic, Link2, List, ListChecks, ListOrdered, PenLine, Redo2, Strikethrough, TextQuote, Underline, Undo2,
} from 'lucide-react'
import { NoteLink } from './NoteLink'
import { DesenhoNode } from './Desenho'

export interface Note {
  title: string
  content: JSONContent
}

interface Props {
  initial: { title: string; content?: JSONContent }
  onChange(note: Note): void
}

const EXTENSIONS = [
  StarterKit.configure({
    heading: { levels: [2, 3] },
    link: { openOnClick: true, defaultProtocol: 'https', HTMLAttributes: { rel: 'noopener noreferrer', target: '_blank' } },
  }),
  TaskList,
  TaskItem.configure({
    nested: true,
    a11y: { checkboxLabel: (node) => `Concluir: ${node.textContent || 'tarefa vazia'}` },
  }),
  Highlight,
  DesenhoNode,
  Placeholder.configure({ placeholder: 'Comece a escrever…' }),
]

export function NoteEditor({ initial, onChange }: Props) {
  const [title, setTitle] = useState(initial.title)
  const note = useRef({ title: initial.title })
  const report = useRef(onChange)
  report.current = onChange

  const editor = useEditor({
    extensions: EXTENSIONS,
    content: initial.content?.type === 'doc' ? initial.content : '',
    editorProps: { attributes: { 'aria-label': 'Texto da página', class: 'nota-texto' } },
    onUpdate: ({ editor }) => report.current({ ...note.current, content: editor.getJSON() }),
  })

  // Página nova: começa pelo título.
  const titleBox = useRef<HTMLTextAreaElement>(null)
  useEffect(() => {
    if (!initial.title && initial.content?.type !== 'doc') titleBox.current?.focus()
  }, [initial])

  function rename(value: string) {
    const text = value.replace(/\n/g, ' ')
    setTitle(text)
    note.current.title = text
    report.current({ title: text, content: editor.getJSON() })
  }

  return (
    <>
      <Toolbar editor={editor} />
      <div className="nota-folha" onClick={(e) => e.target === e.currentTarget && editor.commands.focus('end')}>
        <textarea
          ref={titleBox}
          className="nota-titulo"
          value={title}
          onChange={(e) => rename(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== 'Enter' || e.nativeEvent.isComposing) return
            e.preventDefault()
            editor.commands.focus('start')
          }}
          rows={1}
          maxLength={200}
          placeholder="Título da página"
          aria-label="Título da página"
        />
        <EditorContent editor={editor} />
      </div>
    </>
  )
}

function Toolbar({ editor }: { editor: Editor }) {
  const [linking, setLinking] = useState(false)
  const on = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      block: e.isActive('heading', { level: 2 }) ? '2' : e.isActive('heading', { level: 3 }) ? '3' : '0',
      bold: e.isActive('bold'),
      italic: e.isActive('italic'),
      underline: e.isActive('underline'),
      strike: e.isActive('strike'),
      highlight: e.isActive('highlight'),
      bullet: e.isActive('bulletList'),
      ordered: e.isActive('orderedList'),
      task: e.isActive('taskList'),
      quote: e.isActive('blockquote'),
      code: e.isActive('codeBlock'),
      link: e.isActive('link'),
      undo: e.can().undo(),
      redo: e.can().redo(),
    }),
  })
  const chain = () => editor.chain().focus()

  const groups = [
    [
      { label: 'Negrito', icon: Bold, active: on.bold, run: () => chain().toggleBold().run() },
      { label: 'Itálico', icon: Italic, active: on.italic, run: () => chain().toggleItalic().run() },
      { label: 'Sublinhado', icon: Underline, active: on.underline, run: () => chain().toggleUnderline().run() },
      { label: 'Riscado', icon: Strikethrough, active: on.strike, run: () => chain().toggleStrike().run() },
      { label: 'Marca-texto', icon: Highlighter, active: on.highlight, run: () => chain().toggleHighlight().run() },
    ],
    [
      { label: 'Lista', icon: List, active: on.bullet, run: () => chain().toggleBulletList().run() },
      { label: 'Lista numerada', icon: ListOrdered, active: on.ordered, run: () => chain().toggleOrderedList().run() },
      { label: 'Lista de tarefas', icon: ListChecks, active: on.task, run: () => chain().toggleTaskList().run() },
    ],
    [
      { label: 'Link', icon: Link2, active: on.link, run: () => setLinking(true) },
      { label: 'Citação', icon: TextQuote, active: on.quote, run: () => chain().toggleBlockquote().run() },
      { label: 'Código', icon: Code, active: on.code, run: () => chain().toggleCodeBlock().run() },
      { label: 'Desenho à mão livre', icon: PenLine, run: () => chain().insertContent([{ type: 'desenho' }, { type: 'paragraph' }]).run() },
    ],
    [
      { label: 'Desfazer', icon: Undo2, off: !on.undo, run: () => chain().undo().run() },
      { label: 'Refazer', icon: Redo2, off: !on.redo, run: () => chain().redo().run() },
    ],
  ]

  return (
    <div className="nota-barra" role="toolbar" aria-label="Formatação">
      <select
        value={on.block}
        onChange={(e) => {
          const level = Number(e.target.value)
          if (level === 2 || level === 3) chain().setHeading({ level }).run()
          else chain().setParagraph().run()
        }}
        aria-label="Estilo do parágrafo"
      >
        <option value="0">Texto</option>
        <option value="2">Título</option>
        <option value="3">Subtítulo</option>
      </select>
      {groups.map((group, index) => (
        <div key={index}>
          {group.map(({ label, icon: Icon, run, ...item }) => (
            <button
              key={label}
              type="button"
              title={label}
              aria-label={label}
              aria-pressed={'active' in item ? item.active : undefined}
              disabled={'off' in item && item.off}
              // Mantém o cursor e a seleção no texto.
              onMouseDown={(e) => e.preventDefault()}
              onClick={run}
            >
              <Icon size={18} aria-hidden="true" />
            </button>
          ))}
        </div>
      ))}
      {linking && <NoteLink editor={editor} onClose={() => setLinking(false)} />}
    </div>
  )
}
