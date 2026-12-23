import { useSyncExternalStore } from 'react'
import { apps } from '../apps/apps'

/** The stop the dial shows: an app's place in the list, or apps.length for the week in development. */
let chosen = apps.length - 1
const listeners = new Set<() => void>()

export const chosenStop = () => chosen
export function choose(stop: number) {
  chosen = stop
  for (const listener of listeners) listener()
}

export const onChosen = (listener: () => void) => {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}
export const useChosenStop = () => useSyncExternalStore(onChosen, chosenStop, () => apps.length - 1)
