import { useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { ESPESSURAS, juntar, tocaTraco, type Traco } from '../lib/traco'

/** Depois de usar a caneta, toques na tela são tratados como a palma da mão por este tempo. */
const PALMA_MS = 1500
const DEDO_KEY = 'mu:desenho:dedo'

type Ponteiro = PointerEvent | ReactPointerEvent

type Gesto =
  | { tipo: 'desenhar'; id: number; traco: Traco }
  | { tipo: 'apagar'; id: number; restantes: Traco[]; mudou: boolean; x?: number; y?: number }
  | { tipo: 'rolar'; id: number; x: number; y: number; segundo?: { id: number; x: number; y: number }; dist?: number }
  | { tipo: 'ignorar'; id: number }

export interface ConfigDesenho {
  /** Traços de agora, incluindo o que acabou de ser gravado e o editor ainda não devolveu. */
  base(): Traco[]
  gravar(lista: Traco[]): void
  /** Posição do ponteiro nas unidades do desenho. */
  ponto(e: Ponteiro): { x: number; y: number }
  /** Raio da borracha, nas unidades do desenho. */
  raio(): number
  /** Dedo arrastando (quando ele não desenha): deve mover o que está por baixo. */
  arrastar(dx: number, dy: number): void
  /** Dois dedos: fator de zoom desde o último movimento. Sem isto, o segundo dedo é ignorado. */
  pinca?(fator: number): void
}

function lerDedo() {
  try {
    return localStorage.getItem(DEDO_KEY) === '1'
  } catch {
    return false
  }
}

/**
 * Faz o ponteiro (caneta, mouse ou dedo) desenhar e apagar traços. Quem usa decide onde os traços
 * ficam, como se desenham na tela e o que o dedo faz quando não desenha.
 */
export function useDesenho(config: ConfigDesenho) {
  const cfg = useRef(config)
  cfg.current = config

  const [apagador, setApagador] = useState(false)
  const [cor, setCor] = useState('tinta')
  const [fino, setFino] = useState(1)
  const [dedo, setDedo] = useState(lerDedo)
  const [vivo, setVivo] = useState<Traco | null>(null)
  const [apagando, setApagando] = useState<Traco[] | null>(null)

  const gesto = useRef<Gesto | null>(null)
  const caneta = useRef(0)

  const pressao = (e: Ponteiro) => (e.pointerType === 'pen' ? Math.max(1, Math.round(e.pressure * 100)) : 0)

  function captura(e: ReactPointerEvent<Element>) {
    try {
      e.currentTarget.setPointerCapture(e.pointerId)
    } catch {
      // Sem captura, o traço continua enquanto o ponteiro estiver sobre o desenho.
    }
  }

  function inicio(e: ReactPointerEvent<Element>): Gesto {
    // A ponta de borracha da caneta (botão 32) apaga mesmo com a ferramenta de desenhar.
    if (apagador || e.buttons === 32) return { tipo: 'apagar', id: e.pointerId, restantes: cfg.current.base(), mudou: false }
    const { x, y } = cfg.current.ponto(e)
    return { tipo: 'desenhar', id: e.pointerId, traco: { c: cor, w: ESPESSURAS[fino].valor, p: juntar([], x, y, pressao(e)) } }
  }

  function apagar(g: Extract<Gesto, { tipo: 'apagar' }>, e: Ponteiro) {
    const { x, y } = cfg.current.ponto(e)
    const raio = cfg.current.raio()
    // Entre dois pontos da caneta pode haver um traço inteiro: testa o caminho todo, não só as pontas.
    const passos = g.x === undefined ? 1 : Math.max(1, Math.ceil(Math.hypot(x - g.x, y - g.y!) / (raio / 2)))
    let sobram = g.restantes
    for (let i = 1; i <= passos; i++) {
      const px = g.x === undefined ? x : g.x + ((x - g.x) * i) / passos
      const py = g.x === undefined ? y : g.y! + ((y - g.y!) * i) / passos
      sobram = sobram.filter((t) => !tocaTraco(t, px, py, raio))
    }
    g.x = x
    g.y = y
    if (sobram.length !== g.restantes.length) {
      g.restantes = sobram
      g.mudou = true
      setApagando(sobram)
    }
  }

  function aoTocar(e: ReactPointerEvent<Element>) {
    const atual = gesto.current
    if (atual) {
      // Um gesto por vez, exceto o segundo dedo, que dá zoom quando o dedo sozinho arrasta.
      if (atual.tipo === 'rolar' && !atual.segundo && e.pointerType === 'touch' && cfg.current.pinca && atual.id !== e.pointerId) {
        atual.segundo = { id: e.pointerId, x: e.clientX, y: e.clientY }
        atual.dist = Math.hypot(atual.x - e.clientX, atual.y - e.clientY)
        captura(e)
      }
      return
    }
    if (e.pointerType === 'mouse' && e.button !== 0) return
    if (e.pointerType === 'pen') caneta.current = Date.now()
    let novo: Gesto
    if (e.pointerType === 'touch') {
      if (Date.now() - caneta.current < PALMA_MS) novo = { tipo: 'ignorar', id: e.pointerId }
      else if (!dedo) novo = { tipo: 'rolar', id: e.pointerId, x: e.clientX, y: e.clientY }
      else novo = inicio(e)
    } else novo = inicio(e)
    captura(e)
    gesto.current = novo
    if (novo.tipo === 'desenhar') setVivo(novo.traco)
    if (novo.tipo === 'apagar') {
      apagar(novo, e)
      setApagando(novo.restantes)
    }
  }

  function aoMover(e: ReactPointerEvent<Element>) {
    const g = gesto.current
    if (!g) return
    if (g.tipo === 'rolar') {
      const segundo = g.segundo
      if (e.pointerId === g.id) {
        const dx = e.clientX - g.x
        const dy = e.clientY - g.y
        g.x = e.clientX
        g.y = e.clientY
        if (!segundo) cfg.current.arrastar(dx, dy)
      } else if (segundo && e.pointerId === segundo.id) {
        segundo.x = e.clientX
        segundo.y = e.clientY
      } else return
      if (segundo) {
        const d = Math.hypot(g.x - segundo.x, g.y - segundo.y)
        if (g.dist && d > 0) cfg.current.pinca?.(d / g.dist)
        g.dist = d
      }
      return
    }
    if (g.id !== e.pointerId) return
    if (g.tipo === 'apagar') {
      apagar(g, e)
    } else if (g.tipo === 'desenhar') {
      // A caneta manda mais pontos do que a tela mostra; os intermediários deixam a linha mais fiel.
      const eventos = e.nativeEvent.getCoalescedEvents?.() ?? []
      let p = g.traco.p
      for (const ev of eventos.length ? eventos : [e.nativeEvent]) {
        const { x, y } = cfg.current.ponto(ev)
        p = juntar(p, x, y, pressao(ev))
      }
      g.traco = { ...g.traco, p }
      setVivo(g.traco)
    }
  }

  function terminar(e: ReactPointerEvent<Element>, cancelado: boolean) {
    const g = gesto.current
    if (!g) return
    if (g.tipo === 'rolar' && (e.pointerId === g.id || e.pointerId === g.segundo?.id)) {
      gesto.current = null
      return
    }
    if (g.id !== e.pointerId) return
    gesto.current = null
    setVivo(null)
    setApagando(null)
    if (cancelado) return
    if (g.tipo === 'desenhar') cfg.current.gravar([...cfg.current.base(), g.traco])
    else if (g.tipo === 'apagar' && g.mudou) cfg.current.gravar(g.restantes)
  }

  function mudarDedo() {
    setDedo(!dedo)
    try {
      localStorage.setItem(DEDO_KEY, dedo ? '0' : '1')
    } catch {
      // Vale só até recarregar a página.
    }
  }

  return {
    apagador, setApagador, cor, setCor, fino, setFino, dedo, mudarDedo, vivo, apagando,
    /** Para espalhar no elemento que recebe o desenho. */
    eventos: {
      onPointerDown: aoTocar,
      onPointerMove: aoMover,
      onPointerUp: (e: ReactPointerEvent<Element>) => terminar(e, false),
      onPointerCancel: (e: ReactPointerEvent<Element>) => terminar(e, true),
      onContextMenu: (e: { preventDefault(): void }) => e.preventDefault(),
    },
  }
}

export type EstadoDesenho = ReturnType<typeof useDesenho>
