import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import type { Notebook } from '../lib/types'
import { useNotebooks, usePages, useSessions } from '../state/studyData'
import { DeleteZone } from './DeleteZone'
import { Dialog } from './Dialog'
import { DialogFooter } from './DialogFooter'
import { StudySelect } from './StudySelect'
import { useDialogAction } from './useDialogAction'

interface Props {
  notebook: Notebook | null
  menuId: string
  onClose(): void
}

export function NotebookEditor({ notebook, menuId, onClose }: Props) {
  const { save, remove } = useNotebooks()
  const pages = usePages()
  const sessions = useSessions()
  const navigate = useNavigate()
  const [title, setTitle] = useState(notebook?.title ?? '')
  const [study, setStudy] = useState(notebook?.menu_id ?? menuId)
  const { busy, error, setError, run } = useDialogAction(onClose)
  const count = pages.items.filter((p) => p.notebook_id === notebook?.id).length

  function submit(event: FormEvent) {
    event.preventDefault()
    const name = title.trim()
    if (!name) {
      setError('Dê um nome ao caderno.')
      return
    }
    void run('save', async () => {
      const id = notebook?.id ?? crypto.randomUUID()
      const now = new Date().toISOString()
      await save({ id, menu_id: study, title: name, created_at: notebook?.created_at ?? now })
      if (!notebook) {
        // Todo caderno novo já abre com uma página pronta para escrever.
        const page = crypto.randomUUID()
        await pages.save({ id: page, notebook_id: id, title: '', position: 0, created_at: now, updated_at: now })
        navigate(`/m/${study}/cadernos/${id}/${page}`)
      } else if (study !== notebook.menu_id) {
        navigate(`/m/${study}/cadernos/${id}`, { replace: true })
      }
    })
  }

  return (
    <Dialog title={notebook ? 'Opções do caderno' : 'Novo caderno'} onClose={onClose}>
      <form className="dialogo-form" onSubmit={submit} noValidate>
        <div className="dialogo-corpo">
          <label className="campo">
            <span>Nome</span>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={120}
              placeholder="Ex.: Gramática"
              data-foco={notebook ? undefined : true}
              required
            />
          </label>
          {notebook && <StudySelect value={study} onChange={setStudy} />}
          {notebook && (
            <DeleteZone
              action="Excluir caderno"
              question={`Excluir “${notebook.title}”${count ? ` com ${count} ${count === 1 ? 'página' : 'páginas'}` : ''}?`}
              keep="Manter caderno"
              busy={busy}
              onDelete={() =>
                void run('remove', async () => {
                  // Os horários continuam no calendário, só deixam de apontar para o caderno.
                  const linked = sessions.items.filter((s) => s.notebook_id === notebook.id)
                  if (linked.length) await sessions.save(...linked.map((s) => ({ ...s, notebook_id: null })))
                  await remove(notebook.id)
                  navigate(`/m/${notebook.menu_id}/cadernos`, { replace: true })
                  await pages.drop((p) => p.notebook_id === notebook.id)
                })
              }
            />
          )}
        </div>
        <DialogFooter error={error} busy={busy} submit={notebook ? 'Salvar' : 'Criar caderno'} onCancel={onClose} />
      </form>
    </Dialog>
  )
}
