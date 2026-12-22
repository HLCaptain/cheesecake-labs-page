/**
 * Springs and the one frame loop. x(t) runs toward `to` from x0 with velocity v0. Damping 1 never
 * passes the target. Each frame moves every spring, then paints once, and the loop stops when
 * nothing moves.
 */
export function springAt(stiffness: number, x0: number, v0: number, to: number, t: number) {
  const w = Math.sqrt(stiffness)
  const a = x0 - to
  return to + (a + (v0 + w * a) * t) * Math.exp(-w * t)
}

const moving = new Set<Spring>()
const paints = new Set<(now: number) => void>()
let frame = 0

const kick = () => {
  frame ||= requestAnimationFrame(tick)
}

function tick(now: number) {
  frame = 0
  for (const spring of moving) spring.step(now)
  const due = [...paints]
  paints.clear()
  for (const paint of due) paint(now)
  if (moving.size) kick()
}

/** Runs `paint` once in the next frame, however often it is asked for. */
export function paintSoon(paint: (now: number) => void) {
  paints.add(paint)
  kick()
}
export const dropPaint = (paint: (now: number) => void) => void paints.delete(paint)

export class Spring {
  x: number
  v = 0
  private apply: (x: number) => void
  private goal = 0
  private x0 = 0
  private v0 = 0
  private start = 0
  private stiffness = 380
  private rest = 1e-3
  private done?: () => void

  constructor(x: number, apply: (x: number) => void) {
    this.x = x
    this.apply = apply
  }

  stop() {
    moving.delete(this)
    this.v = 0
    this.done = undefined
  }

  set(x: number) {
    this.stop()
    this.x = x
    this.apply(x)
  }

  /** Starts from the current position and velocity. `rest` is how near counts as there. */
  to(goal: number, stiffness: number, rest: number, done?: () => void) {
    Object.assign(this, { x0: this.x, v0: this.v, goal, stiffness, rest, done, start: performance.now() })
    moving.add(this)
    kick()
  }

  step(now: number) {
    const t = Math.max(0, now - this.start) / 1000 // the frame clock can run behind performance.now()
    const at = (time: number) => springAt(this.stiffness, this.x0, this.v0, this.goal, time)
    this.x = at(t)
    this.v = (at(t + 1e-3) - this.x) * 1e3
    if (t > 0 && Math.abs(this.x - this.goal) < this.rest && Math.abs(this.v) < this.rest * 100) {
      const { done } = this
      this.set(this.goal)
      done?.()
    } else this.apply(this.x)
  }
}
