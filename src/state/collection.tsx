import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import type { Repo } from '../lib/repo'
import { supabase } from '../lib/supabase'

export interface Collection<T> {
  items: T[]
  status: 'loading' | 'error' | 'ready'
  reload(): void
  /** Lê o item completo, depois de terminar as gravações pendentes. */
  open(id: string): Promise<T | null>
  save(...items: T[]): Promise<void>
  remove(...ids: string[]): Promise<void>
  /** Descarta os itens de algo que acabou de ser excluído, como um estudo ou um caderno. */
  drop(match: (item: T) => boolean): Promise<void>
}

/** Estado compartilhado de uma lista de itens (links, mapas, metas, cadernos, páginas, horários). */
export function createCollection<T extends { id: string }>(repo: Repo<T>, order: (a: T, b: T) => number) {
  const Context = createContext<Collection<T> | null>(null)

  function Provider({ children }: { children: ReactNode }) {
    const [items, setItems] = useState<T[]>([])
    const [status, setStatus] = useState<Collection<T>['status']>('loading')
    const [attempt, setAttempt] = useState(0)
    // Gravações em fila: mudanças rápidas chegam ao banco na ordem em que foram feitas.
    const queue = useRef<Promise<unknown>>(Promise.resolve())

    useEffect(() => {
      let active = true
      setStatus('loading')
      repo.list().then(
        (list) => {
          if (!active) return
          setItems(list.sort(order))
          setStatus('ready')
        },
        () => active && setStatus('error'),
      )
      return () => {
        active = false
      }
    }, [attempt])

    const reload = useCallback(() => setAttempt((n) => n + 1), [])

    const open = useCallback((id: string) => queue.current.then(() => repo.get(id)), [])

    /** Troca os itens de mesmo id e acrescenta os novos. */
    const replace = (ids: string[], next: T[]) =>
      setItems((list) => [...list.filter((i) => !ids.includes(i.id)), ...next].sort(order))

    /** Mostra a mudança na hora e desfaz se a gravação falhar. */
    async function save(...changed: T[]) {
      const ids = changed.map((i) => i.id)
      const previous = items.filter((i) => ids.includes(i.id))
      replace(ids, changed.map(repo.light))
      const writing = queue.current.then(() => repo.save(changed))
      queue.current = writing.catch(() => {})
      try {
        await writing
      } catch (error) {
        replace(ids, previous)
        throw error
      }
    }

    async function remove(...ids: string[]) {
      await queue.current
      await repo.remove(ids)
      setItems((list) => list.filter((i) => !ids.includes(i.id)))
    }

    async function drop(match: (item: T) => boolean) {
      // No Supabase, o próprio banco apaga os itens junto com aquilo a que pertencem.
      if (!supabase) await repo.remove(items.filter(match).map((i) => i.id))
      setItems((list) => list.filter((i) => !match(i)))
    }

    return <Context.Provider value={{ items, status, reload, open, save, remove, drop }}>{children}</Context.Provider>
  }

  function useCollection() {
    const value = useContext(Context)
    if (!value) throw new Error('Coleção usada fora do StudyDataProvider')
    return value
  }

  return [Provider, useCollection] as const
}
