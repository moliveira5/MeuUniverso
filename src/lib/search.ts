import type { FileItem, Goal, LinkItem, Menu, MindMap, Notebook, NotePage, StudySession } from './types'
import { docPlain, mapTopics } from './text'

export type Kind = 'estudo' | 'caderno' | 'pagina' | 'mapa' | 'link' | 'arquivo' | 'meta' | 'horario'

export const KIND_LABEL: Record<Kind, string> = {
  estudo: 'Estudos',
  pagina: 'Páginas de cadernos',
  caderno: 'Cadernos',
  mapa: 'Mapas mentais',
  link: 'Links',
  arquivo: 'Arquivos',
  meta: 'Metas',
  horario: 'Horários',
}
/** Ordem em que os grupos aparecem. */
export const KIND_ORDER: Kind[] = ['estudo', 'caderno', 'pagina', 'mapa', 'meta', 'link', 'arquivo', 'horario']

export interface Entry {
  key: string
  kind: Kind
  title: string
  /** Texto de apoio onde também se procura (conteúdo, anotações, endereço…). */
  body: string
  menuId: string | null
  to: string
}

export interface Hit {
  entry: Entry
  /** Trecho do texto com o termo, quando o termo não está no título. */
  snippet: string
  score: number
}

/** Sem acento e sem diferença entre maiúsculas e minúsculas. */
export const plain = (text: string | null | undefined) => (text ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

export interface Source {
  menus: Menu[]
  notebooks: Notebook[]
  pages: NotePage[]
  maps: MindMap[]
  links: LinkItem[]
  files: FileItem[]
  goals: Goal[]
  sessions: StudySession[]
}

export function buildIndex({ menus, notebooks, pages, maps, links, files, goals, sessions }: Source): Entry[] {
  const menuName = (id: string | null) => menus.find((m) => m.id === id)?.name ?? ''
  const entries: Entry[] = []

  for (const m of menus) {
    entries.push({ key: `e${m.id}`, kind: 'estudo', title: m.name, body: m.description, menuId: m.id, to: `/m/${m.id}` })
  }
  for (const n of notebooks) {
    entries.push({ key: `c${n.id}`, kind: 'caderno', title: n.title, body: '', menuId: n.menu_id, to: `/m/${n.menu_id}/cadernos/${n.id}` })
  }
  for (const p of pages) {
    const book = notebooks.find((n) => n.id === p.notebook_id)
    if (!book) continue
    entries.push({
      key: `p${p.id}`,
      kind: 'pagina',
      title: p.title || 'Sem título',
      body: `${book.title}\n${docPlain(p.content)}`,
      menuId: book.menu_id,
      to: `/m/${book.menu_id}/cadernos/${book.id}/${p.id}`,
    })
  }
  for (const m of maps) {
    entries.push({ key: `m${m.id}`, kind: 'mapa', title: m.title, body: mapTopics(m.data).join('\n'), menuId: m.menu_id, to: `/m/${m.menu_id}/mapas/${m.id}` })
  }
  for (const g of goals) {
    entries.push({ key: `g${g.id}`, kind: 'meta', title: g.title, body: g.topics.length ? g.topics.map((t) => (t.group ? `${t.group}: ${t.text}` : t.text)).join('\n') : g.unit, menuId: g.menu_id, to: `/m/${g.menu_id}/plano` })
  }
  for (const l of links) {
    entries.push({ key: `l${l.id}`, kind: 'link', title: l.title, body: `${l.note}\n${l.url}`, menuId: l.menu_id, to: `/m/${l.menu_id}/links` })
  }
  for (const f of files) {
    entries.push({ key: `f${f.id}`, kind: 'arquivo', title: f.name, body: '', menuId: f.menu_id, to: `/m/${f.menu_id}/documentos` })
  }
  for (const s of sessions) {
    const name = menuName(s.menu_id)
    entries.push({
      key: `h${s.id}`,
      kind: 'horario',
      title: s.title || name || 'Horário geral',
      body: `${s.note}\n${name}`,
      menuId: s.menu_id,
      to: '/calendario',
    })
  }
  return entries
}

const CONTEXT = 48

/** Trecho curto do texto em volta da primeira ocorrência do termo. */
function snippetOf(text: string, at: number, length: number) {
  const start = Math.max(0, at - CONTEXT)
  const end = Math.min(text.length, at + length + CONTEXT)
  const piece = text.slice(start, end).replace(/\s+/g, ' ').trim()
  return `${start > 0 ? '…' : ''}${piece}${end < text.length ? '…' : ''}`
}

export function search(entries: Entry[], query: string): Hit[] {
  const q = plain(query.trim())
  if (q.length < 2) return []
  const words = q.split(/\s+/)
  const hits: Hit[] = []
  for (const entry of entries) {
    const title = plain(entry.title)
    const body = plain(entry.body)
    // Todas as palavras precisam aparecer, no título ou no corpo.
    if (!words.every((w) => title.includes(w) || body.includes(w))) continue
    const inTitle = words.every((w) => title.includes(w))
    let snippet = ''
    if (!inTitle) {
      const word = words.find((w) => !title.includes(w)) ?? words[0]
      const at = body.indexOf(word)
      // plain() mantém o tamanho do texto, então a posição vale para o original.
      snippet = at >= 0 ? snippetOf(entry.body, at, word.length) : ''
    }
    const exact = title === q ? 3 : title.startsWith(q) ? 2 : inTitle ? 1 : 0
    hits.push({ entry, snippet, score: exact })
  }
  return hits.sort((a, b) => b.score - a.score || a.entry.title.localeCompare(b.entry.title, 'pt-BR'))
}

/** Divide o texto nas partes que casam com o termo, para destacar. */
export function highlight(text: string, query: string): { text: string; match: boolean }[] {
  const words = plain(query.trim()).split(/\s+/).filter((w) => w.length >= 2)
  if (!words.length) return [{ text, match: false }]
  const flat = plain(text)
  const marked = new Array<boolean>(text.length).fill(false)
  for (const word of words) {
    for (let at = flat.indexOf(word); at >= 0; at = flat.indexOf(word, at + word.length)) {
      marked.fill(true, at, at + word.length)
    }
  }
  const parts: { text: string; match: boolean }[] = []
  for (let i = 0; i < text.length; i++) {
    const last = parts[parts.length - 1]
    if (last && last.match === marked[i]) last.text += text[i]
    else parts.push({ text: text[i], match: marked[i] })
  }
  return parts
}
