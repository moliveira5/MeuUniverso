import { duration } from '../lib/date'
import { DateField } from './DateField'

export interface AgendaSettings {
  on: boolean
  calendar: boolean
  start: string
  weekdays: number[]
  perDay: number
  perTopic: number
  /** HH:MM */
  at: string
}

const WEEKDAYS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado']
const PER_DAY = [15, 30, 45, 60, 90, 120, 150, 180, 240, 300, 360, 480]
const PER_TOPIC = [15, 30, 45, 60, 90, 120, 180, 240, 300, 360, 480]

interface Props {
  value: AgendaSettings
  onChange(change: Partial<AgendaSettings>): void
  /** Resultado do planejamento, em uma frase. */
  summary: string
  problem: string
}

/** Dias e tempo de estudo, para o app distribuir os tópicos. */
export function AgendaForm({ value, onChange, summary, problem }: Props) {
  return (
    <section className="agenda" aria-label="Agenda de estudo">
      <label className="chave">
        <span>
          Montar minha agenda de estudo
          <small>O app distribui os tópicos nos seus dias e horários.</small>
        </span>
        <input type="checkbox" role="switch" checked={value.on} onChange={(e) => onChange({ on: e.target.checked })} />
      </label>
      {value.on && (
        <>
          <fieldset>
            <legend>Dias de estudo</legend>
            <div className="dias">
              {WEEKDAYS.map((name, i) => (
                <label key={name} title={name}>
                  <input
                    type="checkbox"
                    checked={value.weekdays.includes(i)}
                    onChange={() =>
                      onChange({
                        weekdays: value.weekdays.includes(i) ? value.weekdays.filter((d) => d !== i) : [...value.weekdays, i],
                      })
                    }
                    aria-label={name}
                  />
                  {name.slice(0, 3)}
                </label>
              ))}
            </div>
          </fieldset>
          <div className="agenda-campos">
            <label className="campo">
              <span>Tempo por dia</span>
              <select value={value.perDay} onChange={(e) => onChange({ perDay: Number(e.target.value) })}>
                {PER_DAY.map((m) => (
                  <option key={m} value={m}>
                    {duration(m)}
                  </option>
                ))}
              </select>
            </label>
            <label className="campo">
              <span>Tempo por tópico</span>
              <select value={value.perTopic} onChange={(e) => onChange({ perTopic: Number(e.target.value) })}>
                {PER_TOPIC.map((m) => (
                  <option key={m} value={m}>
                    {duration(m)}
                  </option>
                ))}
              </select>
            </label>
            <div className="campo">
              <span>Começar em</span>
              <DateField value={value.start} onChange={(start) => start && onChange({ start })} label="Começar em" />
            </div>
            <label className="campo">
              <span>Horário</span>
              <input type="time" value={value.at} onChange={(e) => onChange({ at: e.target.value })} />
            </label>
          </div>
          <label className="chave">
            <span>Criar os horários no calendário</span>
            <input
              type="checkbox"
              role="switch"
              checked={value.calendar}
              onChange={(e) => onChange({ calendar: e.target.checked })}
            />
          </label>
          <p className={problem ? 'erro' : 'agenda-resumo'} role="status">
            {problem || summary}
          </p>
          <p className="dica">
            Para mudar um tópico, abra “Ver tópicos” e troque a data: ele fica nesse dia e os outros se reorganizam. Apague a data para voltar ao automático.
          </p>
        </>
      )}
    </section>
  )
}
