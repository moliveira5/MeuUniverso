import { useSyncExternalStore } from 'react'

export type Preference = 'auto' | 'claro' | 'escuro'

const KEY = 'mu:tema'
const device = matchMedia('(prefers-color-scheme: dark)')
const listeners = new Set<() => void>()

function stored(): Preference {
  const value = localStorage.getItem(KEY)
  return value === 'claro' || value === 'escuro' ? value : 'auto'
}

let preference = stored()
const isDark = () => (preference === 'auto' ? device.matches : preference === 'escuro')

function apply() {
  document.documentElement.dataset.tema = isDark() ? 'escuro' : 'claro'
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', isDark() ? '#0a0d17' : '#f4f5f9')
  listeners.forEach((notify) => notify())
}

device.addEventListener('change', apply)
apply()

export function setPreference(value: Preference) {
  preference = value
  if (value === 'auto') localStorage.removeItem(KEY)
  else localStorage.setItem(KEY, value)
  apply()
}

const subscribe = (notify: () => void) => {
  listeners.add(notify)
  return () => listeners.delete(notify)
}

export function useTheme() {
  return {
    preference: useSyncExternalStore(subscribe, () => preference),
    dark: useSyncExternalStore(subscribe, isDark),
  }
}
