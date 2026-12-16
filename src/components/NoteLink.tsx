import { useState, type FormEvent } from 'react'
import type { Editor } from '@tiptap/react'
import { hostOf, parseUrl } from '../lib/url'
import { Dialog } from './Dialog'
import { DialogFooter } from './DialogFooter'

/** Cria, troca ou remove o link do texto selecionado. */
export function NoteLink({ editor, onClose }: { editor: Editor; onClose(): void }) {
  const current = (editor.getAttributes('link').href as string | undefined) ?? ''
  const [url, setUrl] = useState(current)
  const [error, setError] = useState('')

  function submit(event: FormEvent) {
    event.preventDefault()
    const href = parseUrl(url)
    if (!href) {
      setError('Digite um endereço válido, como exemplo.com.')
      return
    }
    onClose()
    const chain = editor.chain().focus()
    if (current || !editor.state.selection.empty) {
      chain.extendMarkRange('link').setLink({ href }).run()
    } else {
      // Sem texto selecionado, o nome do site vira o texto do link.
      const { $from } = editor.state.selection
      const glued = /\S$/.test($from.parent.textBetween(0, $from.parentOffset, undefined, ' '))
      chain
        .insertContent([
          ...(glued ? [{ type: 'text', text: ' ' }] : []),
          { type: 'text', text: hostOf(href), marks: [{ type: 'link', attrs: { href } }] },
          { type: 'text', text: ' ' },
        ])
        .run()
    }
  }

  return (
    <Dialog title={current ? 'Editar link' : 'Adicionar link'} onClose={onClose}>
      <form className="dialogo-form" onSubmit={submit} noValidate>
        <div className="dialogo-corpo">
          <label className="campo">
            <span>Endereço</span>
            <input
              type="url"
              inputMode="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://"
              autoCapitalize="none"
              spellCheck={false}
              data-foco
            />
          </label>
          {current && (
            <button
              type="button"
              className="botao texto-perigo a-esquerda"
              onClick={() => {
                onClose()
                editor.chain().focus().extendMarkRange('link').unsetLink().run()
              }}
            >
              Remover link
            </button>
          )}
        </div>
        <DialogFooter error={error} busy={false} submit="Aplicar" onCancel={onClose} />
      </form>
    </Dialog>
  )
}
