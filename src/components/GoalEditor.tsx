import { useState, type FormEvent } from 'react'
import type { Goal } from '../lib/types'
import { useGoals } from '../state/studyData'
import { DeleteZone } from './DeleteZone'
import { Dialog } from './Dialog'
import { DialogFooter } from './DialogFooter'
import { StudySelect } from './StudySelect'
import { useDialogAction } from './useDialogAction'

interface Props {
  goal: Goal | null
  menuId: string
  onClose(): void
}

const whole = (text: string) => (/^\d+$/.test(text.trim()) ? Number(text) : NaN)

export function GoalEditor({ goal, menuId, onClose }: Props) {
  const { save, remove } = useGoals()
  const [title, setTitle] = useState(goal?.title ?? '')
  const [target, setTarget] = useState(String(goal?.target ?? ''))
  const [done, setDone] = useState(String(goal?.done ?? 0))
  const [unit, setUnit] = useState(goal?.unit ?? 'tópicos')
  const [due, setDue] = useState(goal?.due ?? '')
  const [study, setStudy] = useState(goal?.menu_id ?? menuId)
  const { busy, error, setError, run } = useDialogAction(onClose)

  function submit(event: FormEvent) {
    event.preventDefault()
    const total = whole(target)
    const current = whole(done)
    if (!title.trim()) return setError('Dê um nome à meta.')
    if (!(total >= 1 && total <= 9999)) return setError('A quantidade precisa ser um número de 1 a 9999.')
    if (!(current >= 0 && current <= total)) return setError(`O que já foi feito precisa ficar entre 0 e ${total}.`)
    void run('save', () =>
      save({
        id: goal?.id ?? crypto.randomUUID(),
        menu_id: study,
        title: title.trim(),
        unit: unit.trim(),
        target: total,
        done: current,
        due: due || null,
        created_at: goal?.created_at ?? new Date().toISOString(),
      }),
    )
  }

  return (
    <Dialog title={goal ? 'Editar meta' : 'Nova meta'} onClose={onClose}>
      <form className="dialogo-form" onSubmit={submit} noValidate>
        <div className="dialogo-corpo">
          <label className="campo">
            <span>Meta</span>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={120}
              placeholder="Ex.: Terminar o módulo 1"
              data-foco={goal ? undefined : true}
              required
            />
          </label>
          <div className="campos-lado">
            <label className="campo">
              <span>Já feito</span>
              <input inputMode="numeric" value={done} onChange={(e) => setDone(e.target.value)} maxLength={4} />
            </label>
            <label className="campo">
              <span>Total</span>
              <input
                inputMode="numeric"
                value={target}
                onChange={(e) => setTarget(e.target.value)}
                maxLength={4}
                placeholder="5"
                required
              />
            </label>
            <label className="campo">
              <span>O que contar</span>
              <input
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                maxLength={30}
                placeholder="tópicos, aulas…"
                list="unidades"
              />
            </label>
            <datalist id="unidades">
              {['tópicos', 'capítulos', 'aulas', 'exercícios', 'páginas', 'horas'].map((value) => (
                <option key={value} value={value} />
              ))}
            </datalist>
          </div>
          <label className="campo">
            <span>Prazo (opcional)</span>
            <input type="date" value={due} onChange={(e) => setDue(e.target.value)} />
          </label>
          {goal && <StudySelect value={study} onChange={setStudy} />}
          {goal && (
            <DeleteZone
              action="Excluir meta"
              question={`Excluir “${goal.title}”?`}
              keep="Manter meta"
              busy={busy}
              onDelete={() => void run('remove', () => remove(goal.id))}
            />
          )}
        </div>
        <DialogFooter error={error} busy={busy} submit={goal ? 'Salvar' : 'Criar meta'} onCancel={onClose} />
      </form>
    </Dialog>
  )
}
