import { useCallback, useEffect, useRef, useState } from 'react'
import { clearDraft, writeDraft, type Draft } from '../lib/drafts'

const DELAY = 800

/**
 * Grava a última mudança após uma pausa, ao sair da tela e ao minimizar o app.
 * Cada mudança precisa trazer o conteúdo completo: só a mais recente é gravada.
 * Até o banco confirmar, uma cópia fica neste aparelho (veja WithDraft).
 * "recovered" é o que sobrou de uma gravação anterior que falhou.
 */
export function useAutosave<C>(id: string, write: (change: C) => Promise<void>, recovered: C | null) {
  const [state, setState] = useState<'saved' | 'saving' | 'error'>('saved')
  const pending = useRef<Draft<C> | null>(null)
  const timer = useRef(0)
  const latest = useRef(write)
  latest.current = write

  const flush = useCallback(async () => {
    window.clearTimeout(timer.current)
    const next = pending.current
    if (!next) return
    pending.current = null
    try {
      await latest.current(next.change)
      if (!pending.current) {
        clearDraft(id)
        setState('saved')
      }
    } catch {
      pending.current ??= next
      setState('error')
    }
  }, [id])

  const change = useCallback(
    (value: C) => {
      pending.current = { change: value, at: Date.now() }
      writeDraft(id, pending.current)
      setState('saving')
      window.clearTimeout(timer.current)
      timer.current = window.setTimeout(() => void flush(), DELAY)
    },
    [id, flush],
  )

  const first = useRef(recovered)
  useEffect(() => {
    if (first.current) change(first.current)
    first.current = null
  }, [change])

  /** Esquece o que falta gravar: usado quando o item é excluído. */
  const discard = useCallback(() => {
    window.clearTimeout(timer.current)
    pending.current = null
    clearDraft(id)
  }, [id])

  useEffect(() => {
    const hidden = () => document.visibilityState === 'hidden' && void flush()
    const online = () => void flush()
    const leaving = (event: BeforeUnloadEvent) => {
      if (!pending.current) return
      void flush()
      event.preventDefault()
    }
    document.addEventListener('visibilitychange', hidden)
    window.addEventListener('beforeunload', leaving)
    window.addEventListener('online', online)
    return () => {
      document.removeEventListener('visibilitychange', hidden)
      window.removeEventListener('beforeunload', leaving)
      window.removeEventListener('online', online)
      void flush()
    }
  }, [flush])

  return { state, change, flush, discard }
}
