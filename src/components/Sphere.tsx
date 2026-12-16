import { useId } from 'react'
import { COLORS, colorOf } from '../lib/catalog'

const KINDS = ['anel', 'faixas', 'lua'] as const
const BANDS = [
  [-30, 9, 0.16],
  [-14, 5, 0.1],
  [-3, 12, 0.2],
  [15, 6, 0.12],
  [26, 8, 0.18],
]

/** Planeta grande, desenhado com luz e sombra. A cor define se ele tem anel, faixas ou lua. */
export function Sphere({ color, className }: { color: string; className?: string }) {
  const id = useId()
  const cor = colorOf(color)
  const kind = KINDS[Math.max(0, Object.keys(COLORS).indexOf(color)) % KINDS.length]
  const mix = (amount: number, other: string) => `color-mix(in oklab, ${cor} ${amount}%, ${other})`

  return (
    <svg className={className ? `esfera ${className}` : 'esfera'} viewBox="-60 -60 120 120" aria-hidden="true">
      <defs>
        <radialGradient id={`${id}l`} cx="0.34" cy="0.28" r="0.8">
          <stop offset="0" style={{ stopColor: mix(45, 'white') }} />
          <stop offset="0.38" style={{ stopColor: cor }} />
          <stop offset="1" style={{ stopColor: mix(48, '#0b1026') }} />
        </radialGradient>
        <radialGradient id={`${id}s`} cx="0.32" cy="0.26" r="0.86">
          <stop offset="0.45" stopColor="#070a18" stopOpacity="0" />
          <stop offset="0.8" stopColor="#070a18" stopOpacity="0.32" />
          <stop offset="1" stopColor="#070a18" stopOpacity="0.68" />
        </radialGradient>
        <radialGradient id={`${id}h`}>
          <stop offset="0.62" style={{ stopColor: cor }} stopOpacity="0.34" />
          <stop offset="1" style={{ stopColor: cor }} stopOpacity="0" />
        </radialGradient>
        <clipPath id={`${id}c`}>
          <circle r="37" />
        </clipPath>
      </defs>
      <circle r="56" fill={`url(#${id}h)`} />
      {kind === 'anel' && <Ring color={mix(55, 'white')} back />}
      <circle r="37" fill={`url(#${id}l)`} />
      <g clipPath={`url(#${id}c)`} transform="rotate(-20)">
        {kind !== 'lua' ? (
          BANDS.map(([y, height, opacity]) => (
            <ellipse key={y} cx="0" cy={y} rx="46" ry={height / 2} fill={mix(30, '#0b1026')} opacity={opacity} />
          ))
        ) : (
          <g fill={mix(35, '#0b1026')} opacity="0.2">
            <circle cx="-12" cy="-9" r="7" />
            <circle cx="9" cy="5" r="10" />
            <circle cx="-15" cy="15" r="4.5" />
            <circle cx="14" cy="-18" r="4" />
          </g>
        )}
      </g>
      <circle r="37.3" fill={`url(#${id}s)`} />
      {kind === 'anel' && <Ring color={mix(55, 'white')} />}
      {kind === 'lua' && (
        <g transform="translate(43 -27)">
          <circle r="6" fill="#d5d9e6" />
          <circle r="6.2" fill={`url(#${id}s)`} />
        </g>
      )}
    </svg>
  )
}

function Ring({ color, back = false }: { color: string; back?: boolean }) {
  const arc = (rx: number, ry: number) => `M${-rx} 0A${rx} ${ry} 0 0 ${back ? 1 : 0} ${rx} 0`
  return (
    <g transform="rotate(-20)" fill="none" style={{ stroke: color }}>
      <path d={arc(52, 11)} strokeWidth="4.5" opacity={back ? 0.28 : 0.5} />
      <path d={arc(57, 13)} strokeWidth="1" opacity={back ? 0.45 : 0.85} />
    </g>
  )
}
