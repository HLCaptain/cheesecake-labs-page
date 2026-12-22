import { useMemo, useSyncExternalStore } from 'react'
import { weekOf, weeksIn } from './weeks'

const never = () => () => {}

/** The weeks on the visitor's own date. The prerendered page shows none after the latest app. */
export function useWeeks() {
  const current = useSyncExternalStore(never, () => weekOf(Date.now()), () => -1)
  return useMemo(() => weeksIn(current), [current])
}
