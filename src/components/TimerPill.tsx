import { NavLink } from 'react-router-dom'
import { Timer } from 'lucide-react'
import { useMenus } from '../state/menus'
import { clock, useTick, useTimer } from '../state/timer'

/** Aparece no topo enquanto há um cronômetro ligado ou pausado; leva à tela do cronômetro. */
export function TimerPill({ compact = false }: { compact?: boolean }) {
  const timer = useTimer()
  const { menus } = useMenus()
  useTick(timer.running)
  if (!timer.active) {
    return compact ? (
      <NavLink to="/cronometro" className="botao-icone" aria-label="Cronômetro" title="Cronômetro">
        <Timer size={20} />
      </NavLink>
    ) : null
  }
  const name = menus.find((m) => m.id === timer.active?.menuId)?.name ?? ''
  return (
    <NavLink to="/cronometro" className={timer.running ? 'pilula-tempo ligada' : 'pilula-tempo'} title={`Cronômetro ${timer.running ? 'rodando' : 'pausado'}: ${name}`}>
      <span className="ponto" aria-hidden="true" />
      <span>{clock(timer.elapsed())}</span>
      {!compact && name && <span className="pilula-nome">{name}</span>}
    </NavLink>
  )
}
