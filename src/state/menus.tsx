import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { menusRepo } from '../lib/repo'
import type { Menu, MenuDraft } from '../lib/types'

interface Menus {
  menus: Menu[]
  status: 'loading' | 'error' | 'ready'
  reload(): void
  create(draft: MenuDraft): Promise<Menu>
  update(id: string, draft: MenuDraft): Promise<void>
  remove(id: string): Promise<void>
  reorder(ids: string[]): Promise<void>
}

const Context = createContext<Menus | null>(null)

export function MenusProvider({ children }: { children: ReactNode }) {
  const [menus, setMenus] = useState<Menu[]>([])
  const [status, setStatus] = useState<Menus['status']>('loading')
  const [attempt, setAttempt] = useState(0)
  // Vários estudos criados em sequência (importação) não enxergam uns aos outros no estado: esta é a próxima posição livre.
  const nextPosition = useRef(0)

  useEffect(() => {
    let active = true
    setStatus('loading')
    menusRepo.list().then(
      (list) => {
        if (!active) return
        setMenus(list.sort((a, b) => a.position - b.position))
        setStatus('ready')
      },
      () => active && setStatus('error'),
    )
    return () => {
      active = false
    }
  }, [attempt])

  const reload = useCallback(() => setAttempt((n) => n + 1), [])

  async function create(draft: MenuDraft) {
    const position = Math.max(nextPosition.current, menus.reduce((max, m) => Math.max(max, m.position + 1), 0))
    nextPosition.current = position + 1
    const menu: Menu = { ...draft, id: crypto.randomUUID(), position }
    await menusRepo.save([menu])
    setMenus((list) => [...list, menu])
    return menu
  }

  async function update(id: string, draft: MenuDraft) {
    const current = menus.find((m) => m.id === id)
    if (!current) return
    const next = { ...current, ...draft }
    await menusRepo.save([next])
    setMenus((list) => list.map((m) => (m.id === id ? next : m)))
  }

  async function remove(id: string) {
    await menusRepo.remove([id])
    setMenus((list) => list.filter((m) => m.id !== id))
  }

  /** Mostra a nova ordem na hora e desfaz se a gravação falhar. */
  async function reorder(ids: string[]) {
    const previous = menus
    const next = ids.flatMap((id, position) => {
      const menu = previous.find((m) => m.id === id)
      return menu ? [{ ...menu, position }] : []
    })
    setMenus(next)
    try {
      await menusRepo.save(next)
    } catch (error) {
      setMenus(previous)
      throw error
    }
  }

  return (
    <Context.Provider value={{ menus, status, reload, create, update, remove, reorder }}>{children}</Context.Provider>
  )
}

export function useMenus() {
  const value = useContext(Context)
  if (!value) throw new Error('useMenus fora do MenusProvider')
  return value
}
