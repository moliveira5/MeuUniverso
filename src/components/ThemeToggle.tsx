import { Moon, Sun } from 'lucide-react'
import { setPreference, useTheme } from '../state/theme'

/** Mostra o tema para o qual o botão vai mudar. */
export function ThemeToggle({ compact = false }: { compact?: boolean }) {
  const { dark } = useTheme()
  const label = dark ? 'Modo claro' : 'Modo escuro'
  const Icon = dark ? Sun : Moon
  return (
    <button
      type="button"
      className={compact ? 'botao-icone' : 'tema'}
      onClick={() => setPreference(dark ? 'claro' : 'escuro')}
      aria-label={label}
      title={label}
    >
      <Icon size={20} aria-hidden="true" />
      {!compact && <span>{label}</span>}
    </button>
  )
}
