import { useState, type FormEvent } from 'react'
import type { MindMap } from '../lib/types'
import { DeleteZone } from './DeleteZone'
import { Dialog } from './Dialog'
import { DialogFooter } from './DialogFooter'
import { StudySelect } from './StudySelect'
import { useDialogAction } from './useDialogAction'

interface Props {
  map: MindMap
  onMove(menuId: string): Promise<void>
  onDelete(): Promise<void>
  onClose(): void
}

export function MapDetails({ map, onMove, onDelete, onClose }: Props) {
  const [study, setStudy] = useState(map.menu_id)
  const { busy, error, run } = useDialogAction(onClose)

  function submit(event: FormEvent) {
    event.preventDefault()
    if (study === map.menu_id) onClose()
    else void run('save', () => onMove(study))
  }

  return (
    <Dialog title="Opções do mapa" onClose={onClose}>
      <form className="dialogo-form" onSubmit={submit}>
        <div className="dialogo-corpo">
          <p className="dica">O nome do mapa é o texto do tópico central.</p>
          <StudySelect value={study} onChange={setStudy} />
          <DeleteZone
            action="Excluir mapa"
            question={`Excluir “${map.title}” com todos os tópicos?`}
            keep="Manter mapa"
            busy={busy}
            onDelete={() => void run('remove', onDelete)}
          />
        </div>
        <DialogFooter error={error} busy={busy} submit="Salvar" onCancel={onClose} />
      </form>
    </Dialog>
  )
}
