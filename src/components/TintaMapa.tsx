import { useEffect, useRef, useState } from 'react'
import type MindElixir from 'mind-elixir'
import { Check, Redo2, Trash2, Undo2 } from 'lucide-react'
import { CORES, caminho, espessura, type Traco } from '../lib/traco'
import { useDesenho } from '../state/useDesenho'
import { BotaoDesenho, FerramentasDesenho } from './FerramentasDesenho'

/** Quantos passos de desfazer ficam guardados. */
const HISTORICO = 60
/** Raio da borracha na tela, em pixels. */
const RAIO_TELA = 16

interface Props {
  mapa(): MindElixir | null
  inicial: Traco[]
  ativo: boolean
  onSair(): void
  onChange(tracos: Traco[]): void
}

/**
 * Anotações à mão livre sobre o mapa. Os traços são medidos a partir do centro do tópico principal
 * e seguem o zoom e o arrastar do mapa, mas não acompanham os tópicos quando eles mudam de lugar.
 */
export function TintaMapa({ mapa, inicial, ativo, onSair, onChange }: Props) {
  const [tracos, setTracos] = useState(inicial)
  const [limpar, setLimpar] = useState(false)
  const [, atualizar] = useState(0)
  const base = useRef(tracos)
  const historico = useRef<Traco[][]>([inicial])
  const posicao = useRef(0)
  const svg = useRef<SVGSVGElement>(null)
  const grupo = useRef<SVGGElement>(null)
  const aviso = useRef(onChange)
  aviso.current = onChange

  /** Onde fica o centro do mapa na tela, e o zoom: a referência de todos os traços. */
  function origem() {
    const m = mapa()
    const centro = m?.container.querySelector('.me-root')
    const caixa = svg.current?.getBoundingClientRect()
    if (!m || !centro || !caixa) return null
    const c = centro.getBoundingClientRect()
    return { x: c.left + c.width / 2 - caixa.left, y: c.top + c.height / 2 - caixa.top, s: m.scaleVal || 1, caixa }
  }

  useEffect(() => {
    let quadro = 0
    const seguir = () => {
      const o = origem()
      if (o) grupo.current?.setAttribute('transform', `translate(${o.x} ${o.y}) scale(${o.s})`)
      quadro = requestAnimationFrame(seguir)
    }
    quadro = requestAnimationFrame(seguir)
    return () => cancelAnimationFrame(quadro)
    // origem() só lê refs e o mapa atual.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Com o desenho ligado, a roda do mouse continua movendo e dando zoom no mapa.
  useEffect(() => {
    const el = svg.current
    if (!ativo || !el) return
    const roda = (e: WheelEvent) => {
      const m = mapa()
      if (!m) return
      e.preventDefault()
      if (e.ctrlKey || e.metaKey) m.scale(Math.min(m.scaleMax, Math.max(m.scaleMin, m.scaleVal * (1 - e.deltaY * 0.002))))
      else m.move(e.shiftKey ? -e.deltaY : -e.deltaX, e.shiftKey ? 0 : -e.deltaY)
    }
    el.addEventListener('wheel', roda, { passive: false })
    return () => el.removeEventListener('wheel', roda)
  }, [ativo, mapa])

  function aplicar(lista: Traco[]) {
    base.current = lista
    setTracos(lista)
    aviso.current(lista)
  }

  function gravar(lista: Traco[]) {
    historico.current = [...historico.current.slice(0, posicao.current + 1), lista].slice(-HISTORICO)
    posicao.current = historico.current.length - 1
    aplicar(lista)
  }

  function andar(passo: number) {
    const destino = posicao.current + passo
    if (destino < 0 || destino >= historico.current.length) return
    posicao.current = destino
    aplicar(historico.current[destino])
    atualizar((n) => n + 1)
  }

  function pedirLimpeza() {
    if (limpar) {
      setLimpar(false)
      return gravar([])
    }
    setLimpar(true)
    window.setTimeout(() => setLimpar(false), 4000)
  }

  const d = useDesenho({
    base: () => base.current,
    gravar,
    ponto(e) {
      const o = origem()
      if (!o) return { x: 0, y: 0 }
      return { x: (e.clientX - o.caixa.left - o.x) / o.s, y: (e.clientY - o.caixa.top - o.y) / o.s }
    },
    raio: () => RAIO_TELA / (mapa()?.scaleVal || 1),
    arrastar: (dx, dy) => void mapa()?.move(dx, dy),
    pinca(fator) {
      const m = mapa()
      if (m) m.scale(Math.min(m.scaleMax, Math.max(m.scaleMin, m.scaleVal * fator)))
    },
  })

  const mostrados = d.apagando ?? tracos
  const classes = ['tinta-mapa', ativo && 'ativa', ativo && d.apagador && 'apagando'].filter(Boolean).join(' ')

  return (
    <>
      <svg
        ref={svg}
        className={classes}
        role={ativo ? 'img' : undefined}
        aria-hidden={ativo ? undefined : true}
        aria-label={ativo ? 'Área de desenho à mão livre sobre o mapa' : undefined}
        {...(ativo ? d.eventos : {})}
      >
        <g ref={grupo} fill="none" strokeLinecap="round" strokeLinejoin="round">
          {[...mostrados, ...(d.vivo ? [d.vivo] : [])].map((t, i) => (
            <path key={i} d={caminho(t.p)} stroke={CORES[t.c].valor} strokeWidth={espessura(t)} />
          ))}
        </g>
      </svg>
      {ativo && (
        <FerramentasDesenho
          d={d}
          className="tinta-barra"
          fim={
            <>
              <button type="button" className="tinta-concluir" title="Voltar a editar o mapa" aria-label="Concluir o desenho" onClick={onSair}>
                <Check size={18} aria-hidden="true" />
                <span>Concluir</span>
              </button>
            </>
          }
        >
          <BotaoDesenho rotulo="Desfazer o traço" icone={Undo2} desligado={posicao.current === 0} onClick={() => andar(-1)} />
          <BotaoDesenho rotulo="Refazer o traço" icone={Redo2} desligado={posicao.current >= historico.current.length - 1} onClick={() => andar(1)} />
          <button
            type="button"
            className={limpar ? 'perigo' : undefined}
            title="Apagar todo o desenho"
            aria-label={limpar ? 'Toque de novo para apagar todo o desenho' : 'Apagar todo o desenho'}
            disabled={!tracos.length && !limpar}
            onClick={pedirLimpeza}
          >
            <Trash2 size={18} aria-hidden="true" />
            {limpar && <span>Apagar tudo?</span>}
          </button>
        </FerramentasDesenho>
      )}
    </>
  )
}
