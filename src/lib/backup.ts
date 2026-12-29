import { supabase } from './supabase'
import { toDay } from './date'
import { normalizeTopics } from './topics'
import { docMarkdown, mapOutline } from './text'
import type { JSONContent } from '@tiptap/react'

export const TABLES = ['menus', 'links', 'drive_files', 'mind_maps', 'goals', 'notebooks', 'note_pages', 'study_sessions', 'study_logs'] as const
export type TableName = (typeof TABLES)[number]
type Row = Record<string, unknown> & { id: string }
export type Dump = Record<TableName, Row[]>

const PAGE = 1000

/** Todas as linhas de uma tabela, com todos os campos (inclusive os pesados). */
export async function readTable(table: TableName): Promise<Row[]> {
  if (!supabase) {
    try {
      const data = JSON.parse(localStorage.getItem(`mu:demo:${table}`) ?? '[]')
      return Array.isArray(data) ? data : []
    } catch {
      return []
    }
  }
  const rows: Row[] = []
  for (;;) {
    const { data, error } = await supabase.from(table).select('*').order('id').range(rows.length, rows.length + PAGE - 1)
    if (error) {
      // Tabela que ainda não foi criada no banco (cronômetro) conta como vazia.
      if (error.code === '42P01' || error.code === 'PGRST205') return rows
      throw error
    }
    rows.push(...(data as Row[]))
    if (data.length < PAGE) return rows
  }
}

export async function readAll(): Promise<Dump> {
  const dump = {} as Dump
  for (const table of TABLES) {
    // Sem o identificador da conta: a cópia é dos dados, não de quem a gerou.
    dump[table] = (await readTable(table)).map(({ user_id: _user, ...rest }) => rest as Row)
  }
  return dump
}

export function backupJson(dump: Dump) {
  return JSON.stringify({ app: 'MeuUniverso', versao: 1, exportadoEm: new Date().toISOString(), tabelas: dump }, null, 2)
}

const text = (v: unknown) => (typeof v === 'string' ? v : '')
const byDate = (a: Row, b: Row) => text(a.created_at).localeCompare(text(b.created_at))

/** Cópia para leitura: estudos, metas, links, arquivos, cadernos, mapas e horários em Markdown. */
export function backupMarkdown(dump: Dump) {
  const out: string[] = [`# MeuUniverso — cópia de ${new Date().toLocaleDateString('pt-BR')}`, '']
  const menus = [...dump.menus].sort((a, b) => Number(a.position) - Number(b.position))

  for (const menu of menus) {
    out.push(`## ${text(menu.name)}`, '')
    if (text(menu.description)) out.push(text(menu.description), '')
    const mine = (rows: Row[]) => rows.filter((r) => r.menu_id === menu.id).sort(byDate)

    const goals = mine(dump.goals)
    if (goals.length) {
      out.push('### Metas', '')
      for (const g of goals) {
        out.push(`- ${text(g.title)}: ${g.done}/${g.target} ${text(g.unit)}${g.due ? ` (até ${text(g.due)})` : ''}`)
        for (const t of normalizeTopics(g.topics)) out.push(`  - [${t.done ? 'x' : ' '}] ${t.group ? `${t.group}: ` : ''}${t.text}`)
      }
      out.push('')
    }

    const links = mine(dump.links)
    if (links.length) {
      out.push('### Links', '')
      for (const l of links) out.push(`- [${text(l.title)}](${text(l.url)})${l.note ? ` — ${text(l.note)}` : ''}`)
      out.push('')
    }

    const files = mine(dump.drive_files)
    if (files.length) {
      out.push('### Arquivos (no seu Google Drive)', '')
      for (const f of files) out.push(`- [${text(f.name)}](${text(f.link)})`)
      out.push('')
    }

    for (const book of mine(dump.notebooks)) {
      out.push(`### Caderno: ${text(book.title)}`, '')
      const pages = dump.note_pages.filter((p) => p.notebook_id === book.id).sort((a, b) => Number(a.position) - Number(b.position))
      for (const page of pages) {
        out.push(`#### ${text(page.title) || 'Sem título'}`, '', docMarkdown(page.content as JSONContent | undefined), '')
      }
    }

    for (const map of mine(dump.mind_maps)) {
      out.push(`### Mapa mental: ${text(map.title)}`, '', mapOutline(map.data), '')
    }
  }

  const sessions = [...dump.study_sessions].sort((a, b) => text(a.day).localeCompare(text(b.day)) || text(a.starts).localeCompare(text(b.starts)))
  if (sessions.length) {
    out.push('## Calendário', '')
    const name = (id: unknown) => text(menus.find((m) => m.id === id)?.name)
    for (const s of sessions) {
      const label = text(s.title) || name(s.menu_id) || 'Horário geral'
      out.push(`- ${text(s.day)} ${text(s.starts).slice(0, 5)}–${text(s.ends).slice(0, 5)}: ${label}${s.done ? ' ✔' : ''}`)
    }
    out.push('')
  }

  const logs = [...dump.study_logs].sort((a, b) => text(a.day).localeCompare(text(b.day)))
  if (logs.length) {
    out.push('## Tempo estudado (cronômetro)', '')
    for (const l of logs) {
      const minutes = Math.round(Number(l.seconds) / 60)
      out.push(`- ${text(l.day)}: ${minutes} min — ${text(menus.find((m) => m.id === l.menu_id)?.name) || 'sem estudo'}`)
    }
    out.push('')
  }

  return out.join('\n').replace(/\n{3,}/g, '\n\n')
}

/** Entrega o conteúdo como arquivo para baixar. */
export function download(name: string, content: string, mime: string) {
  const url = URL.createObjectURL(new Blob([content], { type: `${mime};charset=utf-8` }))
  const link = document.createElement('a')
  link.href = url
  link.download = name
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

export const backupName = (extension: string) => `meuuniverso-${toDay(new Date())}.${extension}`
