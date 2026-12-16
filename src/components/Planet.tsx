import type { CSSProperties } from 'react'
import { colorOf, iconOf } from '../lib/catalog'

interface Props {
  icon: string
  color: string
  size?: number
}

/** Versão pequena do planeta, com o ícone, usada em listas e na navegação. */
export function Planet({ icon, color, size = 32 }: Props) {
  const Icon = iconOf(icon)
  const style = { '--cor': colorOf(color), '--tam': `${size}px` } as CSSProperties
  return (
    <span className="planeta" style={style} aria-hidden="true">
      <Icon size={Math.round(size * 0.54)} strokeWidth={2} />
    </span>
  )
}
