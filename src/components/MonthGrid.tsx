import type { CSSProperties } from 'react'
import { fromDay, today } from '../lib/date'
import { moonOn } from '../lib/moon'
import type { StudySession } from '../lib/types'
import { useSessionInfo } from '../state/useSessionInfo'
import { MoonMark } from './MoonIcon'

const SHOWN = 3
const NAMES = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']

interface Props {
  days: string[]
  month: string
  selected: string
  moon: boolean
  sessions: StudySession[]
  onSelect(day: string): void
}

/** Mês inteiro. Tocar em um dia mostra os horários dele logo abaixo. */
export function MonthGrid({ days, month, selected, sessions, moon, onSelect }: Props) {
  const info = useSessionInfo()
  return (
    <div className="mes">
      {NAMES.map((name) => (
        <span key={name} className="mes-nome" aria-hidden="true">
          {name}
        </span>
      ))}
      {days.map((day) => {
        const list = sessions.filter((s) => s.day === day)
        const date = fromDay(day)
        const label = date.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })
        const classes = [day === today() && 'hoje', day.slice(0, 7) !== month && 'fora'].filter(Boolean).join(' ')
        return (
          <button
            key={day}
            type="button"
            className={classes || undefined}
            aria-pressed={day === selected}
            aria-label={`${label}, ${list.length === 1 ? '1 horário' : `${list.length} horários`}${moon ? `, ${moonOn(day).name}` : ''}`}
            onClick={() => onSelect(day)}
          >
            <div className="mes-topo">
              <b>{date.getDate()}</b>
              {moon && <MoonMark day={day} size={15} />}
            </div>
            {list.slice(0, SHOWN).map((session) => {
              const { name, color } = info(session)
              return (
                <span key={session.id} className={session.done ? 'feito' : undefined} style={{ '--cor': color } as CSSProperties}>
                  <em>
                    {session.starts} {name}
                  </em>
                </span>
              )
            })}
            {list.length > SHOWN && <small>+{list.length - SHOWN}</small>}
          </button>
        )
      })}
    </div>
  )
}
