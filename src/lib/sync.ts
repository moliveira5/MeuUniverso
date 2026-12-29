import { addDays, daysBetween } from './date'
import { progressOf } from './topics'
import type { Goal, StudySession } from './types'

/** O horário de um tópico; metas sem lista usam topic_id vazio. */
const sameTopic = (s: StudySession, goalId: string, topicId: string | null) => s.goal_id === goalId && s.topic_id === topicId

const latest = (days: string[]) => days.reduce((a, b) => (b > a ? b : a), '')
const lastDay = (goal: Goal) => latest(goal.topics.flatMap((t) => (t.day ? [t.day] : [])))

/** O prazo acompanha o plano só quando era o dia do último tópico; um prazo escolhido à mão fica. */
export function withDue(before: Goal, after: Goal): Goal {
  return before.due && before.due === lastDay(before) ? { ...after, due: lastDay(after) || before.due } : after
}

/**
 * Metas que mudam porque horários foram concluídos ou movidos.
 * Um tópico longo pode ter vários horários: só fica feito quando todos estiverem.
 */
export function goalsAfter(changed: StudySession[], before: StudySession[], goals: Goal[]): Goal[] {
  const old = new Map(before.map((s) => [s.id, s]))
  const all = [...before.filter((s) => !changed.some((c) => c.id === s.id)), ...changed]
  const result = new Map<string, Goal>()
  for (const session of changed) {
    const previous = old.get(session.id)
    if (!session.goal_id || !previous) continue
    const doneChanged = previous.done !== session.done
    const dayChanged = previous.day !== session.day
    if (!doneChanged && !dayChanged) continue
    const goal = result.get(session.goal_id) ?? goals.find((g) => g.id === session.goal_id)
    if (!goal) continue
    const linked = all.filter((s) => sameTopic(s, goal.id, session.topic_id))
    const done = linked.every((s) => s.done)
    if (!session.topic_id) {
      if (!goal.topics.length && doneChanged) result.set(goal.id, { ...goal, done: done ? goal.target : 0 })
      continue
    }
    if (!goal.topics.some((t) => t.id === session.topic_id)) continue
    const topics = goal.topics.map((t) =>
      t.id === session.topic_id
        ? { ...t, ...(doneChanged ? { done } : {}), ...(dayChanged ? { day: latest(linked.map((s) => s.day)) } : {}) }
        : t,
    )
    result.set(goal.id, { ...goal, ...progressOf(topics) })
  }
  return [...result.values()].map((after) => withDue(goals.find((g) => g.id === after.id)!, after))
}

/** Horários que mudam porque a meta foi editada ou teve tópicos marcados. */
export function sessionsAfter(before: Goal, after: Goal, sessions: StudySession[]): StudySession[] {
  return sessions
    .filter((s) => s.goal_id === after.id)
    .flatMap((s) => {
      const next = { ...s }
      if (before.menu_id !== after.menu_id && s.menu_id === before.menu_id) {
        next.menu_id = after.menu_id
        next.notebook_id = null
      }
      if (s.topic_id) {
        const old = before.topics.find((t) => t.id === s.topic_id)
        const topic = after.topics.find((t) => t.id === s.topic_id)
        if (old && topic) {
          if (old.done !== topic.done) next.done = topic.done
          if (topic.day && old.day !== topic.day) {
            // As partes de um tópico longo andam juntas.
            const last = latest(sessions.filter((x) => sameTopic(x, after.id, s.topic_id)).map((x) => x.day))
            next.day = addDays(s.day, daysBetween(last, topic.day))
          }
        }
      } else if (!after.topics.length) {
        const complete = after.done >= after.target
        if (before.done >= before.target !== complete) next.done = complete
      }
      const same = next.done === s.done && next.day === s.day && next.menu_id === s.menu_id
      return same ? [] : [next]
    })
}
