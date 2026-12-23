import { reducedMotion } from './reduced'

/** Reduced motion's only movement: a 150 ms dissolve. */
export function fade(element: Element, from: number, to: number, done?: () => void) {
  const animation = element.animate({ opacity: [from, to] }, { duration: 150, easing: 'ease-out', fill: 'both' })
  let over = false
  const end = () => {
    if (over) return
    over = true
    done?.()
    animation.cancel()
  }
  animation.onfinish = end
  setTimeout(end, 220) // covers a tab that is not painting
}

/** Content that changes in place comes in over the first 35 % of 300 ms, from a slightly smaller size. */
export function morphIn(element: HTMLElement) {
  if (reducedMotion()) return fade(element, 0, 1)
  const longer = Math.max(element.offsetWidth, element.offsetHeight) || 1
  const scale = 1 - Math.min(Math.max(0.04 * longer, 6), 20) / longer
  element.animate([{ opacity: 0, transform: `scale(${scale})` }, { opacity: 1, offset: 0.35 }, { opacity: 1, transform: 'none' }], { duration: 300, easing: 'cubic-bezier(.2,0,0,1)' })
}
