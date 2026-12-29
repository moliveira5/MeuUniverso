import { useState } from 'react'

interface Props {
  value: string
  onChange(day: string): void
  label: string
  className?: string
  disabled?: boolean
}

const VALID = /^20\d{2}-\d{2}-\d{2}$/

/** Data que pode ser recalculada pelo app: enquanto a pessoa digita, vale o que ela está escrevendo. */
export function DateField({ value, onChange, label, className, disabled }: Props) {
  const [draft, setDraft] = useState<string | null>(null)
  return (
    <input
      type="date"
      className={className}
      value={draft ?? value}
      min="2000-01-01"
      max="2099-12-31"
      disabled={disabled}
      aria-label={label}
      onChange={(e) => {
        setDraft(e.target.value)
        if (VALID.test(e.target.value)) onChange(e.target.value)
      }}
      onBlur={() => {
        if (draft === '') onChange('')
        setDraft(null)
      }}
    />
  )
}
