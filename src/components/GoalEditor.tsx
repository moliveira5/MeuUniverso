import { useState, type FormEvent } from 'react'
import { X } from 'lucide-react'
import { MAX_TOPICS, MAX_TOPIC_TEXT, progressOf, withDay, withIds } from '../lib/topics'
import type { Goal } from '../lib/types'
import { useGoals } from '../state/studyData'
import { useSynced } from '../state/useSynced'
import { DateField } from './DateField'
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
  const { remove } = useGoals()
  const { saveGoal: save } = useSynced()
  const [title, setTitle] = useState(goal?.title ?? '')
  const [target, setTarget] = useState(String(goal?.target ?? ''))
  const [done, setDone] = useState(String(goal?.done ?? 0))
  const [unit, setUnit] = useState(goal?.unit ?? 'tópicos')
  const [topics, setTopics] = useState(goal?.topics ?? [])
  const [newTopic, setNewTopic] = useState('')
  const [due, setDue] = useState(goal?.due ?? '')
  const [study, setStudy] = useState(goal?.menu_id ?? menuId)
  const { busy, error, setError, run } = useDialogAction(onClose)

  /** Acrescenta o que está digitado; no mesmo assunto do último tópico. */
  function withTyped() {
    const text = newTopic.trim()
    if (!text || topics.length >= MAX_TOPICS) return topics
    return [...topics, { text, group: topics[topics.length - 1]?.group ?? '', done: false }]
  }

  function addTopic() {
    setTopics(withTyped())
    setNewTopic('')
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    const list = withIds(withTyped()).map((t) => ({ ...t, text: t.text.trim() })).filter((t) => t.text)
    const fromList = list.length ? progressOf(list) : null
    const total = fromList?.target ?? whole(target)
    const current = fromList?.done ?? whole(done)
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
        topics: list,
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
          {topics.length === 0 && (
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
          )}
          <fieldset className="campo editar-topicos">
            <legend>Tópicos{topics.length ? '' : ' (opcional)'}</legend>
            {topics.length === 0 && <p className="dica">Liste o que estudar e marque um a um. O total passa a ser contado pela lista.</p>}
            {topics.map((topic, index) => (
              <div key={index} className="editar-topico">
                {topic.group && topic.group !== topics[index - 1]?.group && <small>{topic.group}</small>}
                <input
                  value={topic.text}
                  maxLength={MAX_TOPIC_TEXT}
                  onChange={(e) => setTopics(topics.map((t, i) => (i === index ? { ...t, text: e.target.value } : t)))}
                  aria-label={`Tópico ${index + 1}`}
                />
                <DateField
                  value={topic.day ?? ''}
                  onChange={(day) => setTopics(topics.map((t, i) => (i === index ? withDay(t, day) : t)))}
                  label={`Data do tópico ${index + 1}`}
                />
                <button
                  type="button"
                  className="botao-icone"
                  onClick={() => setTopics(topics.filter((_, i) => i !== index))}
                  aria-label={`Remover o tópico ${index + 1}`}
                >
                  <X size={18} />
                </button>
              </div>
            ))}
            {topics.length < MAX_TOPICS && (
              <div className="editar-topico">
                <input
                  value={newTopic}
                  maxLength={MAX_TOPIC_TEXT}
                  placeholder="Novo tópico"
                  aria-label="Novo tópico"
                  onChange={(e) => setNewTopic(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key !== 'Enter') return
                    e.preventDefault()
                    addTopic()
                  }}
                />
                <button type="button" className="botao" onClick={addTopic} disabled={!newTopic.trim()}>
                  Adicionar
                </button>
              </div>
            )}
          </fieldset>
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
