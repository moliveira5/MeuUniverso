import { useState } from 'react'
import { Check, ChevronDown, Minus, Pencil, Plus, Target } from 'lucide-react'
import { shortDate, today } from '../lib/date'
import { progressOf } from '../lib/topics'
import type { Goal } from '../lib/types'
import { useGoals } from '../state/studyData'
import { useSynced } from '../state/useSynced'
import { CollectionStatus } from './CollectionStatus'
import { GoalEditor } from './GoalEditor'
import { TopicList } from './TopicList'

function dueText(goal: Goal) {
  if (!goal.due) return ''
  const date = shortDate(new Date(`${goal.due}T00:00`))
  if (goal.done >= goal.target) return `Prazo: ${date}`
  if (goal.due === today()) return 'Vence hoje'
  return goal.due < today() ? `Atrasada desde ${date}` : `Até ${date}`
}

/** Metas com progresso. */
export function StudyGoals({ menuId }: { menuId: string }) {
  const collection = useGoals()
  const { saveGoal } = useSynced()
  // undefined = fechado, null = nova meta
  const [editing, setEditing] = useState<Goal | null | undefined>(undefined)
  const [error, setError] = useState('')
  // Metas abertas ou fechadas pela pessoa; sem escolha, só a primeira pendente fica aberta.
  const [opened, setOpened] = useState<Record<string, boolean>>({})
  if (collection.status !== 'ready') return <CollectionStatus of={collection} name="suas metas" />

  const goals = collection.items.filter((g) => g.menu_id === menuId)

  const current = goals.find((g) => g.topics.length && g.done < g.target)?.id

  async function update(goal: Goal) {
    setError('')
    try {
      await saveGoal(goal)
    } catch {
      setError('O progresso não foi salvo. Verifique a conexão e tente de novo.')
    }
  }

  const step = (goal: Goal, amount: number) =>
    update({ ...goal, done: Math.min(goal.target, Math.max(0, goal.done + amount)) })

  function toggle(goal: Goal, index: number) {
    // Continua aberta mesmo ao concluir, para dar para desmarcar.
    setOpened((map) => ({ ...map, [goal.id]: true }))
    void update({ ...goal, ...progressOf(goal.topics.map((t, i) => (i === index ? { ...t, done: !t.done } : t))) })
  }

  const add = (
    <button type="button" className="botao principal" onClick={() => setEditing(null)}>
      <Plus size={18} /> Nova meta
    </button>
  )

  return (
    <>
      {goals.length ? (
        <>
          <div className="barra-acoes entre">
            <h2>Metas</h2>
            {add}
          </div>
          {error && (
            <p className="erro" role="alert">
              {error}
            </p>
          )}
          <ul className="metas">
            {goals.map((goal) => {
              const complete = goal.done >= goal.target
              const due = dueText(goal)
              const hasTopics = goal.topics.length > 0
              const open = hasTopics && (opened[goal.id] ?? goal.id === current)
              return (
                <li key={goal.id} className={`${complete ? 'concluida' : ''} ${hasTopics ? 'com-topicos' : ''}`}>
                  <div className="meta-texto">
                    <strong>{goal.title}</strong>
                    {due && <small className={due.startsWith('Atrasada') ? 'erro' : undefined}>{due}</small>}
                  </div>
                  <p className="meta-conta">
                    {complete && <Check size={18} aria-label="Concluída:" />}
                    <b>
                      {goal.done}/{goal.target}
                    </b>{' '}
                    {goal.unit}
                  </p>
                  <progress value={goal.done} max={goal.target} aria-label={`Progresso de ${goal.title}`} />
                  <div className="meta-botoes">
                    {!hasTopics && (
                      <>
                    <button
                      type="button"
                      className="botao-icone"
                      onClick={() => void step(goal, -1)}
                      disabled={goal.done === 0}
                      aria-label={`Diminuir ${goal.title}`}
                    >
                      <Minus size={18} />
                    </button>
                    <button
                      type="button"
                      className="botao-icone mais"
                      onClick={() => void step(goal, 1)}
                      disabled={complete}
                      aria-label={`Avançar ${goal.title}`}
                    >
                      <Plus size={18} />
                    </button>
                      </>
                    )}
                    <button type="button" className="botao-icone" onClick={() => setEditing(goal)} aria-label={`Editar ${goal.title}`}>
                      <Pencil size={18} />
                    </button>
                  </div>
                  {hasTopics && (
                    <button
                      type="button"
                      className="meta-abrir"
                      aria-expanded={open}
                      aria-label={`${open ? 'Ocultar' : 'Ver'} tópicos de ${goal.title}`}
                      onClick={() => setOpened((map) => ({ ...map, [goal.id]: !open }))}
                    >
                      <ChevronDown size={18} aria-hidden="true" /> {open ? 'Ocultar tópicos' : 'Ver tópicos'}
                    </button>
                  )}
                  {open && <TopicList topics={goal.topics} onToggle={(index) => toggle(goal, index)} />}
                </li>
              )
            })}
          </ul>
        </>
      ) : (
        <section className="vazio">
          <Target size={40} strokeWidth={1.5} aria-hidden="true" />
          <h2>Nenhuma meta neste estudo</h2>
          <p>Defina uma quantidade e acompanhe o avanço, como 10/30 exercícios, ou liste os tópicos e marque um a um.</p>
          {add}
        </section>
      )}
      {editing !== undefined && <GoalEditor goal={editing} menuId={menuId} onClose={() => setEditing(undefined)} />}
    </>
  )
}
