import { fromDay, today } from '../lib/date'
import { DateField } from './DateField'
import { groupTopics, splitTopic } from '../lib/topics'
import type { GoalTopic } from '../lib/types'

interface Props {
  topics: GoalTopic[]
  /** Sem esta função, a lista é só para leitura. */
  onToggle?(index: number): void
  /** Permite trocar o dia de cada tópico ainda não feito. */
  onDay?(index: number, day: string): void
}

const dayText = (day: string) =>
  fromDay(day).toLocaleDateString('pt-BR', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: day.slice(0, 4) === today().slice(0, 4) ? undefined : 'numeric',
  })

function GroupName({ name }: { name: string }) {
  const [lead, detail] = splitTopic(name)
  return (
    <h3>
      {lead}
      {detail && <small>{detail}</small>}
    </h3>
  )
}

/** Tópicos de uma meta, separados por assunto. */
export function TopicList({ topics, onToggle, onDay }: Props) {
  return (
    <div className="topicos">
      {groupTopics(topics).map(({ name, items }) => (
        <div key={items[0].index} className={name ? 'topicos-grupo' : undefined}>
          {name && <GroupName name={name} />}
          <ul>
            {items.map(({ topic, index }) => {
              const [lead, detail] = splitTopic(topic.text)
              const content = (
                <span>
                  <b>{lead}</b>
                  {detail && <small>{detail}</small>}
                  {topic.day && !onDay && (
                    <small className={!topic.done && topic.day < today() ? 'topico-dia erro' : 'topico-dia'}>{dayText(topic.day)}</small>
                  )}
                </span>
              )
              return (
                <li key={index} className={`${topic.done ? 'feito' : ''} ${onDay ? 'com-data' : ''}`}>
                  {onToggle ? (
                    <label>
                      <input type="checkbox" checked={topic.done} onChange={() => onToggle(index)} />
                      {content}
                    </label>
                  ) : (
                    content
                  )}
                  {onDay && !topic.done && (
                    <DateField value={topic.day ?? ''} onChange={(day) => onDay(index, day)} label={`Data de ${lead}`} />
                  )}
                </li>
              )
            })}
          </ul>
        </div>
      ))}
    </div>
  )
}
