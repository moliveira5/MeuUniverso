import { useEffect, useMemo, useRef, useState } from 'react'
import { Node, NodeViewWrapper, ReactNodeViewRenderer, type NodeViewProps } from '@tiptap/react'
import { Minus, Plus, Trash2 } from 'lucide-react'
import {
  ALTURA_INICIAL, ALTURA_MAXIMA, CORES, LARGURA, PASSO_ALTURA, RAIO_BORRACHA,
  caminho, espessura, fundo, limpar, type Traco,
} from '../lib/traco'
import { useDesenho } from '../state/useDesenho'
import { BotaoDesenho, FerramentasDesenho } from './FerramentasDesenho'

function Desenho({ node, editor, updateAttributes, deleteNode }: NodeViewProps) {
  const tracos = useMemo(() => limpar(node.attrs.tracos), [node.attrs.tracos])
  const altura = Math.min(ALTURA_MAXIMA, Math.max(ALTURA_INICIAL / 2, Number(node.attrs.altura) || ALTURA_INICIAL))
  const [excluir, setExcluir] = useState(false)
  const svg = useRef<SVGSVGElement>(null)

  // O editor confirma a mudança um instante depois: até lá, o traço novo fica aqui para não piscar
  // nem se perder se o próximo começar antes.
  const [enviado, setEnviado] = useState<Traco[] | null>(null)
  const atuais = enviado ?? tracos
  const base = useRef(atuais)
  base.current = atuais
  const bruto = node.attrs.tracos
  useEffect(() => {
    if (enviado && bruto === enviado) setEnviado(null)
  }, [bruto, enviado])
  useEffect(() => {
    if (!enviado) return
    const espera = window.setTimeout(() => setEnviado(null), 1500)
    return () => window.clearTimeout(espera)
  }, [enviado])

  const d = useDesenho({
    base: () => base.current,
    gravar(lista) {
      base.current = lista
      setEnviado(lista)
      // Cada traço é um passo de desfazer, mesmo quando vêm um atrás do outro.
      editor.view.dispatch(editor.state.tr.setMeta('closeHistory', true))
      updateAttributes({ tracos: lista })
    },
    ponto(e) {
      const r = svg.current!.getBoundingClientRect()
      return { x: ((e.clientX - r.left) / r.width) * LARGURA, y: ((e.clientY - r.top) / r.width) * LARGURA }
    },
    raio: () => RAIO_BORRACHA,
    arrastar: (_dx, dy) => svg.current?.closest('.nota-folha')?.scrollBy(0, -dy),
  })

  function pedirExclusao() {
    if (!atuais.length || excluir) return deleteNode()
    setExcluir(true)
    window.setTimeout(() => setExcluir(false), 4000)
  }

  const minimo = Math.max(ALTURA_INICIAL / 2, Math.ceil(fundo(atuais) / 50) * 50 + 50)
  const mostrados = d.apagando ?? atuais

  return (
    <NodeViewWrapper className="desenho" contentEditable={false}>
      <FerramentasDesenho
        d={d}
        fim={
          <button type="button" className={excluir ? 'perigo' : undefined} title="Excluir o desenho" aria-label={excluir ? 'Toque de novo para excluir o desenho' : 'Excluir o desenho'} onClick={pedirExclusao}>
            <Trash2 size={18} aria-hidden="true" />
            {excluir && <span>Excluir?</span>}
          </button>
        }
      >
        <BotaoDesenho rotulo="Diminuir a área" icone={Minus} desligado={altura <= minimo} onClick={() => updateAttributes({ altura: Math.max(minimo, altura - PASSO_ALTURA) })} />
        <BotaoDesenho rotulo="Aumentar a área" icone={Plus} desligado={altura >= ALTURA_MAXIMA} onClick={() => updateAttributes({ altura: Math.min(ALTURA_MAXIMA, altura + PASSO_ALTURA) })} />
      </FerramentasDesenho>
      <svg
        ref={svg}
        className={d.apagador ? 'desenho-tela apagando' : 'desenho-tela'}
        viewBox={`0 0 ${LARGURA} ${altura}`}
        style={{ aspectRatio: `${LARGURA} / ${altura}` }}
        role="img"
        aria-label={atuais.length ? `Desenho à mão livre com ${atuais.length} traços` : 'Área de desenho à mão livre, vazia'}
        {...d.eventos}
      >
        <g fill="none" strokeLinecap="round" strokeLinejoin="round">
          {[...mostrados, ...(d.vivo ? [d.vivo] : [])].map((t, i) => (
            <path key={i} d={caminho(t.p)} stroke={CORES[t.c].valor} strokeWidth={espessura(t)} />
          ))}
        </g>
      </svg>
    </NodeViewWrapper>
  )
}

/** Bloco de desenho à mão livre dentro da página. Os traços ficam no próprio conteúdo da página. */
export const DesenhoNode = Node.create({
  name: 'desenho',
  group: 'block',
  atom: true,
  draggable: false,
  addAttributes() {
    return { tracos: { default: [] }, altura: { default: ALTURA_INICIAL } }
  },
  parseHTML() {
    return [{ tag: 'div[data-desenho]' }]
  },
  renderHTML() {
    return ['div', { 'data-desenho': '' }]
  },
  addNodeView() {
    return ReactNodeViewRenderer(Desenho, {
      // Os toques no desenho são do desenho, não do editor de texto.
      stopEvent: ({ event }) => event.target instanceof Element && !!event.target.closest('.desenho'),
    })
  },
})
