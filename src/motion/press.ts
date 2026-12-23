import { reducedMotion } from './reduced'
import { Spring } from './spring'

/**
 * Everything with the class `press` dips under a press: its `.vis` layer shrinks by 3 % of its
 * longer side, while the element itself keeps its size and stays the target.
 */
export const dipOf = (length: number, most: number) => 1 - Math.min(Math.max(0.03 * length, 5.5), most) / (length || 1)

const known = new WeakSet<Element>()

function makePressable(element: HTMLElement) {
  known.add(element)
  const layer = element.querySelector<HTMLElement>('.vis') ?? element
  const depth = () => dipOf(Math.max(layer.offsetWidth, layer.offsetHeight), 11)
  let held = false
  let tapDepth = 0
  let waiting = false // a quick tap still dips to 60 % before it comes back
  const release = () => spring.to(1, 500, 1e-3)
  const spring = new Spring(1, (x) => {
    layer.style.transform = x === 1 ? '' : `scale(${x})`
    if (waiting && x <= tapDepth) {
      waiting = false
      release()
    }
  })
  const down = () => {
    if (held) return
    held = true
    waiting = false
    element.classList.add('pressed')
    if (!reducedMotion()) spring.to(depth(), 3800, 1e-3)
  }
  const up = (cancelled: boolean) => {
    if (!held) return
    held = false
    element.classList.remove('pressed')
    if (reducedMotion()) return spring.set(1)
    tapDepth = 1 - 0.6 * (1 - depth())
    waiting = !cancelled && spring.x > tapDepth
    if (cancelled) spring.to(1, 1600, 1e-3)
    else if (!waiting) release()
  }

  // A finger may be starting a scroll: it dips after 90 ms at rest, or when it lifts.
  let timer = 0
  let from = [0, 0]
  const unwait = () => {
    clearTimeout(timer)
    timer = 0
  }
  element.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return
    if (event.pointerType === 'mouse') return down()
    from = [event.clientX, event.clientY]
    unwait()
    timer = window.setTimeout(() => {
      timer = 0
      down()
    }, 90)
  })
  element.addEventListener('pointermove', (event) => {
    if (timer && Math.hypot(event.clientX - from[0], event.clientY - from[1]) > 4) unwait()
  })
  element.addEventListener('pointerup', () => {
    if (timer) down()
    unwait()
    up(false)
  })
  for (const type of ['pointerleave', 'pointercancel', 'focusout']) {
    element.addEventListener(type, () => {
      unwait()
      up(true)
    })
  }
  const isPress = (event: KeyboardEvent) => event.key === ' ' || event.key === 'Enter'
  element.addEventListener('keydown', (event) => isPress(event) && !event.repeat && down())
  element.addEventListener('keyup', (event) => isPress(event) && up(false))
}

/** One listener for the whole site: an element learns to dip when it is first pressed. */
export function startPresses() {
  const meet = (event: Event) => {
    const element = (event.target as Element).closest?.<HTMLElement>('.press')
    if (element && !known.has(element)) makePressable(element)
  }
  document.addEventListener('pointerdown', meet, true)
  document.addEventListener('keydown', meet, true)
}
