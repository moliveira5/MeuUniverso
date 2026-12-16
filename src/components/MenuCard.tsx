import type { CSSProperties } from 'react'
import { colorOf, iconOf } from '../lib/catalog'
import type { Menu } from '../lib/types'
import { Sphere } from './Sphere'

interface Props {
  menu: Pick<Menu, 'name' | 'description' | 'icon' | 'color'>
  /** Média do avanço das metas, de 0 a 1. */
  progress?: number
}

/** Face do cartão: usada no início e como prévia ao vivo no editor. */
export function MenuCard({ menu, progress }: Props) {
  const Icon = iconOf(menu.icon)
  return (
    <div className="cartao" style={{ '--cor': colorOf(menu.color) } as CSSProperties}>
      <Sphere color={menu.color} />
      <Icon className="cartao-icone" size={24} strokeWidth={1.6} aria-hidden="true" />
      <h2>{menu.name}</h2>
      {menu.description && <p>{menu.description}</p>}
      {progress !== undefined && (
        <div className="cartao-metas">
          <span>Metas: {Math.floor(progress * 100)}%</span>
          <progress value={progress} max={1} aria-hidden="true" />
        </div>
      )}
    </div>
  )
}
