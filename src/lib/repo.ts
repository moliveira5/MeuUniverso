import { normalizeTools } from './catalog'
import { supabase } from './supabase'
import { normalizeTopics, progressOf } from './topics'
import type { FileItem, Goal, LinkItem, Menu, MindMap, NewsSaved, Notebook, NotePage, StudyLog, StudySession } from './types'

/** Toda leitura e gravação passa por aqui: Supabase ou, na demonstração, este navegador. */
export interface Repo<T> {
  /** Não traz os campos pesados (veja "heavy"). */
  list(): Promise<T[]>
  /** Traz o item completo. */
  get(id: string): Promise<T | null>
  /** Grava só os campos presentes: um item sem os campos pesados não os apaga. */
  save(items: T[]): Promise<void>
  remove(ids: string[]): Promise<void>
  /** Remove os campos pesados de um item. */
  light(item: T): T
}

/** O Supabase devolve no máximo 1000 linhas por consulta. */
const PAGE = 1000
/** Muitos ids de uma vez deixariam o endereço da consulta longo demais. */
const BATCH = 100

interface Config<T> {
  table: string
  columns: string
  /** Campos grandes, lidos apenas quando o item é aberto. */
  heavy?: (keyof T & string)[]
  parse?(row: T): T
}

function createRepo<T extends { id: string }>({ table, columns, heavy = [], parse = (row) => row }: Config<T>): Repo<T> {
  const light = (item: T) => {
    if (!heavy.length) return item
    const copy = { ...item }
    for (const field of heavy) delete copy[field]
    return copy
  }

  if (supabase) {
    const db = supabase
    return {
      light,
      async list() {
        const rows: T[] = []
        for (;;) {
          const { data, error } = await db.from(table).select(columns).order('id').range(rows.length, rows.length + PAGE - 1)
          if (error) throw error
          rows.push(...(data as unknown as T[]))
          if (data.length < PAGE) return rows.map(parse)
        }
      },
      async get(id) {
        const all = [columns, ...heavy].join(', ')
        const { data, error } = await db.from(table).select(all).eq('id', id).maybeSingle()
        if (error) throw error
        return data ? parse(data as unknown as T) : null
      },
      async save(items) {
        if (!items.length) return
        const { error } = await db.from(table).upsert(items)
        if (error) throw error
      },
      async remove(ids) {
        for (let i = 0; i < ids.length; i += BATCH) {
          const { error } = await db.from(table).delete().in('id', ids.slice(i, i + BATCH))
          if (error) throw error
        }
      },
    }
  }

  const key = `mu:demo:${table}`
  const read = (): T[] => {
    try {
      const data = JSON.parse(localStorage.getItem(key) ?? '[]')
      return Array.isArray(data) ? data.map(parse) : []
    } catch {
      return []
    }
  }
  const write = (items: T[]) => localStorage.setItem(key, JSON.stringify(items))
  return {
    light,
    async list() {
      return read().map(light)
    },
    async get(id) {
      return read().find((item) => item.id === id) ?? null
    },
    async save(items) {
      const map = new Map(read().map((item) => [item.id, item]))
      for (const item of items) map.set(item.id, { ...map.get(item.id), ...item })
      write([...map.values()])
    },
    async remove(ids) {
      write(read().filter((item) => !ids.includes(item.id)))
    },
  }
}

export const menusRepo = createRepo<Menu>({
  table: 'menus',
  columns: 'id, name, description, icon, color, position, tools',
  parse: (row) => ({ ...row, tools: normalizeTools(row.tools) }),
})

export const linksRepo = createRepo<LinkItem>({
  table: 'links',
  columns: 'id, menu_id, url, title, note, created_at',
})

export const filesRepo = createRepo<FileItem>({
  table: 'drive_files',
  columns: 'id, menu_id, drive_id, name, mime, size, link, created_at',
})

export const mapsRepo = createRepo<MindMap>({
  table: 'mind_maps',
  columns: 'id, menu_id, title, data, created_at, updated_at',
})

export const goalsRepo = createRepo<Goal>({
  table: 'goals',
  columns: 'id, menu_id, title, unit, target, done, due, topics, created_at',
  parse: (row) => {
    const topics = normalizeTopics(row.topics)
    return { ...row, topics, ...(topics.length ? progressOf(topics) : {}) }
  },
})

export const notebooksRepo = createRepo<Notebook>({
  table: 'notebooks',
  columns: 'id, menu_id, title, created_at',
})

export const pagesRepo = createRepo<NotePage>({
  table: 'note_pages',
  columns: 'id, notebook_id, title, position, created_at, updated_at',
  heavy: ['content'],
})

export const logsRepo = createRepo<StudyLog>({
  table: 'study_logs',
  columns: 'id, menu_id, day, seconds, started_at, created_at',
})

export const sessionsRepo = createRepo<StudySession>({
  table: 'study_sessions',
  columns: 'id, menu_id, notebook_id, series_id, goal_id, topic_id, title, note, day, starts, ends, done, created_at',
  // O banco devolve os horários com segundos.
  parse: (row) => ({ ...row, goal_id: row.goal_id ?? null, topic_id: row.topic_id ?? null, starts: row.starts.slice(0, 5), ends: row.ends.slice(0, 5) }),
})

export const newsSavedRepo = createRepo<NewsSaved>({
  table: 'news_saved',
  columns: 'id, title, summary, source, url, topic, day, created_at',
})
