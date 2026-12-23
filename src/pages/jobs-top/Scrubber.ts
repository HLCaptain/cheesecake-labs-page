import { apps } from '../../apps/apps'
import type { Weeks } from '../../apps/weeks'
import { theDial } from '../../dial/Dial'
import { reducedMotion } from '../../motion/reduced'

const last = apps.length - 1
const between = (x: number, low: number, high: number) => Math.min(Math.max(x, low), high)

/** The tile under a position of the dial, as a number between two tiles, and back. Quiet weeks lie between them. */
export function tileOf({ stops }: Weeks, position: number) {
  const k = between(Math.floor(position), 0, last - 1)
  return stops[k] + (position - k) * (stops[k + 1] - stops[k])
}
function stopAt({ stops }: Weeks, tile: number) {
  let k = 0
  while (k < last - 1 && tile > stops[k + 1]) k++
  return between(k + (tile - stops[k]) / (stops[k + 1] - stops[k]), 0, last)
}

/**
 * The week tiles as a scrubber: the focus follows the pointer along them on a stiff spring (1600)
 * and goes to the week under it on the 700 spring when let go. A tap goes to that week; a swipe up
 * or down scrolls the page.
 */
export class Scrubber {
  private readonly gone = new AbortController()

  constructor(tiles: HTMLElement, weeks: Weeks, pick: (stop: number) => void) {
    const { signal } = this.gone
    let drag: { id: number; x: number; y: number; moving: boolean; touch: boolean } | null = null
    const tileAt = (x: number) => {
      const [first, second] = tiles.querySelectorAll('span')
      const box = first.getBoundingClientRect()
      return (x - box.left - box.width / 2) / (second.getBoundingClientRect().left - box.left)
    }

    tiles.addEventListener('pointerdown', (event) => {
      if (event.button !== 0 || drag) return
      drag = { id: event.pointerId, x: event.clientX, y: event.clientY, moving: false, touch: event.pointerType !== 'mouse' }
      tiles.setPointerCapture(event.pointerId)
    }, { signal })

    tiles.addEventListener('pointermove', (event) => {
      const dial = theDial()
      if (!dial || !drag || event.pointerId !== drag.id) return
      if (!drag.moving) {
        const [dx, dy] = [Math.abs(event.clientX - drag.x), Math.abs(event.clientY - drag.y)]
        if (dx < 5 || (drag.touch && dx < dy)) return
        drag.moving = true
      }
      const position = stopAt(weeks, tileAt(event.clientX))
      const stop = Math.round(position)
      if (reducedMotion()) {
        if (stop !== dial.target) pick(stop)
        return
      }
      dial.target = stop
      dial.turn.to(position, 1600, 1e-3)
    }, { signal })

    const end = (event: PointerEvent, cancelled: boolean) => {
      const dial = theDial()
      if (!dial || !drag || event.pointerId !== drag.id) return
      const { moving, y } = drag
      drag = null
      const tile = tileAt(event.clientX)
      if (!moving) {
        const stop = weeks.stops.indexOf(Math.round(tile))
        if (!cancelled && Math.abs(event.clientY - y) < 24 && stop >= 0 && stop <= last) pick(stop)
        return
      }
      if (reducedMotion()) return
      if (cancelled) return dial.settle()
      // The spring keeps its speed toward the week, short of the speed that would carry it past (26: the 700 spring's rate).
      const stop = Math.round(stopAt(weeks, tile))
      const way = stop - dial.p
      dial.turn.v = between(dial.turn.v, Math.min(0, 26 * way), Math.max(0, 26 * way))
      dial.settle(stop)
    }
    tiles.addEventListener('pointerup', (event) => end(event, false), { signal })
    tiles.addEventListener('pointercancel', (event) => end(event, true), { signal })
    tiles.addEventListener('lostpointercapture', (event) => end(event, true), { signal })
  }

  dispose() {
    this.gone.abort()
  }
}
