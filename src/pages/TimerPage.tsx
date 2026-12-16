import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Pause, Play, Square, Trash2 } from 'lucide-react'
import { CollectionStatus } from '../components/CollectionStatus'
import { NoStudies } from '../components/NoStudies'
import { Planet } from '../components/Planet'
import { StudySelect } from '../components/StudySelect'
import { addDays, duration, shortDate, toDay, toMinutes, today, weekStart } from '../lib/date'
import type { StudyLog } from '../lib/types'
import { useMenus } from '../state/menus'
import { useLogs, useSessions } from '../state/studyData'
import { clock, useTick, useTimer } from '../state/timer'

const minutesOf = (seconds: number) => Math.round(seconds / 60)

/** Cronômetro de estudo: mede o tempo real e compara com o que estava planejado na semana. */
export function TimerPage() {
  const { menus } = useMenus()
  const timer = useTimer()
  const logs = useLogs()
  const { items: sessions } = useSessions()
  const [params] = useSearchParams()
  const [chosen, setChosen] = useState(params.get('estudo') ?? '')
  // null = não está concluindo; número = minutos propostos para salvar
  const [saving, setSaving] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  useTick(timer.running)

  if (menus.length === 0) {
    return (
      <div className="pagina estreita">
        <header className="pagina-topo">
          <h1>Cronômetro</h1>
        </header>
        <NoStudies what="O tempo estudado é guardado dentro de um estudo." />
      </div>
    )
  }
  if (logs.status !== 'ready') {
    return (
      <div className="pagina estreita">
        <CollectionStatus of={logs} name="o tempo estudado" />
      </div>
    )
  }

  const active = timer.active
  const menuId = active?.menuId ?? (menus.some((m) => m.id === chosen) ? chosen : menus[0].id)
  const menu = menus.find((m) => m.id === menuId)
  const ms = timer.elapsed()

  // Semana de domingo a sábado.
  const first = weekStart(today())
  const week = Array.from({ length: 7 }, (_, i) => addDays(first, i))
  const planned = (id: string) =>
    sessions
      .filter((s) => s.menu_id === id && week.includes(s.day))
      .reduce((sum, s) => sum + toMinutes(s.ends) - toMinutes(s.starts), 0)
  const studied = (id: string) => logs.items.filter((l) => l.menu_id === id && week.includes(l.day)).reduce((sum, l) => sum + l.seconds, 0)
  const rows = menus
    .map((m) => ({ menu: m, planned: planned(m.id), studied: studied(m.id) }))
    .filter((r) => r.planned > 0 || r.studied > 0)
  const todaySeconds = logs.items.filter((l) => l.day === today()).reduce((sum, l) => sum + l.seconds, 0)
  const recent = [...logs.items].sort((a, b) => Date.parse(b.started_at) - Date.parse(a.started_at)).slice(0, 8)

  function conclude() {
    timer.pause()
    setError('')
    setSaving(Math.max(1, Math.round(timer.elapsed() / 60_000)))
  }

  async function save() {
    if (saving === null) return
    setBusy(true)
    setError('')
    try {
      await timer.finish(saving * 60)
      setSaving(null)
    } catch {
      setError('Não foi possível salvar. Verifique a conexão e tente de novo.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="pagina estreita">
      <header className="pagina-topo">
        <div>
          <h1>Cronômetro</h1>
          <p>
            {todaySeconds > 0 ? `Hoje você estudou ${duration(minutesOf(todaySeconds))}.` : 'Meça o tempo que você realmente estuda.'}
          </p>
        </div>
      </header>

      <section className="cronometro" aria-label="Cronômetro">
        {menu && (
          <p className="cronometro-estudo">
            <Planet icon={menu.icon} color={menu.color} size={28} /> {menu.name}
          </p>
        )}
        <output className="cronometro-tempo" aria-live="off">
          {clock(ms)}
        </output>

        {!active && (
          <>
            <StudySelect value={menuId} onChange={setChosen} />
            <button type="button" className="botao principal" onClick={() => timer.start(menuId)}>
              <Play size={18} /> Começar a estudar
            </button>
          </>
        )}

        {active && saving === null && (
          <div className="acoes">
            {timer.running ? (
              <button type="button" className="botao" onClick={timer.pause}>
                <Pause size={18} /> Pausar
              </button>
            ) : (
              <button type="button" className="botao principal" onClick={timer.resume}>
                <Play size={18} /> Retomar
              </button>
            )}
            <button type="button" className="botao principal" onClick={conclude}>
              <Square size={18} /> Concluir
            </button>
          </div>
        )}

        {active && saving !== null && (
          <form
            className="cronometro-salvar"
            onSubmit={(e) => {
              e.preventDefault()
              void save()
            }}
          >
            <label className="campo">
              <span>Minutos a registrar</span>
              <input type="number" min={1} max={1440} value={saving} onChange={(e) => setSaving(Math.max(1, Math.min(1440, Number(e.target.value) || 1)))} />
            </label>
            <p className="dica">Ajuste se esqueceu o cronômetro ligado ou desligado.</p>
            {error && (
              <p className="erro" role="alert">
                {error}
              </p>
            )}
            <div className="acoes">
              <button type="submit" className="botao principal" disabled={busy}>
                Salvar
              </button>
              <button type="button" className="botao" onClick={() => setSaving(null)} disabled={busy}>
                Voltar
              </button>
              <button type="button" className="botao texto-perigo" onClick={() => { timer.discard(); setSaving(null) }} disabled={busy}>
                Descartar
              </button>
            </div>
          </form>
        )}
        {active && !menu && <p className="erro">O estudo deste cronômetro não existe mais. Descarte-o para começar outro.</p>}
      </section>

      <section className="bloco">
        <h2>Esta semana</h2>
        {rows.length === 0 ? (
          <p className="dica">Ainda não há tempo estudado nem horários planejados nesta semana.</p>
        ) : (
          <ul className="semana-tempo">
            {rows.map(({ menu: m, planned: p, studied: s }) => (
              <li key={m.id}>
                <span className="semana-nome">
                  <Planet icon={m.icon} color={m.color} size={24} /> {m.name}
                </span>
                <span className="semana-valores">
                  {duration(minutesOf(s))} {p > 0 ? `de ${duration(p)} planejados` : 'sem horário planejado'}
                </span>
                {p > 0 && <progress value={Math.min(minutesOf(s) / p, 1)} max={1} aria-label={`Progresso de ${m.name} na semana`} />}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="bloco">
        <h2>Últimos registros</h2>
        {recent.length === 0 ? (
          <p className="dica">Os tempos salvos aparecem aqui.</p>
        ) : (
          <ul className="registros">
            {recent.map((log) => (
              <LogRow key={log.id} log={log} name={menus.find((m) => m.id === log.menu_id)?.name ?? 'Estudo'} onRemove={() => logs.remove(log.id)} />
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}

function LogRow({ log, name, onRemove }: { log: StudyLog; name: string; onRemove(): Promise<void> }) {
  const [confirming, setConfirming] = useState(false)
  const [failed, setFailed] = useState(false)
  return (
    <li>
      <span>
        <strong>{duration(minutesOf(log.seconds))}</strong> · {name}
        <small>{shortDate(new Date(`${toDay(new Date(log.started_at))}T00:00`))}</small>
      </span>
      {confirming ? (
        <span className="acoes">
          <button type="button" className="botao perigo" onClick={() => onRemove().catch(() => setFailed(true))}>
            Remover
          </button>
          <button type="button" className="botao" onClick={() => setConfirming(false)}>
            Manter
          </button>
        </span>
      ) : (
        <button type="button" className="botao-icone" onClick={() => setConfirming(true)} aria-label={`Remover registro de ${duration(minutesOf(log.seconds))} em ${name}`}>
          <Trash2 size={18} />
        </button>
      )}
      {failed && <p className="erro">Não foi possível remover.</p>}
    </li>
  )
}
