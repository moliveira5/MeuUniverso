// Fases da lua calculadas no próprio aparelho (Meeus, "Astronomical Algorithms", cap. 49).
// Não usa internet nem serviço externo. Erro típico: poucos minutos nos instantes das fases.

export type PhaseEvent = 'nova' | 'quarto-crescente' | 'cheia' | 'quarto-minguante'

export interface MoonDay {
  /** Posição no ciclo: 0 = lua nova, 0,5 = lua cheia, volta a 0 na próxima lua nova. */
  cycle: number
  /** Parte iluminada do disco, de 0 a 1. */
  light: number
  name: string
  /** Preenchido só no dia em que uma das quatro fases principais acontece. */
  event: PhaseEvent | null
  /** Instante exato da fase principal, no horário do aparelho. */
  time: Date | null
}

const RAD = Math.PI / 180
const EVENTS: PhaseEvent[] = ['nova', 'quarto-crescente', 'cheia', 'quarto-minguante']
const EVENT_NAMES: Record<PhaseEvent, string> = {
  nova: 'Lua nova',
  'quarto-crescente': 'Quarto crescente',
  cheia: 'Lua cheia',
  'quarto-minguante': 'Quarto minguante',
}
const EVENT_CYCLE: Record<PhaseEvent, number> = { nova: 0, 'quarto-crescente': 0.25, cheia: 0.5, 'quarto-minguante': 0.75 }

const sin = (degrees: number) => Math.sin(degrees * RAD)
const cos = (degrees: number) => Math.cos(degrees * RAD)

/** Instante (data juliana, tempo terrestre) da fase número `q`: q = 4 × lunação + 0..3. */
function phaseJDE(q: number) {
  const k = q / 4
  const quarter = ((q % 4) + 4) % 4
  const T = k / 1236.85
  const E = 1 - 0.002516 * T - 0.0000074 * T * T
  const M = 2.5534 + 29.1053567 * k - 0.0000014 * T * T - 0.00000011 * T ** 3
  const Mp = 201.5643 + 385.81693528 * k + 0.0107582 * T * T + 0.00001238 * T ** 3 - 0.000000058 * T ** 4
  const F = 160.7108 + 390.67050284 * k - 0.0016118 * T * T - 0.00000227 * T ** 3 + 0.000000011 * T ** 4
  const O = 124.7746 - 1.56375588 * k + 0.0020672 * T * T + 0.00000215 * T ** 3

  let jde = 2451550.09766 + 29.530588861 * k + 0.00015437 * T * T - 0.00000015 * T ** 3 + 0.00000000073 * T ** 4
  if (quarter === 0 || quarter === 2) {
    const full = quarter === 2
    jde +=
      (full ? -0.40614 : -0.4072) * sin(Mp) +
      (full ? 0.17302 : 0.17241) * E * sin(M) +
      (full ? 0.01614 : 0.01608) * sin(2 * Mp) +
      (full ? 0.01043 : 0.01039) * sin(2 * F) +
      (full ? 0.00734 : 0.00739) * E * sin(Mp - M) -
      (full ? 0.00515 : 0.00514) * E * sin(Mp + M) +
      (full ? 0.00209 : 0.00208) * E * E * sin(2 * M) -
      0.00111 * sin(Mp - 2 * F) -
      0.00057 * sin(Mp + 2 * F) +
      0.00056 * E * sin(2 * Mp + M) -
      0.00042 * sin(3 * Mp) +
      0.00042 * E * sin(M + 2 * F) +
      0.00038 * E * sin(M - 2 * F) -
      0.00024 * E * sin(2 * Mp - M) -
      0.00017 * sin(O)
  } else {
    jde +=
      -0.62801 * sin(Mp) +
      0.17172 * E * sin(M) -
      0.01183 * E * sin(Mp + M) +
      0.00862 * sin(2 * Mp) +
      0.00804 * sin(2 * F) +
      0.00454 * E * sin(Mp - M) +
      0.00204 * E * E * sin(2 * M) -
      0.0018 * sin(Mp - 2 * F) -
      0.0007 * sin(Mp + 2 * F) -
      0.0004 * sin(3 * Mp) -
      0.00034 * E * sin(2 * Mp - M) +
      0.00032 * E * sin(M + 2 * F) +
      0.00032 * E * sin(M - 2 * F) -
      0.00028 * E * E * sin(Mp + 2 * M) +
      0.00027 * E * sin(2 * Mp + M) -
      0.00017 * sin(O)
    const W = 0.00306 - 0.00038 * E * cos(M) + 0.00026 * cos(Mp) - 0.00002 * cos(Mp - M) + 0.00002 * cos(Mp + M) + 0.00002 * cos(2 * F)
    jde += quarter === 1 ? W : -W
  }
  return jde
}

const cache = new Map<number, number>()

/** Instante da fase `q`, em milissegundos (tempo universal; diferença para o terrestre de ~69 s). */
function phaseTime(q: number) {
  let value = cache.get(q)
  if (value === undefined) {
    value = (phaseJDE(q) - 2440587.5) * 86_400_000 - 69_000
    cache.set(q, value)
  }
  return value
}

/** Número aproximado da primeira fase que acontece depois do instante dado. */
function firstAfter(ms: number) {
  let q = Math.floor(((ms / 86_400_000 + 2440587.5 - 2451545) / 365.25) * 12.3685 * 4) - 2
  while (phaseTime(q) > ms) q--
  while (phaseTime(q + 1) <= ms) q++
  return q + 1
}

const startOf = (day: string) => {
  const [y, m, d] = day.split('-').map(Number)
  return new Date(y, m - 1, d)
}

/** Fase da lua em um dia (`aaaa-mm-dd`, no horário do aparelho). */
export function moonOn(day: string): MoonDay {
  const from = startOf(day)
  const [y, m, d] = day.split('-').map(Number)
  const to = new Date(y, m - 1, d + 1)
  const noon = new Date(y, m - 1, d, 12).getTime()

  const next = firstAfter(from.getTime())
  const today = [next - 1, next, next + 1].find((q) => phaseTime(q) >= from.getTime() && phaseTime(q) < to.getTime())
  if (today !== undefined) {
    const event = EVENTS[((today % 4) + 4) % 4]
    const cycle = EVENT_CYCLE[event]
    return { cycle, light: (1 - cos(cycle * 360)) / 2, name: EVENT_NAMES[event], event, time: new Date(phaseTime(today)) }
  }

  // Entre duas fases principais, o ciclo avança de forma proporcional ao tempo: nunca volta atrás.
  const after = firstAfter(noon)
  const before = after - 1
  const cycle = ((((before % 4) + 4) % 4) + (noon - phaseTime(before)) / (phaseTime(after) - phaseTime(before))) / 4
  const name =
    cycle < 0.25 ? 'Lua crescente' : cycle < 0.5 ? 'Gibosa crescente' : cycle < 0.75 ? 'Gibosa minguante' : 'Lua minguante'
  return { cycle, light: (1 - cos(cycle * 360)) / 2, name, event: null, time: null }
}

/** Próxima fase principal depois do instante dado. */
export function nextPhase(after: Date): { event: PhaseEvent; name: string; time: Date } {
  const q = firstAfter(after.getTime())
  const event = EVENTS[((q % 4) + 4) % 4]
  return { event, name: EVENT_NAMES[event], time: new Date(phaseTime(q)) }
}

export const moonPercent = (light: number) => `${Math.round(light * 100)}%`
