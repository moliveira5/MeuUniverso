import { useState, type FormEvent } from 'react'
import { addDays, daysBetween, duration, fromDay, shortDate, today, toMinutes, toTime } from '../lib/date'
import type { StudySession } from '../lib/types'
import { useGoals, useNotebooks, useSessions } from '../state/studyData'
import { useSynced } from '../state/useSynced'
import { useSessionInfo } from '../state/useSessionInfo'
import { DeleteZone } from './DeleteZone'
import { Dialog } from './Dialog'
import { DialogFooter } from './DialogFooter'
import { StudySelect } from './StudySelect'
import { useDialogAction } from './useDialogAction'

/** O que já vem preenchido. Com "id", edita um horário que existe. */
export type SessionDraft = Partial<StudySession>

const WEEKDAYS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado']
const VALID_DAY = /^\d{4}-\d{2}-\d{2}$/
const weekdayOf = (day: string) => fromDay(day).getDay()

export function SessionEditor({ draft, onClose }: { draft: SessionDraft; onClose(): void }) {
  const { items, remove } = useSessions()
  const { items: goals } = useGoals()
  const { saveSessions: save } = useSynced()
  const { items: notebooks } = useNotebooks()
  const info = useSessionInfo()
  const existing = items.find((s) => s.id === draft.id)
  const start = existing ?? draft

  const [title, setTitle] = useState(start.title ?? '')
  const [study, setStudy] = useState(start.menu_id ?? '')
  const [notebook, setNotebook] = useState(start.notebook_id ?? '')
  const [day, setDay] = useState(start.day ?? today())
  const [starts, setStarts] = useState(start.starts ?? '19:00')
  const [ends, setEnds] = useState(start.ends ?? toTime(toMinutes(start.starts ?? '19:00') + 60))
  const [note, setNote] = useState(start.note ?? '')
  const [done, setDone] = useState(start.done ?? false)
  const [repeat, setRepeat] = useState(false)
  const [weekdays, setWeekdays] = useState<number[]>([])
  const [until, setUntil] = useState(() => addDays(start.day ?? today(), 84))
  const [following, setFollowing] = useState(false)
  const { busy, error, setError, run } = useDialogAction(onClose)

  const goal = existing?.goal_id ? goals.find((g) => g.id === existing.goal_id) : undefined
  const linked = goal && (existing?.topic_id ? goal.topics.some((t) => t.id === existing.topic_id) : !goal.topics.length)

  const options = notebooks.filter((n) => n.menu_id === study)
  const notebookId = options.some((n) => n.id === notebook) ? notebook : ''
  const next = existing?.series_id ? items.filter((s) => s.series_id === existing.series_id && s.day > existing.day) : []
  const affected = existing ? [existing, ...(following ? next : [])] : []

  const days = VALID_DAY.test(day) ? (repeat ? repetition() : [day]) : []
  const clashes = items.filter(
    (s) => s.day === day && s.id !== existing?.id && s.starts < ends && s.ends > starts,
  )

  /** Todos os dias da repetição, a começar pelo primeiro. */
  function repetition() {
    const length = VALID_DAY.test(until) ? daysBetween(day, until) : -1
    if (length < 0 || length > 366) return []
    const chosen = [weekdayOf(day), ...weekdays]
    return Array.from({ length: length + 1 }, (_, i) => addDays(day, i)).filter((d) => chosen.includes(weekdayOf(d)))
  }

  /** Mudar o início mantém a duração. */
  function changeStart(value: string) {
    if (value && starts && ends > starts) setEnds(toTime(toMinutes(value) + toMinutes(ends) - toMinutes(starts)))
    setStarts(value)
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    if (!VALID_DAY.test(day)) return setError('Escolha o dia.')
    if (!starts || !ends) return setError('Preencha o início e o fim.')
    if (ends <= starts) return setError('O fim precisa ser depois do início, no mesmo dia.')
    if (!days.length) return setError('A repetição precisa terminar depois do primeiro dia e em até um ano.')

    const fields = {
      title: title.trim(),
      menu_id: study || null,
      notebook_id: notebookId || null,
      note: note.trim(),
      starts,
      ends,
    }
    void run('save', async () => {
      if (existing && !repeat) {
        const shift = daysBetween(existing.day, day)
        // Nos seguintes, vale só o que mudou: na agenda importada, cada horário tem o seu tópico.
        const changed = Object.fromEntries(
          Object.entries(fields).filter(([key, value]) => existing[key as keyof typeof fields] !== value),
        ) as Partial<typeof fields>
        if (changed.starts || changed.ends) Object.assign(changed, { starts, ends })
        await save(
          ...affected.map((s) =>
            s.id === existing.id
              ? { ...s, ...fields, day, done }
              : { ...s, ...changed, day: addDays(s.day, shift) },
          ),
        )
        return
      }
      const series_id = days.length > 1 ? crypto.randomUUID() : null
      const created_at = new Date().toISOString()
      await save(
        ...days.map((date, i) => ({
          ...fields,
          id: (i === 0 && existing?.id) || crypto.randomUUID(),
          series_id,
          goal_id: (i === 0 && existing?.goal_id) || null,
          topic_id: (i === 0 && existing?.topic_id) || null,
          day: date,
          done: i === 0 && done,
          created_at,
        })),
      )
    })
  }

  return (
    <Dialog title={existing ? 'Editar horário' : 'Novo horário'} onClose={onClose}>
      <form className="dialogo-form" onSubmit={submit} noValidate>
        <div className="dialogo-corpo">
          <div className="campos-par">
            <StudySelect value={study} onChange={setStudy} none="Geral" />
            <label className="campo">
              <span>Caderno (opcional)</span>
              <select value={notebookId} onChange={(e) => setNotebook(e.target.value)} disabled={!options.length}>
                <option value="">{study && !options.length ? 'Nenhum neste estudo' : 'Nenhum'}</option>
                {options.map((n) => (
                  <option key={n.id} value={n.id}>
                    {n.title}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label className="campo">
            <span>O que estudar (opcional)</span>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={120}
              placeholder="Ex.: Revisar o módulo 1"
            />
          </label>
          {linked && <p className="dica">Ligado à meta “{goal.title}”: concluir ou mudar o dia aqui atualiza o tópico lá.</p>}
          <div className="campos-horario">
            <label className="campo">
              <span>Dia</span>
              <input type="date" value={day} onChange={(e) => setDay(e.target.value)} required />
            </label>
            <label className="campo">
              <span>Início</span>
              <input type="time" value={starts} onChange={(e) => changeStart(e.target.value)} required />
            </label>
            <label className="campo">
              <span>Fim</span>
              <input type="time" value={ends} onChange={(e) => setEnds(e.target.value)} required />
            </label>
            <p className="dica" aria-live="polite">
              {ends > starts && starts && `Duração: ${duration(toMinutes(ends) - toMinutes(starts))}.`}
              {clashes.length > 0 &&
                ` Coincide com ${info(clashes[0]).name}, das ${clashes[0].starts} às ${clashes[0].ends}.`}
            </p>
          </div>

          {!existing?.series_id && (
            <fieldset className="repeticao">
              <label className="chave">
                <span>Repetir toda semana</span>
                <input type="checkbox" role="switch" checked={repeat} onChange={(e) => setRepeat(e.target.checked)} />
              </label>
              {repeat && VALID_DAY.test(day) && (
                <>
                  <div className="dias" role="group" aria-label="Dias da semana">
                    {WEEKDAYS.map((name, i) => {
                      const fixed = weekdayOf(day) === i
                      return (
                        <label key={name} title={name}>
                          <input
                            type="checkbox"
                            checked={fixed || weekdays.includes(i)}
                            disabled={fixed}
                            onChange={() =>
                              setWeekdays((list) => (list.includes(i) ? list.filter((d) => d !== i) : [...list, i]))
                            }
                            aria-label={name}
                          />
                          {name.slice(0, 3)}
                        </label>
                      )
                    })}
                  </div>
                  <label className="campo">
                    <span>Repetir até</span>
                    <input type="date" value={until} min={day} onChange={(e) => setUntil(e.target.value)} />
                  </label>
                  {days.length > 0 && (
                    <p className="dica" aria-live="polite">
                      {days.length === 1 ? '1 horário' : `${days.length} horários`}, até{' '}
                      {shortDate(fromDay(days[days.length - 1]))}
                    </p>
                  )}
                </>
              )}
            </fieldset>
          )}

          <label className="campo">
            <span>Observação (opcional)</span>
            <textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={1000} rows={2} />
          </label>

          {existing && (
            <label className="chave">
              <span>Concluído</span>
              <input type="checkbox" role="switch" checked={done} onChange={(e) => setDone(e.target.checked)} />
            </label>
          )}

          {next.length > 0 && (
            <fieldset>
              <legend>Salvar ou excluir em</legend>
              <div className="segmentos">
                <label>
                  <input type="radio" name="alcance" checked={!following} onChange={() => setFollowing(false)} />
                  Só este
                </label>
                <label>
                  <input type="radio" name="alcance" checked={following} onChange={() => setFollowing(true)} />
                  Este e os {next.length} seguintes
                </label>
              </div>
            </fieldset>
          )}

          {existing && (
            <DeleteZone
              action={following ? 'Excluir horários' : 'Excluir horário'}
              question={
                following ? `Excluir este e os ${next.length} horários seguintes?` : `Excluir “${info(existing).name}” deste dia?`
              }
              keep="Manter"
              busy={busy}
              onDelete={() => void run('remove', () => remove(...affected.map((s) => s.id)))}
            />
          )}
        </div>
        <DialogFooter error={error} busy={busy} submit={existing ? 'Salvar' : 'Adicionar'} onCancel={onClose} />
      </form>
    </Dialog>
  )
}
