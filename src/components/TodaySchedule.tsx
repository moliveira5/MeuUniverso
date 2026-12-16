import { useState } from 'react'
import { CalendarDays } from 'lucide-react'
import { Link } from 'react-router-dom'
import { today } from '../lib/date'
import type { StudySession } from '../lib/types'
import { useSessions } from '../state/studyData'
import { SessionEditor } from './SessionEditor'
import { SessionList } from './SessionList'

/** O que está planejado para hoje, na tela inicial. */
export function TodaySchedule() {
  const { items, status } = useSessions()
  const [editing, setEditing] = useState<StudySession | null>(null)
  if (status !== 'ready') return null

  const list = items.filter((s) => s.day === today())
  return (
    <section className="hoje-inicio">
      <div className="barra-acoes entre">
        <h2>Hoje</h2>
        <Link to="/calendario" className="ver-calendario">
          <CalendarDays size={18} /> {list.length ? 'Abrir o calendário' : 'Planejar no calendário'}
        </Link>
      </div>
      {list.length ? (
        <SessionList sessions={list} onEdit={setEditing} />
      ) : (
        <p className="dica">Nada planejado para hoje.</p>
      )}
      {editing && <SessionEditor draft={editing} onClose={() => setEditing(null)} />}
    </section>
  )
}
