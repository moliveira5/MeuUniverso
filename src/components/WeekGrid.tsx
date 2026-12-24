import { useLayoutEffect, useRef, type CSSProperties, type MouseEvent } from 'react'
import { Check } from 'lucide-react'
import { fromDay, today, toMinutes, toTime } from '../lib/date'
import type { StudySession } from '../lib/types'
import { useSessionInfo } from '../state/useSessionInfo'
import { MoonMark } from './MoonIcon'
import type { SessionDraft } from './SessionEditor'

const HOUR = 52
const STEP = 30

interface Placed {
  session: StudySession
  lane: number
  lanes: number
}

/** Coloca lado a lado os horários que coincidem. */
function place(sessions: StudySession[]): Placed[] {
  const result: Placed[] = []
  let group: Placed[] = []
  let ends: string[] = []
  const close = () => {
    for (const item of group) item.lanes = ends.length
    result.push(...group)
    group = []
    ends = []
  }
  for (const session of sessions) {
    if (ends.length && ends.every((end) => end <= session.starts)) close()
    const free = ends.findIndex((end) => end <= session.starts)
    const lane = free < 0 ? ends.length : free
    ends[lane] = session.ends
    group.push({ session, lane, lanes: 1 })
  }
  close()
  return result
}

interface Props {
  days: string[]
  sessions: StudySession[]
  moon: boolean
  onOpen(draft: SessionDraft): void
}

/** Semana em grade de horas, para telas largas. */
export function WeekGrid({ days, sessions, moon, onOpen }: Props) {
  const info = useSessionInfo()
  const first = Math.min(6, ...sessions.map((s) => Math.floor(toMinutes(s.starts) / 60)))
  const hours = Array.from({ length: 24 - first }, (_, i) => first + i)
  const now = new Date()
  const top = (minutes: number) => ((minutes - first * 60) / 60) * HOUR

  // Ao trocar de semana, abre na altura do primeiro horário; sem horários, às 8h.
  const box = useRef<HTMLDivElement>(null)
  const earliest = sessions.length ? Math.min(...sessions.map((s) => toMinutes(s.starts))) - 60 : 8 * 60
  useLayoutEffect(() => {
    box.current?.scrollTo(0, top(earliest))
  }, [days[0]])

  function add(event: MouseEvent<HTMLDivElement>, day: string) {
    if (event.target !== event.currentTarget) return
    const y = event.clientY - event.currentTarget.getBoundingClientRect().top
    const minutes = first * 60 + Math.floor(((y / HOUR) * 60) / STEP) * STEP
    onOpen({ day, starts: toTime(minutes), ends: toTime(minutes + 60) })
  }

  return (
    <div ref={box} className="semana" style={{ '--hora': `${HOUR}px` } as CSSProperties}>
      <div className="semana-dias">
        <span />
        {days.map((day) => {
          const date = fromDay(day)
          return (
            <button
              key={day}
              type="button"
              className={day === today() ? 'hoje' : undefined}
              onClick={() => onOpen({ day })}
              aria-label={`Adicionar horário em ${date.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })}`}
            >
              {date.toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', '')}
              <b>{date.getDate()}</b>
              {moon && <MoonMark day={day} size={14} />}
            </button>
          )
        })}
      </div>
      <div className="semana-grade" style={{ height: hours.length * HOUR }}>
        <div className="semana-horas" aria-hidden="true">
          {hours.map((hour) => (
            <span key={hour}>{hour}h</span>
          ))}
        </div>
        {days.map((day) => (
          <div key={day} className={day === today() ? 'coluna hoje' : 'coluna'} onClick={(e) => add(e, day)}>
            {day === today() && now.getHours() >= first && (
              <i className="agora" style={{ top: top(now.getHours() * 60 + now.getMinutes()) }} />
            )}
            {place(sessions.filter((s) => s.day === day)).map(({ session, lane, lanes }) => {
              const { name, color } = info(session)
              const from = toMinutes(session.starts)
              const height = Math.max(24, top(toMinutes(session.ends)) - top(from) - 2)
              return (
                <button
                  key={session.id}
                  type="button"
                  className={`evento${session.done ? ' feito' : ''}${height < 60 ? ' curto' : ''}`}
                  onClick={() => onOpen(session)}
                  title={`${name}, ${session.starts}–${session.ends}`}
                  style={
                    {
                      '--cor': color,
                      top: top(from) + 1,
                      height,
                      left: `calc(${(lane / lanes) * 100}% + 2px)`,
                      width: `calc(${100 / lanes}% - 4px)`,
                    } as CSSProperties
                  }
                >
                  <strong>
                    {session.done && <Check size={13} strokeWidth={3} aria-label="Concluído:" />}
                    {name}
                  </strong>
                  {height >= 44 && (
                    <span>
                      {session.starts}
                      <i>–{session.ends}</i>
                    </span>
                  )}
                </button>
              )
            })}
          </div>
        ))}
      </div>
    </div>
  )
}
