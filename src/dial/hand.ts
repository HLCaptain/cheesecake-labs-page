import { dipOf } from '../motion/press'
import { reducedMotion } from '../motion/reduced'
import type { Dial } from './Dial'

interface Drag {
  id: number
  touch: boolean
  /** Where it started; moved to where the drag began once it is one. */
  x: number
  y: number
  now: { x: number; y: number }
  /** The dial when the drag began, and the stop it was heading to at the press. */
  from: number
  target: number
  onRuler: boolean
  week: HTMLElement | null
  moving: boolean
  dipped: boolean
  hold: number
  last: { x: number; time: number }
  speed: number
}

const between = (x: number, low: number, high: number) => Math.min(Math.max(x, low), high)

/**
 * The hand on the landing's stage. Over the names the front follows it; on the ruler the marker
 * moves against it, 1:1. A swipe to the left always goes on to later weeks. Only a sideways move
 * is taken: a finger that moves up or down scrolls the page and nothing here moves.
 */
export class Hand {
  private readonly dial: Dial
  private drag: Drag | null = null
  private readonly gone = new AbortController()
  private wheel = { at: -Infinity, sideways: false, x: 0, steps: 0, direction: 0, rest: 0 }

  constructor(dial: Dial) {
    this.dial = dial
    const { stage, ruler } = dial.el
    const { signal } = this.gone
    stage.addEventListener('pointerdown', this.down, { signal })
    stage.addEventListener('pointermove', this.move, { signal })
    stage.addEventListener('pointerup', (event) => this.up(event, false), { signal })
    stage.addEventListener('pointercancel', (event) => this.up(event, true), { signal })
    stage.addEventListener('lostpointercapture', (event) => this.up(event, true), { signal })
    stage.addEventListener('wheel', this.roll, { signal, passive: false })
    ruler.addEventListener('keydown', this.slide, { signal })
    document.addEventListener('keydown', this.arrows, { signal })
  }

  dispose() {
    this.gone.abort()
    clearTimeout(this.drag?.hold)
    clearTimeout(this.wheel.rest)
  }

  /** A phone turned mid-drag goes on from where the hand is. */
  relayout() {
    if (this.drag?.moving) this.begin(this.drag)
  }

  /** The name is display size, so the cap on its dip is doubled. */
  private get dipDepth() {
    const { layout, p, last } = this.dial
    return dipOf(layout.names[between(Math.round(p), 0, last)].w, 22)
  }
  private press(drag: Drag) {
    drag.dipped = true
    this.dial.dip.to(this.dipDepth, 3800, 1e-4)
  }
  private begin(drag: Drag) {
    drag.moving = true
    drag.x = drag.now.x
    drag.from = this.dial.unrubber(this.dial.p)
  }

  private down = (event: PointerEvent) => {
    const { dial } = this
    const on = event.target as Element
    if (!dial.landing || event.button !== 0 || this.drag || on.closest('a, button, .ln')) return
    const { clientX: x, clientY: y } = event
    const drag: Drag = {
      id: event.pointerId, touch: event.pointerType !== 'mouse', x, y, now: { x, y }, from: 0, target: dial.target,
      onRuler: !!on.closest('.dial'), week: on.closest<HTMLElement>('.st'), moving: false, dipped: false, hold: 0, last: { x, time: event.timeStamp }, speed: 0,
    }
    this.drag = drag
    dial.el.stage.setPointerCapture(event.pointerId)
    drag.week?.classList.add('dn')
    if (reducedMotion()) return
    dial.turn.stop() // catch the dial where it is
    if (!drag.touch) this.press(drag)
    else {
      drag.hold = window.setTimeout(() => {
        if (this.drag === drag && !drag.moving && Math.abs(drag.now.y - drag.y) < 4) this.press(drag)
      }, 140)
    }
  }

  private move = (event: PointerEvent) => {
    const { dial, drag } = this
    if (!drag || event.pointerId !== drag.id) return
    const { clientX: x, clientY: y } = event
    drag.now = { x, y }
    if (!drag.moving) {
      const [dx, dy] = [Math.abs(x - drag.x), Math.abs(y - drag.y)]
      if (dx < 5 || (drag.touch && dx < dy)) return
      this.begin(drag)
      dial.el.stage.dataset.drag = ''
      drag.week?.classList.remove('dn')
      clearTimeout(drag.hold)
      if (!reducedMotion() && !drag.dipped) this.press(drag)
    }
    const passed = event.timeStamp - drag.last.time
    if (passed > 0) drag.speed = 0.6 * drag.speed + ((0.4 * (x - drag.last.x)) / passed) * 1000 // px per second, smoothed
    drag.last = { x, time: event.timeStamp }
    if (reducedMotion()) return
    const pulled = x - drag.x
    dial.turn.set(dial.rubber(drag.onRuler ? dial.fromRuler(dial.toRuler(drag.from) - pulled) : dial.fromDrag(dial.toDrag(drag.from) - pulled)))
  }

  private up(event: PointerEvent, cancelled: boolean) {
    const { dial, drag } = this
    if (!drag || event.pointerId !== drag.id) return
    this.drag = null
    delete dial.el.stage.dataset.drag
    clearTimeout(drag.hold)
    drag.week?.classList.remove('dn')
    const pressed = drag.moving || !drag.week ? null : Number(drag.week.dataset.stop)
    if (reducedMotion()) {
      const pulled = drag.now.x - drag.x
      if (cancelled) return
      if (drag.moving && Math.abs(pulled) > 30) dial.step(pulled < 0 ? 1 : -1)
      else if (pressed !== null) dial.go(pressed)
      return
    }
    if (drag.dipped) dial.dip.to(1, cancelled ? 1600 : 500, 1e-4)
    else if (!cancelled && !drag.onRuler) dial.dip.to(1 - 0.6 * (1 - this.dipDepth), 3800, 1e-3, () => dial.dip.to(1, 500, 1e-4))
    if (!drag.moving) {
      if (cancelled || pressed === null) dial.settle()
      else dial.go(pressed)
      return
    }
    this.throw(drag, cancelled || event.timeStamp - drag.last.time > 100 || Math.abs(drag.speed) < 300 ? 0 : drag.speed)
  }

  /** On the ruler a throw may pass several weeks. Over the names a fifth of the way is enough, and one stroke turns one stop at most. */
  private throw(drag: Drag, speed: number) {
    const { dial } = this
    const { p, last, layout } = dial
    const gear = drag.onRuler ? layout.ruler.week : layout.fronts[between(Math.floor(p), 0, last - 1)].gear
    const velocity = p < 0 || p > last ? 0 : -speed / gear // stops per second
    const coast = p + velocity * 0.22
    let to = Math.round(coast)
    if (!drag.onRuler) {
      const direction = coast < drag.from ? -1 : 1
      const from = direction > 0 ? Math.floor(coast) : Math.ceil(coast)
      to = between(Math.abs(coast - from) > 0.2 ? from + direction : from, Math.floor(p), Math.ceil(p))
      to = between(to, drag.target - 1, drag.target + 1)
    }
    dial.turn.v = velocity // the throw's speed goes into the spring
    dial.settle(to)
  }

  /** A sideways wheel turns the dial. The vertical wheel always scrolls the page. */
  private roll = (event: WheelEvent) => {
    const { dial, wheel } = this
    if (!dial.landing) return
    if (event.timeStamp - wheel.at > 180) {
      wheel.sideways = Math.abs(event.deltaX) > Math.abs(event.deltaY) && !event.ctrlKey
      wheel.x = dial.unrubber(dial.p)
      wheel.steps = 0
    }
    wheel.at = event.timeStamp
    if (!wheel.sideways) return
    event.preventDefault()
    const dx = event.deltaX * [1, 16, 400][event.deltaMode]
    if (reducedMotion()) {
      wheel.steps += dx
      if (Math.abs(wheel.steps) > 80) {
        dial.step(Math.sign(wheel.steps))
        wheel.steps = 0
      }
      return
    }
    wheel.direction = Math.sign(dx) || wheel.direction
    wheel.x = between(wheel.x + dx / (dial.layout.width < 720 ? 280 : 340), -1.5, dial.last + 1.5)
    dial.turn.set(dial.rubber(wheel.x))
    clearTimeout(wheel.rest)
    // Once it rests: on in its direction after an eighth of the way.
    wheel.rest = window.setTimeout(() => dial.settle(wheel.direction > 0 ? Math.ceil(dial.p - 0.12) : Math.floor(dial.p + 0.12)), 140)
  }

  private slide = (event: KeyboardEvent) => {
    const { dial } = this
    const { target, last } = dial
    const stop: Record<string, number> = { ArrowRight: target + 1, ArrowUp: target + 1, PageUp: target + 1, ArrowLeft: target - 1, ArrowDown: target - 1, PageDown: target - 1, Home: 0, End: last }
    if (!(event.key in stop)) return
    event.preventDefault()
    dial.go(stop[event.key])
  }

  /** The arrow keys also turn the dial while it shows and nothing outside the stage has the focus. */
  private arrows = (event: KeyboardEvent) => {
    const { dial } = this
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || !dial.landing || !dial.inView) return
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
    if (event.target !== document.body && !dial.el.stage.contains(event.target as Node)) return
    dial.step(event.key === 'ArrowRight' ? 1 : -1)
  }
}
