import { useEffect, useRef, useState } from 'react'
import MindElixir, { type MindElixirData, type Theme, type Topic } from 'mind-elixir'
import 'mind-elixir/style.css'
import { CornerDownRight, ListPlus, Maximize, Pencil, PenLine, Redo2, Trash2, Undo2 } from 'lucide-react'
import { COLORS } from '../lib/catalog'
import { limparMapa, topicosColados } from '../lib/mapaSeguro'
import { limpar, type MapaDados, type Traco } from '../lib/traco'
import { TintaMapa } from './TintaMapa'

interface Props {
  initial: MapaDados
  onChange(data: MindElixirData): void
}

// As cores apontam para as variáveis do app: o mapa troca de tema junto com ele.
const THEME: Theme = {
  name: 'MeuUniverso',
  palette: Object.values(COLORS).map((c) => c.value),
  cssVar: {
    '--node-gap-x': '28px',
    '--node-gap-y': '10px',
    '--main-gap-x': '56px',
    '--main-gap-y': '28px',
    '--main-color': 'var(--texto)',
    '--main-bgcolor': 'var(--superficie)',
    '--main-bgcolor-transparent': 'color-mix(in srgb, var(--superficie) 80%, transparent)',
    '--color': 'var(--texto)',
    '--bgcolor': 'transparent',
    '--selected': 'var(--realce)',
    '--accent-color': 'var(--realce)',
    '--root-color': 'var(--acao-texto)',
    '--root-bgcolor': 'var(--acao)',
    '--root-border-color': 'transparent',
    '--root-radius': '18px',
    '--main-radius': '12px',
    '--topic-padding': '5px',
    '--panel-color': 'var(--texto)',
    '--panel-bgcolor': 'var(--superficie)',
    '--panel-border-color': 'var(--linha)',
    '--map-padding': '60px 80px',
  },
}

const LOCALE = {
  addChild: 'Novo subtópico',
  addParent: 'Novo tópico acima',
  addSibling: 'Novo tópico',
  removeNode: 'Excluir',
  focus: 'Ver só este ramo',
  cancelFocus: 'Ver o mapa todo',
  moveUp: 'Mover para cima',
  moveDown: 'Mover para baixo',
  link: 'Ligar a outro tópico',
  linkBidirectional: 'Ligar nos dois sentidos',
  clickTips: 'Clique no tópico de destino',
  summary: 'Agrupar com chave',
}

/** Abaixo disto o texto fica pequeno demais para ler. */
const READABLE = 0.75

/** Conclui o texto que estiver em edição, para ele não se perder. */
function finishEditing(box: HTMLElement | null) {
  const active = document.activeElement
  if (active instanceof HTMLElement && box?.contains(active)) active.blur()
}

export function MapCanvas({ initial, onChange }: Props) {
  const box = useRef<HTMLDivElement>(null)
  const mind = useRef<MindElixir | null>(null)
  const report = useRef(onChange)
  report.current = onChange
  const check = useRef(() => {})
  const [selected, setSelected] = useState<'root' | 'topic' | null>(null)
  const [drawing, setDrawing] = useState(false)
  // Anotações à mão livre: ficam junto dos dados do mapa, mas o editor do mapa não as conhece.
  const ink = useRef<Traco[]>(limpar(initial.desenho))

  useEffect(() => {
    const map = new MindElixir({
      el: box.current!,
      direction: MindElixir.SIDE,
      toolBar: false,
      contextMenu: { focus: true, link: true, locale: LOCALE },
      newTopicName: 'Novo tópico',
      allowUndo: true,
      theme: THEME,
    })
    mind.current = map

    const read = (): MindElixirData => {
      const { theme: _theme, ...data } = map.getData()
      return (ink.current.length ? { ...data, desenho: ink.current } : data) as MindElixirData
    }
    let last = ''
    // Compara o conteúdo: desenhar de novo ou só selecionar não conta como mudança.
    check.current = () => {
      if (!last || map.isFocusMode) return
      const data = read()
      const text = JSON.stringify(data)
      if (text === last) return
      last = text
      report.current(data)
    }
    const changed = () => check.current()
    const selection = () =>
      queueMicrotask(() => {
        const node = map.currentNode
        setSelected(node ? (node.nodeObj.parent ? 'topic' : 'root') : null)
      })

    map.bus.addListener('operation', changed)
    map.bus.addListener('operation', ({ name }) => {
      if (name !== 'beginEdit' && name !== 'addChild' && name !== 'insertSibling') return
      // Espera o tópico novo ser desenhado e selecionado.
      window.setTimeout(() => {
        if (mind.current !== map || !map.currentNode) return
        const small = map.scaleVal < READABLE
        if (small) map.scale(1)
        if (small || map.container.clientWidth < 768) map.scrollIntoView(map.currentNode, true)
      }, 50)
    })
    map.bus.addListener('changeDirection', changed)
    map.bus.addListener('selectNodes', selection)
    map.bus.addListener('selectNewNode', selection)
    map.bus.addListener('unselectNodes', selection)

    // Chega antes da biblioteca, que colaria os tópicos com qualquer HTML que viesse neles.
    const caixa = box.current!
    const paste = (event: ClipboardEvent) => {
      const topics = topicosColados(event.clipboardData?.getData('text/plain') ?? '')
      if (!topics) return
      event.preventDefault()
      event.stopPropagation()
      const parent = map.currentNode
      if (!parent || !topics.length) return
      void Promise.resolve(map.copyNodes(topics.map((nodeObj) => ({ nodeObj })) as Topic[], parent)).then(changed)
    }
    caixa.addEventListener('paste', paste, true)

    let alive = true
    void map.init(limparMapa(structuredClone(initial))).then(() => {
      if (!alive) return
      last = JSON.stringify(read())
      const { offsetWidth, offsetHeight } = map.nodes
      if (offsetWidth > box.current!.clientWidth || offsetHeight > box.current!.clientHeight) {
        map.scaleFit()
        if (map.scaleVal < READABLE) {
          map.scale(READABLE)
          map.toCenter()
        }
      }
      map.selectNode(map.findEle(map.nodeData.id))
      selection()
    })
    return () => {
      alive = false
      caixa.removeEventListener('paste', paste, true)
      finishEditing(map.container)
      check.current()
      mind.current = null
      map.destroy()
    }
    // O mapa é montado uma vez; a página usa "key" para trocar de mapa.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function act(action: (map: MindElixir) => unknown) {
    const map = mind.current
    if (!map) return
    finishEditing(box.current)
    void Promise.resolve(action(map)).then(() => check.current())
  }
  const target = (map: MindElixir) => map.currentNode ?? map.findEle(map.nodeData.id)

  const tools = [
    { label: 'Subtópico', hint: 'Novo subtópico (Tab)', icon: CornerDownRight, run: (m: MindElixir) => m.addChild(target(m)) },
    {
      label: 'Tópico',
      hint: 'Novo tópico no mesmo nível (Enter)',
      icon: ListPlus,
      run: (m: MindElixir) => (target(m).nodeObj.parent ? m.insertSibling('after', target(m)) : m.addChild(target(m))),
    },
    { label: 'Editar', hint: 'Editar texto (F2)', icon: Pencil, off: !selected, run: (m: MindElixir) => m.beginEdit(target(m)) },
    {
      label: 'Excluir',
      hint: 'Excluir tópico (Delete)',
      icon: Trash2,
      off: selected !== 'topic',
      run: (m: MindElixir) => m.removeNodes(m.currentNodes.filter((n) => n.nodeObj.parent)),
    },
    { label: 'Desfazer', hint: 'Desfazer (Ctrl+Z)', icon: Undo2, run: (m: MindElixir) => m.undo() },
    { label: 'Refazer', hint: 'Refazer (Ctrl+Y)', icon: Redo2, run: (m: MindElixir) => m.redo() },
    { label: 'Ajustar', hint: 'Ajustar à tela', icon: Maximize, run: (m: MindElixir) => m.scaleFit() },
  ]

  return (
    <div className="mapa-area">
      <div className="mapa-caixa">
        <div ref={box} className="mapa-tela" onKeyUp={() => check.current()} />
        <TintaMapa
          mapa={() => mind.current}
          inicial={ink.current}
          ativo={drawing}
          onSair={() => setDrawing(false)}
          onChange={(tracos) => {
            ink.current = tracos
            check.current()
          }}
        />
      </div>
      <div className="mapa-barra" role="toolbar" aria-label="Ferramentas do mapa">
        {tools.map(({ label, hint, icon: Icon, off, run }) => (
          <button key={label} type="button" title={hint} disabled={off} onClick={() => act(run)}>
            <Icon size={20} aria-hidden="true" />
            {label}
          </button>
        ))}
        <button type="button" title="Desenhar à mão livre sobre o mapa" aria-pressed={drawing} onClick={() => setDrawing((on) => !on)}>
          <PenLine size={20} aria-hidden="true" />
          Desenhar
        </button>
      </div>
    </div>
  )
}
