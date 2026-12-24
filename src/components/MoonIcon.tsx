import { moonOn } from '../lib/moon'

const R = 10

/**
 * Disco da lua na fase pedida (`cycle`: 0 = nova, 0,5 = cheia). Desenhado como no hemisfério sul,
 * onde a lua crescente é iluminada à esquerda e a minguante à direita.
 */
export function MoonIcon({ cycle, size = 16 }: { cycle: number; size?: number }) {
  const angle = (cycle < 0.5 ? cycle : 1 - cycle) * 2 * Math.PI
  const rx = Math.abs(Math.cos(angle)) * R
  const shape = `M12 ${12 - R} A${R} ${R} 0 0 0 12 ${12 + R} A${rx} ${R} 0 0 ${Math.cos(angle) > 0 ? 1 : 0} 12 ${12 - R} Z`
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" focusable="false">
      <circle cx="12" cy="12" r={R} fill="currentColor" opacity="0.18" />
      <circle cx="12" cy="12" r={R - 0.5} fill="none" stroke="currentColor" strokeWidth="1" opacity="0.4" />
      <path d={shape} fill="currentColor" transform={cycle < 0.5 ? undefined : 'translate(24 0) scale(-1 1)'} />
    </svg>
  )
}

/** Lua de um dia, em tamanho pequeno. As quatro fases principais ganham destaque. */
export function MoonMark({ day, size = 16 }: { day: string; size?: number }) {
  const moon = moonOn(day)
  return (
    <span className={moon.event ? 'lua fase' : 'lua'} title={moon.name}>
      <MoonIcon cycle={moon.cycle} size={size} />
    </span>
  )
}
