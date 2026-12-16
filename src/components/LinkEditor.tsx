import { useState, type FormEvent } from 'react'
import type { LinkItem } from '../lib/types'
import { hostOf, parseUrl } from '../lib/url'
import { useMenus } from '../state/menus'
import { useLinks } from '../state/studyData'
import { DeleteZone } from './DeleteZone'
import { Dialog } from './Dialog'
import { DialogFooter } from './DialogFooter'
import { StudySelect } from './StudySelect'
import { useDialogAction } from './useDialogAction'

interface Props {
  link: LinkItem | null
  /** Estudo já escolhido ao criar o link dentro dele. */
  menuId?: string
  onClose(): void
}

export function LinkEditor({ link, menuId, onClose }: Props) {
  const { menus } = useMenus()
  const { save, remove } = useLinks()
  const [url, setUrl] = useState(link?.url ?? '')
  const [title, setTitle] = useState(link?.title ?? '')
  const [note, setNote] = useState(link?.note ?? '')
  const [study, setStudy] = useState(link?.menu_id ?? menuId ?? menus[0]?.id ?? '')
  const { busy, error, setError, run } = useDialogAction(onClose)

  function submit(event: FormEvent) {
    event.preventDefault()
    const address = parseUrl(url)
    if (!address) {
      setError('Digite um endereço válido, como exemplo.com.')
      return
    }
    void run('save', () =>
      save({
        id: link?.id ?? crypto.randomUUID(),
        menu_id: study,
        url: address,
        title: title.trim() || hostOf(address),
        note: note.trim(),
        created_at: link?.created_at ?? new Date().toISOString(),
      }),
    )
  }

  return (
    <Dialog title={link ? 'Editar link' : 'Novo link'} onClose={onClose}>
      <form className="dialogo-form" onSubmit={submit} noValidate>
        <div className="dialogo-corpo">
          <label className="campo">
            <span>Endereço</span>
            <input
              type="url"
              inputMode="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              maxLength={2000}
              placeholder="https://"
              autoCapitalize="none"
              spellCheck={false}
              data-foco={link ? undefined : true}
              required
            />
          </label>
          <label className="campo">
            <span>Título (opcional)</span>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={200}
              placeholder="Se ficar vazio, usamos o nome do site"
            />
          </label>
          <StudySelect value={study} onChange={setStudy} />
          <label className="campo">
            <span>Observação (opcional)</span>
            <textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} rows={3} />
          </label>
          {link && (
            <DeleteZone
              action="Excluir link"
              question={`Excluir “${link.title}”?`}
              keep="Manter link"
              busy={busy}
              onDelete={() => void run('remove', () => remove(link.id))}
            />
          )}
        </div>
        <DialogFooter error={error} busy={busy} submit={link ? 'Salvar' : 'Salvar link'} onCancel={onClose} />
      </form>
    </Dialog>
  )
}
