/** Um traço do desenho: cor, espessura e os pontos em sequência (x, y, pressão de 0 a 100). */
export interface Traco {
  c: string
  w: number
  p: number[]
}

/** O desenho usa sempre 1000 unidades de largura, seja qual for o tamanho da tela. */
export const LARGURA = 1000
export const ALTURA_INICIAL = 500
export const ALTURA_MAXIMA = 4000
export const PASSO_ALTURA = 250

export const CORES: Record<string, { rotulo: string; valor: string }> = {
  tinta: { rotulo: 'Tinta', valor: 'var(--texto)' },
  ouro: { rotulo: 'Dourado', valor: '#c9923a' },
  azul: { rotulo: 'Azul', valor: '#5b7bd6' },
  coral: { rotulo: 'Coral', valor: '#e0705a' },
  verde: { rotulo: 'Verde', valor: '#3f9e72' },
}

export const ESPESSURAS = [
  { rotulo: 'Fina', valor: 2.5 },
  { rotulo: 'Média', valor: 5 },
  { rotulo: 'Grossa', valor: 11 },
]

const MIN_DISTANCIA = 1.5
export const RAIO_BORRACHA = 14

/** Aceita só o que tem o formato esperado: o conteúdo vem do banco e pode estar incompleto. */
export function limpar(valor: unknown): Traco[] {
  if (!Array.isArray(valor)) return []
  return valor.flatMap((t) => {
    if (!t || !Array.isArray(t.p) || t.p.length < 3 || t.p.length % 3 !== 0 || !t.p.every(Number.isFinite)) return []
    const w = Number(t.w)
    return [{ c: t.c in CORES ? t.c : 'tinta', w: w > 0 && w < 100 ? w : 5, p: t.p }]
  })
}

/** Soma o ponto ao traço, ignorando os que ficam quase no mesmo lugar. */
export function juntar(pontos: number[], x: number, y: number, pressao: number) {
  const n = pontos.length
  if (n >= 3 && Math.hypot(x - pontos[n - 3], y - pontos[n - 2]) < MIN_DISTANCIA) return pontos
  return [...pontos, Math.round(x * 10) / 10, Math.round(y * 10) / 10, pressao]
}

const mid = (a: number, b: number) => ((a + b) / 2).toFixed(1)

/** Linha suave que passa perto de todos os pontos. */
export function caminho(p: number[]) {
  const n = p.length / 3
  if (n === 1) return `M${p[0]} ${p[1]}l.01 0`
  let d = `M${p[0]} ${p[1]}`
  if (n === 2) return d + `L${p[3]} ${p[4]}`
  for (let i = 1; i < n - 1; i++) {
    d += `Q${p[i * 3]} ${p[i * 3 + 1]} ${mid(p[i * 3], p[i * 3 + 3])} ${mid(p[i * 3 + 1], p[i * 3 + 4])}`
  }
  return d + `L${p[(n - 1) * 3]} ${p[(n - 1) * 3 + 1]}`
}

/** Espessura final: a caneta fica mais grossa quando a pressão é maior. Mouse e dedo não informam pressão. */
export function espessura(t: Traco) {
  let soma = 0
  for (let i = 2; i < t.p.length; i += 3) soma += t.p[i]
  const media = soma / (t.p.length / 3) / 100
  return media > 0 ? t.w * (0.6 + 0.8 * media) : t.w
}

function distanciaAoSegmento(x: number, y: number, ax: number, ay: number, bx: number, by: number) {
  const dx = bx - ax
  const dy = by - ay
  const t = dx || dy ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy))) : 0
  return Math.hypot(x - (ax + t * dx), y - (ay + t * dy))
}

export function tocaTraco(t: Traco, x: number, y: number, raio: number) {
  const folga = raio + espessura(t) / 2
  if (t.p.length === 3) return Math.hypot(x - t.p[0], y - t.p[1]) <= folga
  for (let i = 0; i + 5 < t.p.length; i += 3) {
    if (distanciaAoSegmento(x, y, t.p[i], t.p[i + 1], t.p[i + 3], t.p[i + 4]) <= folga) return true
  }
  return false
}

/** Ponto mais baixo desenhado: o desenho não pode ser reduzido abaixo dele. */
export function fundo(tracos: Traco[]) {
  let maior = 0
  for (const t of tracos) for (let i = 1; i < t.p.length; i += 3) maior = Math.max(maior, t.p[i] + t.w)
  return maior
}

/** Dados do mapa mental com as anotações à mão livre, que ficam junto dele no banco. */
export type MapaDados = import('mind-elixir').MindElixirData & { desenho?: unknown }
