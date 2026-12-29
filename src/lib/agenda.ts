import { addDays, fromDay } from './date'

export interface AgendaItem {
  key: string
  /** Dia escolhido pela pessoa ou pelo arquivo (AAAA-MM-DD); vazio = o app escolhe. */
  pin: string
}

export interface AgendaOptions {
  /** Primeiro dia possível, AAAA-MM-DD. */
  start: string
  /** 0 = domingo. */
  weekdays: number[]
  /** Minutos de estudo por dia. */
  perDay: number
  /** Minutos para cada tópico. */
  perTopic: number
  /** Minuto do dia em que o estudo começa. */
  at: number
}

export interface AgendaBlock {
  key: string
  day: string
  from: number
  to: number
}

export interface Agenda {
  blocks: AgendaBlock[]
  /** Dia em que cada tópico termina. */
  dayOf: Map<string, string>
  /** Primeiro dia em que o estudo passaria da meia-noite. */
  overflow: string | null
  /** O plano não coube no período máximo. */
  tooLong: boolean
}

const MAX_DAYS = 366 * 3
export const FULL_DAY = 24 * 60

/**
 * Encaixa os tópicos, em ordem, nos dias de estudo.
 * Os de data fixa ficam inteiros no seu dia, e os outros ocupam o tempo que sobra.
 * Um tópico só é dividido quando não cabe em um dia inteiro de estudo.
 */
export function buildAgenda(items: AgendaItem[], { start, weekdays, perDay, perTopic, at }: AgendaOptions): Agenda {
  const used = new Map<string, number>()
  const agenda: Agenda = { blocks: [], dayOf: new Map(), overflow: null, tooLong: false }

  function put(key: string, day: string, minutes: number) {
    const from = at + (used.get(day) ?? 0)
    used.set(day, from - at + minutes)
    agenda.blocks.push({ key, day, from, to: from + minutes })
    agenda.dayOf.set(key, day)
    if (from + minutes > FULL_DAY && (!agenda.overflow || day < agenda.overflow)) agenda.overflow = day
  }

  for (const item of items) if (item.pin) put(item.key, item.pin, perTopic)

  let day = start
  let walked = 0
  const next = () => {
    do {
      day = addDays(day, 1)
      walked++
    } while (!weekdays.includes(fromDay(day).getDay()))
  }
  if (weekdays.length && !weekdays.includes(fromDay(day).getDay())) next()

  for (const item of items) {
    if (item.pin) continue
    if (!weekdays.length) break
    let left = perTopic
    while (left > 0) {
      if (walked > MAX_DAYS) {
        agenda.tooLong = true
        return agenda
      }
      const free = perDay - (used.get(day) ?? 0)
      if (free <= 0 || (free < left && perTopic <= perDay)) {
        next()
        continue
      }
      const minutes = Math.min(free, left)
      put(item.key, day, minutes)
      left -= minutes
    }
  }
  agenda.blocks.sort((a, b) => a.day.localeCompare(b.day) || a.from - b.from)
  return agenda
}
