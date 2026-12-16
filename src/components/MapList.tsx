import { ChevronRight, Network } from 'lucide-react'
import type { NodeObj } from 'mind-elixir'
import { Link } from 'react-router-dom'
import { shortDate } from '../lib/date'
import type { MindMap } from '../lib/types'

const countTopics = (node: NodeObj): number =>
  (node.children ?? []).reduce((total, child) => total + 1 + countTopics(child), 0)

export function MapList({ maps }: { maps: MindMap[] }) {
  return (
    <div className="atalhos">
      {maps.map((map) => {
        const topics = countTopics(map.data.nodeData)
        const edited = shortDate(new Date(map.updated_at))
        return (
          <Link key={map.id} to={`/m/${map.menu_id}/mapas/${map.id}`}>
            <Network size={24} strokeWidth={1.75} aria-hidden="true" />
            <span>
              <strong>{map.title}</strong>
              <small>
                {topics} {topics === 1 ? 'tópico' : 'tópicos'}, editado em {edited}
              </small>
            </span>
            <ChevronRight className="seta" size={18} aria-hidden="true" />
          </Link>
        )
      })}
    </div>
  )
}
