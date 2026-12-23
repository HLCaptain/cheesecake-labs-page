import { useSyncExternalStore } from 'react'

export type Top = 'statement' | 'jobs'

const key = 'landing-top'
const listeners = new Set<() => void>()
const known = (value?: string | null): value is Top => value === 'statement' || value === 'jobs'

/** The address decides (`?top=jobs`, before or after a #), else the last choice in this browser. */
function first(): Top {
  const asked = /[?&]top=(\w+)/.exec(window.location.href)?.[1]
  try {
    if (known(asked)) window.localStorage.setItem(key, asked)
    const stored = asked ?? window.localStorage.getItem(key)
    return known(stored) ? stored : 'statement'
  } catch {
    return known(asked) ? asked : 'statement'
  }
}

let top = first()

export function setTop(next: Top) {
  top = next
  try {
    window.localStorage.setItem(key, next)
  } catch {
    // The top still changes for this visit when browser storage is unavailable.
  }
  for (const listener of listeners) listener()
}

const onTop = (listener: () => void) => {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}
export const useTop = () => useSyncExternalStore(onTop, () => top)
