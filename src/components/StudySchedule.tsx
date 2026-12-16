import { useState } from 'react'
import { CalendarDays, Plus } from 'lucide-react'
import { Link } from 'react-router-dom'
import { today } from '../lib/date'
import { useSessions } from '../state/studyData'
import { CollectionStatus } from './CollectionStatus'
import { SessionEditor, type SessionDraft } from './SessionEditor'
import { SessionList } from './SessionList'

const SHOWN = 5

/** Próximos horários de um estudo, vindos do calendário do universo. */
export function StudySchedule({ menuId }: { menuId: string }) {
  const collection = useSessions()
  const [draft, setDraft] = useState<SessionDraft | null>(null)
  if (collection.status !== 'ready') return <CollectionStatus of={collection} name="seus horários" />

  const next = collection.items.filter((s) => s.menu_id === menuId && s.day >= today())
  return (
    <section className="proximos">
      <div className="barra-acoes entre">
        <h2>Próximos horários</h2>
        <button type="button" className="botao" onClick={() => setDraft({ menu_id: menuId })}>
          <Plus size={18} /> Novo horário
        </button>
      </div>
      {next.length ? (
        <SessionList sessions={next.slice(0, SHOWN)} onEdit={setDraft} withDay />
      ) : (
        <p className="dica">Nenhum horário planejado para este estudo.</p>
      )}
      <Link to="/calendario" className="ver-calendario">
        <CalendarDays size={18} /> {next.length > SHOWN ? `Ver os ${next.length} no calendário` : 'Abrir o calendário'}
      </Link>
      {draft && <SessionEditor draft={draft} onClose={() => setDraft(null)} />}
    </section>
  )
}
