import { useState, useSyncExternalStore } from 'react'
import { ChevronLeft, ChevronRight, Moon, Plus } from 'lucide-react'
import { CollectionStatus } from '../components/CollectionStatus'
import { MonthGrid } from '../components/MonthGrid'
import { MoonIcon } from '../components/MoonIcon'
import { SessionEditor, type SessionDraft } from '../components/SessionEditor'
import { SessionList } from '../components/SessionList'
import { WeekGrid } from '../components/WeekGrid'
import { addDays, duration, fromDay, today, toDay, toMinutes, weekStart } from '../lib/date'
import { moonOn, moonPercent, nextPhase } from '../lib/moon'
import type { StudySession } from '../lib/types'
import { useMenus } from '../state/menus'
import { useSessions } from '../state/studyData'

type View = 'semana' | 'mes'
const VIEW_KEY = 'mu:calendario'
const MOON_KEY = 'mu:lua'

const wide = matchMedia('(min-width: 768px)')
const useWide = () =>
  useSyncExternalStore(
    (notify) => {
      wide.addEventListener('change', notify)
      return () => wide.removeEventListener('change', notify)
    },
    () => wide.matches,
  )

const total = (sessions: StudySession[]) =>
  sessions.reduce((sum, s) => sum + toMinutes(s.ends) - toMinutes(s.starts), 0)

const longDay = (day: string) =>
  fromDay(day).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })

/** Semanas completas que cobrem o mês. */
function monthDays(day: string) {
  const date = fromDay(day)
  const first = weekStart(toDay(new Date(date.getFullYear(), date.getMonth(), 1)))
  const last = toDay(new Date(date.getFullYear(), date.getMonth() + 1, 0))
  const days: string[] = []
  for (let d = first; d <= last || days.length % 7; d = addDays(d, 1)) days.push(d)
  return days
}

/** Próxima fase principal da lua, em uma linha. */
function NextPhase() {
  const next = nextPhase(new Date())
  const when = next.time.toLocaleString('pt-BR', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
  return (
    <p className="lua-proxima">
      Próxima fase: <b>{next.name}</b>, {when.replace('.', '')}
    </p>
  )
}

/** Calendário do universo: o planejamento de todos os estudos e cadernos em um lugar só. */
export function CalendarPage() {
  const { menus } = useMenus()
  const collection = useSessions()
  const isWide = useWide()
  const [view, setView] = useState<View>(() => (localStorage.getItem(VIEW_KEY) === 'mes' ? 'mes' : 'semana'))
  const [moon, setMoon] = useState(() => localStorage.getItem(MOON_KEY) !== 'off')
  const [day, setDay] = useState(today)
  const [study, setStudy] = useState('')
  const [draft, setDraft] = useState<SessionDraft | null>(null)

  function changeView(next: View) {
    setView(next)
    localStorage.setItem(VIEW_KEY, next)
  }

  function toggleMoon() {
    setMoon(!moon)
    localStorage.setItem(MOON_KEY, moon ? 'off' : 'on')
  }

  function move(direction: 1 | -1) {
    if (view === 'semana') return setDay(addDays(day, 7 * direction))
    const date = fromDay(day)
    setDay(toDay(new Date(date.getFullYear(), date.getMonth() + direction, 1)))
  }

  if (collection.status !== 'ready') return <CollectionStatus of={collection} name="seu calendário" />

  const month = day.slice(0, 7)
  const days = view === 'mes' ? monthDays(day) : Array.from({ length: 7 }, (_, i) => addDays(weekStart(day), i))
  const shown = collection.items.filter(
    (s) => days.includes(s.day) && (!study || (study === 'geral' ? !s.menu_id : s.menu_id === study)),
  )
  const counted = view === 'mes' ? shown.filter((s) => s.day.startsWith(month)) : shown
  const open = (value: SessionDraft) =>
    setDraft(value.id ? value : { menu_id: study && study !== 'geral' ? study : null, ...value })

  const from = fromDay(days[0])
  const to = fromDay(days[days.length - 1])
  const range = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' })
  const heading =
    view === 'mes'
      ? fromDay(day).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })
      : range.formatRange(from, to)

  const agenda = (date: string) => {
    const list = shown.filter((s) => s.day === date)
    const phase = moon ? moonOn(date) : null
    return (
      <section key={date} className={date === today() ? 'dia hoje' : 'dia'}>
        <header>
          <div>
            <h3>{longDay(date)}</h3>
            {phase && (
              <p className="lua-dia">
                <MoonIcon cycle={phase.cycle} size={16} />
                <span>
                  {phase.name} · {moonPercent(phase.light)}
                  {phase.time && ` · ${phase.time.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`}
                </span>
              </p>
            )}
          </div>
          <button
            type="button"
            className="botao-icone"
            onClick={() => open({ day: date })}
            aria-label={`Adicionar horário em ${longDay(date)}`}
          >
            <Plus size={20} />
          </button>
        </header>
        {list.length > 0 ? (
          <SessionList sessions={list} onEdit={open} />
        ) : (
          view === 'mes' && <p className="dica">Nada planejado para este dia.</p>
        )}
      </section>
    )
  }

  return (
    <div className="pagina calendario">
      <header className="pagina-topo">
        <div>
          <h1>Calendário</h1>
          <p>O planejamento de todos os seus estudos.</p>
        </div>
        <button
          type="button"
          className="botao principal"
          onClick={() => open({ day: view === 'semana' && !days.includes(today()) ? days[0] : view === 'semana' ? today() : day })}
        >
          <Plus size={18} /> Novo horário
        </button>
      </header>

      <div className="calendario-barra">
        <div className="calendario-navegar">
          <button type="button" className="botao-icone" onClick={() => move(-1)} aria-label={view === 'mes' ? 'Mês anterior' : 'Semana anterior'}>
            <ChevronLeft size={22} />
          </button>
          <button type="button" className="botao-icone" onClick={() => move(1)} aria-label={view === 'mes' ? 'Próximo mês' : 'Próxima semana'}>
            <ChevronRight size={22} />
          </button>
          <h2 aria-live="polite">{heading}</h2>
        </div>
        <button type="button" className="botao" onClick={() => setDay(today())}>
          Hoje
        </button>
        <div className="segmentos" role="radiogroup" aria-label="Período">
          {(['semana', 'mes'] as const).map((id) => (
            <label key={id}>
              <input type="radio" name="periodo" checked={view === id} onChange={() => changeView(id)} />
              {id === 'mes' ? 'Mês' : 'Semana'}
            </label>
          ))}
        </div>
      </div>

      <div className="calendario-resumo">
        <p>
          <b>{duration(total(counted))}</b> planejadas, <b>{duration(total(counted.filter((s) => s.done)))}</b> concluídas
        </p>
        <div className="calendario-opcoes">
          <button type="button" className="botao" aria-pressed={moon} onClick={toggleMoon}>
            <Moon size={18} /> Lua
          </button>
          {menus.length > 0 && (
            <select value={study} onChange={(e) => setStudy(e.target.value)} aria-label="Mostrar">
              <option value="">Todos os estudos</option>
              {menus.map((menu) => (
                <option key={menu.id} value={menu.id}>
                  {menu.name}
                </option>
              ))}
              <option value="geral">Geral</option>
            </select>
          )}
        </div>
      </div>
      {moon && <NextPhase />}

      {view === 'mes' ? (
        <>
          <MonthGrid days={days} month={month} selected={day} sessions={shown} moon={moon} onSelect={setDay} />
          {agenda(day)}
        </>
      ) : isWide ? (
        <WeekGrid days={days} sessions={shown} moon={moon} onOpen={open} />
      ) : (
        <div className="dias-lista">{days.map(agenda)}</div>
      )}

      {draft && <SessionEditor draft={draft} onClose={() => setDraft(null)} />}
    </div>
  )
}
