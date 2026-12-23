import { reducedMotion } from '../motion/reduced'

/** One view transition at a time; its kind is a class on the root (src/styles/travel.css). */
let playing: ViewTransition | null = null
let classes: string[] = []

export function transition(kinds: string[], update: () => void) {
  const root = document.documentElement
  root.classList.remove(...classes)
  root.classList.add(...(classes = kinds))
  const started = (playing = document.startViewTransition(update))
  started.ready.catch(() => {}) // skipped by a newer one, or in a hidden tab
  started.finished
    .catch(() => {})
    .then(() => {
      if (playing !== started) return
      root.classList.remove(...classes)
      classes = []
      playing = null
    })
  return started
}

/** Resolves when no change of page is playing. */
export const still = async () => void (await playing?.finished.catch(() => {}))

export const canTransition = () => 'startViewTransition' in document

/** A change of the whole page in place, such as the theme. */
export function dissolve(update: () => void) {
  if (canTransition()) transition([reducedMotion() ? 'vt-reduced' : 'vt-fade'], update)
  else update()
}

/**
 * While a transition plays, the page lies under its picture. The header is the same before and
 * after, so a press there ends the transition and reaches the control under it. Anywhere else
 * the page is no longer the one that was pressed, and the press is dropped.
 */
export function startHeaderPresses() {
  const pass = (event: MouseEvent) => {
    if (event.target !== document.documentElement || !playing) return
    const header = document.querySelector('.bar')
    if (!header || event.clientY > header.clientHeight) return
    playing.skipTransition()
    const under = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>('a, button, label')
    if (!under || !header.contains(under)) return
    event.stopPropagation()
    event.preventDefault()
    under.click()
  }
  window.addEventListener('click', pass, true)
  return () => window.removeEventListener('click', pass, true)
}
