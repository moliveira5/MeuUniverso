import { goalsAfter, sessionsAfter, withDue } from '../lib/sync'
import type { Goal, StudySession } from '../lib/types'
import { useGoals, useSessions } from './studyData'

/** Grava as duas partes ao mesmo tempo; se uma falhar, desfaz a outra. */
async function both(first: () => Promise<void>, undoFirst: () => Promise<void>, second: () => Promise<void>, undoSecond: () => Promise<void>) {
  const [a, b] = await Promise.allSettled([first(), second()])
  if (a.status === 'fulfilled' && b.status === 'fulfilled') return
  if (a.status === 'fulfilled') await undoFirst().catch(() => {})
  if (b.status === 'fulfilled') await undoSecond().catch(() => {})
  throw a.status === 'rejected' ? a.reason : (b as PromiseRejectedResult).reason
}

/** Horários e metas ligados: concluir ou mover um atualiza o outro. */
export function useSynced() {
  const goals = useGoals()
  const sessions = useSessions()

  async function saveSessions(...changed: StudySession[]) {
    const linked = changed.some((s) => s.goal_id)
    if (linked && goals.status !== 'ready') throw new Error('Metas ainda não carregadas')
    const next = linked ? goalsAfter(changed, sessions.items, goals.items) : []
    if (!next.length) return sessions.save(...changed)
    const before = sessions.items.filter((s) => changed.some((c) => c.id === s.id))
    const beforeGoals = goals.items.filter((g) => next.some((n) => n.id === g.id))
    await both(
      () => sessions.save(...changed),
      () => sessions.save(...before),
      () => goals.save(...next),
      () => goals.save(...beforeGoals),
    )
  }

  async function saveGoal(edited: Goal) {
    const before = goals.items.find((g) => g.id === edited.id)
    const goal = before && before.due === edited.due ? withDue(before, edited) : edited
    if (before && sessions.status !== 'ready') throw new Error('Horários ainda não carregados')
    const next = before ? sessionsAfter(before, goal, sessions.items) : []
    if (!before || !next.length) return goals.save(goal)
    const beforeSessions = sessions.items.filter((s) => next.some((n) => n.id === s.id))
    await both(
      () => goals.save(goal),
      () => goals.save(before),
      () => sessions.save(...next),
      () => sessions.save(...beforeSessions),
    )
  }

  return { saveSessions, saveGoal }
}
