import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { useMenus } from '../state/menus'
import { useMaps } from '../state/studyData'
import { Dialog } from './Dialog'
import { DialogFooter } from './DialogFooter'
import { StudySelect } from './StudySelect'
import { useDialogAction } from './useDialogAction'

export function NewMap({ menuId, onClose }: { menuId?: string; onClose(): void }) {
  const { menus } = useMenus()
  const { save } = useMaps()
  const navigate = useNavigate()
  const [title, setTitle] = useState('')
  const [study, setStudy] = useState(menuId ?? menus[0]?.id ?? '')
  const { busy, error, setError, run } = useDialogAction(onClose)

  function submit(event: FormEvent) {
    event.preventDefault()
    const topic = title.trim()
    if (!topic) {
      setError('Digite o tema central do mapa.')
      return
    }
    void run('save', async () => {
      const id = crypto.randomUUID()
      const now = new Date().toISOString()
      const data = { nodeData: { id: crypto.randomUUID(), topic, children: [] } }
      await save({ id, menu_id: study, title: topic, data, created_at: now, updated_at: now })
      navigate(`/m/${study}/mapas/${id}`)
    })
  }

  return (
    <Dialog title="Novo mapa mental" onClose={onClose}>
      <form className="dialogo-form" onSubmit={submit} noValidate>
        <div className="dialogo-corpo">
          <label className="campo">
            <span>Tema central</span>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={200}
              placeholder="Ex.: Tempos verbais"
              data-foco
              required
            />
          </label>
          <StudySelect value={study} onChange={setStudy} />
        </div>
        <DialogFooter error={error} busy={busy} submit="Criar mapa" onCancel={onClose} />
      </form>
    </Dialog>
  )
}
