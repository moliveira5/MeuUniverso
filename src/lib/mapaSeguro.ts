import type { MindElixirData, NodeObj } from 'mind-elixir'

/**
 * A biblioteca do mapa aceita campos que viram HTML, link ou imagem na página (dangerouslySetInnerHTML,
 * icons, hyperLink, image, style). O app não usa nenhum deles, então só passam os campos conhecidos:
 * um tópico colado de um site qualquer não consegue trazer código nem conteúdo falso.
 */

const ID = /^[\w-]{1,64}$/
const COR = /^(#[0-9a-f]{3,8}|var\(--[\w-]+\))$/i

function limparTopico(valor: unknown): NodeObj | null {
  if (!valor || typeof valor !== 'object') return null
  const n = valor as Record<string, unknown>
  const limpo: NodeObj = {
    id: typeof n.id === 'string' && ID.test(n.id) ? n.id : crypto.randomUUID(),
    topic: typeof n.topic === 'string' ? n.topic : '',
    children: limparTopicos(n.children),
  }
  if (typeof n.expanded === 'boolean') limpo.expanded = n.expanded
  if (n.direction === 0 || n.direction === 1) limpo.direction = n.direction
  if (typeof n.branchColor === 'string' && COR.test(n.branchColor)) limpo.branchColor = n.branchColor
  return limpo
}

export function limparTopicos(valor: unknown): NodeObj[] {
  return Array.isArray(valor) ? valor.map(limparTopico).filter((n) => n !== null) : []
}

/** Mapa vindo do banco ou de um rascunho. */
export function limparMapa<T extends MindElixirData>(dados: T): T {
  return { ...dados, nodeData: limparTopico(dados.nodeData) ?? { id: crypto.randomUUID(), topic: '', children: [] } }
}

/** Tópicos copiados de um mapa. Devolve null quando o texto colado é outra coisa. */
export function topicosColados(texto: string): NodeObj[] | null {
  try {
    const colado = JSON.parse(texto)
    return colado?.magic === 'MIND-ELIXIR-WAIT-COPY' ? limparTopicos(colado.data) : null
  } catch {
    return null
  }
}
