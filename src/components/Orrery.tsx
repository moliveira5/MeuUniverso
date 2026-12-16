import { useSyncExternalStore } from 'react'
import { colorOf } from '../lib/catalog'
import type { Menu } from '../lib/types'

const MAX = 6
const CX = 260
const CY = 130
const motion = matchMedia('(prefers-reduced-motion: reduce)')
const watch = (notify: () => void) => {
  motion.addEventListener('change', notify)
  return () => motion.removeEventListener('change', notify)
}

/** Sistema solar decorativo: cada um dos primeiros menus vira um planeta em órbita. */
export function Orrery({ menus }: { menus: Menu[] }) {
  const still = useSyncExternalStore(watch, () => motion.matches)
  const planets = menus.slice(0, MAX)
  const count = Math.max(planets.length, 3)

  return (
    <svg className="sistema" viewBox="0 0 520 260" aria-hidden="true">
      <defs>
        <radialGradient id="sol">
          <stop offset="0" stopColor="#fff3d4" />
          <stop offset="0.5" stopColor="#ecc477" />
          <stop offset="1" stopColor="#c08a3a" />
        </radialGradient>
        <radialGradient id="brilho">
          <stop offset="0" stopColor="#e6bd70" stopOpacity="0.5" />
          <stop offset="1" stopColor="#e6bd70" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="noite" cx="0.3" cy="0.28" r="0.85">
          <stop offset="0.35" stopColor="#070a18" stopOpacity="0" />
          <stop offset="1" stopColor="#070a18" stopOpacity="0.8" />
        </radialGradient>
      </defs>
      <g transform={`rotate(-10 ${CX} ${CY})`}>
        {Array.from({ length: count }, (_, i) => {
          const rx = 78 + (i * 162) / (count - 1)
          const ry = rx * 0.38
          const planet = planets[i]
          const turn = (i * 0.618 + 0.12) % 1
          const seconds = 90 + i * 45
          const angle = Math.PI + turn * 2 * Math.PI
          const path = `M${CX - rx} ${CY}a${rx} ${ry} 0 1 1 ${2 * rx} 0a${rx} ${ry} 0 1 1 ${-2 * rx} 0`
          const size = 7 + ((i * 2) % 5)
          return (
            <g key={planet?.id ?? i}>
              <path className="orbita" d={path} />
              {planet && (
                <g transform={still ? `translate(${CX + rx * Math.cos(angle)} ${CY + ry * Math.sin(angle)})` : undefined}>
                  <circle r={size} style={{ fill: colorOf(planet.color) }} />
                  <circle r={size + 0.2} fill="url(#noite)" />
                  {!still && (
                    <animateMotion dur={`${seconds}s`} begin={`${-turn * seconds}s`} repeatCount="indefinite" path={path} />
                  )}
                </g>
              )}
            </g>
          )
        })}
        <circle cx={CX} cy={CY} r="58" fill="url(#brilho)" />
        <circle cx={CX} cy={CY} r="17" fill="url(#sol)" />
      </g>
    </svg>
  )
}
