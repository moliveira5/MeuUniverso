/** "20 de jan."; com o ano só quando não for o atual. */
export function shortDate(date: Date) {
  const year = date.getFullYear() === new Date().getFullYear() ? undefined : 'numeric'
  return date.toLocaleDateString('pt-BR', { day: 'numeric', month: 'short', year })
}

/** Dia no formato AAAA-MM-DD, no fuso do aparelho. */
export const toDay = (date: Date) => date.toLocaleDateString('sv-SE')
export const today = () => toDay(new Date())
export const fromDay = (day: string) => new Date(`${day}T00:00`)

export function addDays(day: string, amount: number) {
  const date = fromDay(day)
  date.setDate(date.getDate() + amount)
  return toDay(date)
}

export const daysBetween = (from: string, to: string) =>
  Math.round((Date.parse(`${to}T00:00Z`) - Date.parse(`${from}T00:00Z`)) / 86_400_000)

/** Domingo da semana em que o dia cai. */
export const weekStart = (day: string) => addDays(day, -fromDay(day).getDay())

/** "19:30" → 1170. */
export function toMinutes(time: string) {
  const [hours, minutes] = time.split(':').map(Number)
  return hours * 60 + minutes
}

/** 1170 → "19:30", sem passar do fim do dia. */
export function toTime(minutes: number) {
  const value = Math.min(Math.max(minutes, 0), 23 * 60 + 59)
  return `${String(Math.floor(value / 60)).padStart(2, '0')}:${String(value % 60).padStart(2, '0')}`
}

/** 90 → "1h30". */
export function duration(minutes: number) {
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  if (!hours) return `${rest}min`
  return rest ? `${hours}h${String(rest).padStart(2, '0')}` : `${hours}h`
}
