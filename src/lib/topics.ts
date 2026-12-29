import type { GoalTopic } from './types'

export const MAX_TOPICS = 300
export const MAX_TOPIC_TEXT = 300

const VALID_DAY = /^\d{4}-\d{2}-\d{2}$/

/** O tópico com outro dia; vazio tira a data. */
export function withDay({ day: _old, ...topic }: GoalTopic, day: string): GoalTopic {
  return day ? { ...topic, day } : topic
}

/** Lê o que veio do banco ou do navegador, sem confiar no formato. */
export function normalizeTopics(value: unknown): GoalTopic[] {
  if (!Array.isArray(value)) return []
  return value.flatMap((item, index) => {
    if (!item || typeof item !== 'object') return []
    const { id, text, group, done, day } = item as Record<string, unknown>
    if (typeof text !== 'string' || !text.trim()) return []
    // Sem id (listas gravadas antes da ligação com o calendário), vale a posição: é igual em todos os aparelhos.
    return [{ id: typeof id === 'string' && id ? id : `t${index}`, text, group: typeof group === 'string' ? group : '', done: done === true, ...(typeof day === 'string' && VALID_DAY.test(day) ? { day } : {}) }]
  })
}

/** Dá um id aos tópicos novos. */
export const withIds = (topics: GoalTopic[]) => topics.map((t) => (t.id ? t : { ...t, id: crypto.randomUUID() }))

/** Com tópicos, o total e o progresso da meta vêm deles. */
export const progressOf = (topics: GoalTopic[]) => ({
  topics,
  target: topics.length,
  done: topics.filter((t) => t.done).length,
})

/** Junta tópicos seguidos do mesmo assunto, mantendo a posição original de cada um. */
export function groupTopics(topics: GoalTopic[]) {
  const groups: { name: string; items: { topic: GoalTopic; index: number }[] }[] = []
  topics.forEach((topic, index) => {
    const last = groups[groups.length - 1]
    if (last && last.name === topic.group) last.items.push({ topic, index })
    else groups.push({ name: topic.group, items: [{ topic, index }] })
  })
  return groups
}

/** "Evals: como testar" vira assunto e explicação. */
export function splitTopic(text: string): [string, string] {
  const at = text.search(/:\s/)
  const lead = at > 0 ? text.slice(0, at) : ''
  const open = lead.split('(').length !== lead.split(')').length
  return lead && lead.length <= 90 && !open ? [lead, text.slice(at + 1).trim()] : [text, '']
}
