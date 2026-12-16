import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import type { Menu, ToolId } from '../lib/types'
import { Planet } from './Planet'

/** Bloco de um estudo nas páginas que reúnem tudo. O título leva à aba correspondente. */
export function StudyGroup({ menu, tool, children }: { menu: Menu; tool: ToolId; children: ReactNode }) {
  return (
    <section className="grupo">
      <h2>
        <Link to={`/m/${menu.id}/${tool}`}>
          <Planet icon={menu.icon} color={menu.color} size={32} />
          {menu.name}
        </Link>
      </h2>
      {children}
    </section>
  )
}
