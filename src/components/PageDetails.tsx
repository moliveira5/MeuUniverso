import { useState, type FormEvent } from 'react'
import type { Notebook, NotePage } from '../lib/types'
import { useNotebooks } from '../state/studyData'
import { DeleteZone } from './DeleteZone'
import { Dialog } from './Dialog'
import { DialogFooter } from './DialogFooter'
import { useDialogAction } from './useDialogAction'

interface Props {
  page: NotePage
  notebook: Notebook
  onMove(target: Notebook): Promise<void>
  onDelete(): Promise<void>
  onClose(): void
}

export function PageDetails({ page, notebook, onMove, onDelete, onClose }: Props) {
  const { items } = useNotebooks()
  const [target, setTarget] = useState(notebook.id)
  const { busy, error, run } = useDialogAction(onClose)
  const options = items.filter((n) => n.menu_id === notebook.menu_id)

  function submit(event: FormEvent) {
    event.preventDefault()
    const chosen = options.find((n) => n.id === target)
    if (!chosen || chosen.id === notebook.id) onClose()
    else void run('save', () => onMove(chosen))
  }

  return (
    <Dialog title="Opções da página" onClose={onClose}>
      <form className="dialogo-form" onSubmit={submit}>
        <div className="dialogo-corpo">
          <label className="campo">
            <span>Caderno</span>
            <select value={target} onChange={(e) => setTarget(e.target.value)}>
              {options.map((n) => (
                <option key={n.id} value={n.id}>
                  {n.title}
                </option>
              ))}
            </select>
          </label>
          <DeleteZone
            action="Excluir página"
            question={`Excluir “${page.title || 'Sem título'}”?`}
            keep="Manter página"
            busy={busy}
            onDelete={() => void run('remove', onDelete)}
          />
        </div>
        <DialogFooter error={error} busy={busy} submit="Salvar" onCancel={onClose} />
      </form>
    </Dialog>
  )
}
