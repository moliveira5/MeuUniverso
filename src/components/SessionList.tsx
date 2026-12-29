import { useState, type CSSProperties } from 'react'
import { Check, NotebookPen } from 'lucide-react'
import { Link } from 'react-router-dom'
import { fromDay, today } from '../lib/date'
import type { StudySession } from '../lib/types'
import { useSynced } from '../state/useSynced'
import { useSessionInfo } from '../state/useSessionInfo'

interface Props {
  sessions: StudySession[]
  onEdit(session: StudySession): void
  /** Mostra o dia em cada linha, para listas com vários dias. */
  withDay?: boolean
}

function dayLabel(day: string) {
  if (day === today()) return 'Hoje'
  return fromDay(day).toLocaleDateString('pt-BR', { weekday: 'short', day: 'numeric', month: 'short' })
}

/** Horários em lista, com a marcação de concluído. */
export function SessionList({ sessions, onEdit, withDay }: Props) {
  const { saveSessions } = useSynced()
  const info = useSessionInfo()
  const [error, setError] = useState('')

  async function toggle(session: StudySession) {
    setError('')
    try {
      await saveSessions({ ...session, done: !session.done })
    } catch {
      setError('A mudança não foi salva. Verifique a conexão e tente de novo.')
    }
  }

  return (
    <>
      {error && (
        <p className="erro" role="alert">
          {error}
        </p>
      )}
      <ul className="horarios">
        {sessions.map((session) => {
          const { name, study, notebook, color } = info(session)
          const details = [withDay && dayLabel(session.day), name !== study && study].filter(Boolean).join(', ')
          return (
            <li key={session.id} className={session.done ? 'feito' : undefined} style={{ '--cor': color } as CSSProperties}>
              <button
                type="button"
                className="marcar"
                aria-pressed={session.done}
                onClick={() => void toggle(session)}
                aria-label={`Concluir ${name}, ${session.starts}`}
                title={session.done ? 'Marcar como não concluído' : 'Marcar como concluído'}
              >
                <span>{session.done && <Check size={16} strokeWidth={3} />}</span>
              </button>
              <button type="button" className="horario" onClick={() => onEdit(session)}>
                <time>
                  {session.starts}–{session.ends}
                </time>
                <span>
                  <strong>{name}</strong>
                  {details && <small>{details}</small>}
                </span>
              </button>
              {notebook && (
                <Link
                  to={`/m/${notebook.menu_id}/cadernos/${notebook.id}`}
                  className="botao-icone"
                  aria-label={`Abrir o caderno ${notebook.title}`}
                  title={`Abrir o caderno ${notebook.title}`}
                >
                  <NotebookPen size={18} />
                </Link>
              )}
            </li>
          )
        })}
      </ul>
    </>
  )
}
