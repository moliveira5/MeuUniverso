import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { toDay } from '../lib/date'
import { useLogs } from './studyData'

/** O cronômetro guardado no aparelho: sobrevive a recarregar a página e funciona em qualquer tela. */
interface Saved {
  menuId: string
  /** Quando o trecho em andamento começou (ms); nulo = pausado. */
  startedAt: number | null
  /** Tempo já acumulado antes do trecho em andamento (ms). */
  before: number
  /** Quando o estudo começou, para registrar o dia certo. */
  began: string
}

const KEY = 'mu:cronometro'

function read(): Saved | null {
  try {
    const value = JSON.parse(localStorage.getItem(KEY) ?? 'null')
    return value && typeof value.menuId === 'string' && typeof value.before === 'number' ? value : null
  } catch {
    return null
  }
}

interface Timer {
  active: Saved | null
  running: boolean
  /** Tempo estudado até agora, em milissegundos. */
  elapsed(): number
  start(menuId: string): void
  pause(): void
  resume(): void
  discard(): void
  /** Grava o tempo (em segundos) e encerra. */
  finish(seconds: number): Promise<void>
}

const Context = createContext<Timer | null>(null)

export function TimerProvider({ children }: { children: ReactNode }) {
  const [active, setActive] = useState<Saved | null>(read)
  const logs = useLogs()

  const put = useCallback((next: Saved | null) => {
    setActive(next)
    if (next) localStorage.setItem(KEY, JSON.stringify(next))
    else localStorage.removeItem(KEY)
  }, [])

  // Outra aba mexeu no cronômetro.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => e.key === KEY && setActive(read())
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  const elapsed = () => (active ? active.before + (active.startedAt ? Date.now() - active.startedAt : 0) : 0)

  const timer: Timer = {
    active,
    running: !!active?.startedAt,
    elapsed,
    start: (menuId) => put({ menuId, startedAt: Date.now(), before: 0, began: new Date().toISOString() }),
    pause: () => active?.startedAt && put({ ...active, startedAt: null, before: elapsed() }),
    resume: () => active && !active.startedAt && put({ ...active, startedAt: Date.now() }),
    discard: () => put(null),
    async finish(seconds) {
      if (!active) return
      await logs.save({
        id: crypto.randomUUID(),
        menu_id: active.menuId,
        day: toDay(new Date(active.began)),
        seconds: Math.min(Math.max(Math.round(seconds), 1), 86_400),
        started_at: active.began,
        created_at: new Date().toISOString(),
      })
      put(null)
    },
  }

  return <Context.Provider value={timer}>{children}</Context.Provider>
}

export function useTimer() {
  const value = useContext(Context)
  if (!value) throw new Error('Cronômetro usado fora do TimerProvider')
  return value
}

/** Re-renderiza a cada segundo enquanto `on` for verdadeiro. */
export function useTick(on: boolean) {
  const [, setTick] = useState(0)
  useEffect(() => {
    if (!on) return
    const id = setInterval(() => setTick((n) => n + 1), 1000)
    return () => clearInterval(id)
  }, [on])
}

/** 3725000 → "01:02:05". */
export function clock(ms: number) {
  const total = Math.max(0, Math.floor(ms / 1000))
  const part = (n: number) => String(n).padStart(2, '0')
  return `${part(Math.floor(total / 3600))}:${part(Math.floor((total % 3600) / 60))}:${part(total % 60)}`
}
