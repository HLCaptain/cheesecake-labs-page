import { useSyncExternalStore } from 'react'

/**
 * System theme unless the visitor pinned light or dark. The inline script in
 * index.html applies the same rule before the first paint; keep the two in step.
 */
export type ThemeChoice = 'system' | 'light' | 'dark'

const key = 'color-scheme'
const listeners = new Set<() => void>()
let choice: ThemeChoice = 'system'

const dark = typeof window === 'undefined' ? null : window.matchMedia('(prefers-color-scheme: dark)')

function stored(): ThemeChoice {
  try {
    const value = window.localStorage.getItem(key)
    return value === 'light' || value === 'dark' ? value : 'system'
  } catch {
    return 'system'
  }
}

function apply() {
  document.documentElement.dataset.theme = choice === 'system' ? (dark?.matches ? 'dark' : 'light') : choice
  listeners.forEach((listener) => listener())
}

export function startTheme() {
  choice = stored()
  apply()
  dark?.addEventListener('change', apply)
  window.addEventListener('storage', (event) => {
    if (event.key !== key && event.key !== null) return
    choice = stored()
    apply()
  })
}

export function setTheme(next: ThemeChoice) {
  choice = next
  try {
    if (next === 'system') window.localStorage.removeItem(key)
    else window.localStorage.setItem(key, next)
  } catch {
    // The theme still changes for this visit when browser storage is unavailable.
  }
  apply()
}

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}

export const useThemeChoice = () => useSyncExternalStore(subscribe, () => choice, () => 'system' as ThemeChoice)
