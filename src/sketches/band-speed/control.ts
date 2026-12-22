import { Band } from '../band-paint/Band'
import { clamp, mix, sentence, smooth, Spring, type Week } from '../band-paint/weeks'
import { createWords } from '../band-paint/words'

interface Parts {
  room: HTMLElement
  hand: HTMLElement
  weeks: Week[]
}

/** How much of a week's width is left bare after this week. */
const bare = 0.75

/**
 * The whole band is always on the screen. A lens stands on one week; the speed of the
 * thumb melts it: fast, and all weeks are equal stripes, slow, and it closes again on
 * the week the thumb is over.
 */
export function createSpeedBand({ room, hand, weeks }: Parts) {
  const n = weeks.length, today = n - 1
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const bounds = new Float32Array(n + 1)
  const words = createWords(room, weeks)
  /** Where the lens stands, in weeks. It is loose on purpose: a week catches it and it rocks into place. */
  const lens = new Spring(today - 0.5, 210, 13)
  const flat = new Spring(1, 120, 19)
  let raw = today - 0.5, goal = raw, open = 0, speed = 0
  let width = 0, big = 270, even = 60, left = 0
  let held: null | { x: number; at: number; startX: number; startY: number; moved: number } = null
  let shown = -1
  let intro = 1.5
  let quiet = 0

  /** A week holds on to the lens; a week with an app holds harder and from further away. */
  const catchOn = (value: number) => {
    if (n > 12) {
      let best = -1, near = mix(0.9, 14 / even, flat.at)
      weeks.forEach((week, i) => { const far = Math.abs(i + 0.5 - value); if (week.name && far < near) { near = far; best = i } })
      if (best >= 0) return best + 0.5
    }
    const middle = Math.floor(value) + 0.5, off = (value - middle) * 2
    return clamp(middle + 0.5 * Math.sign(off) * Math.abs(off) ** 4, 0.5, n - 0.5)
  }

  const tell = () => {
    const week = clamp(Math.floor(goal), 0, today)
    if (week === shown) return
    shown = week
    hand.setAttribute('aria-valuenow', String(week + 1))
    hand.setAttribute('aria-valuetext', sentence(weeks[week]))
  }

  const step = (dt: number, w: number, h: number) => {
    if (w !== width || !dt) {
      width = w
      left = 12
      even = (w - left) / (n + bare)
      big = Math.max(Math.min(w * 0.7, 620), even)
      words.measure()
    }
    const calm = reduced.matches
    if (intro > 0) { intro -= dt; if (intro <= 0 || calm) { intro = 0; open = 0 } else open = 1 }
    if (held) {
      // A thumb that rests sends no events: its speed runs out by itself.
      quiet += dt
      if (quiet > 0.03) speed *= Math.exp(-dt * 14)
      open = calm ? 0 : smooth(0.2, 0.5, speed)
    }
    let busy = held !== null || intro > 0
    // Opens at once, closes with a little weight.
    flat.stiff = open > flat.at ? 620 : 95
    flat.damp = open > flat.at ? 46 : 15
    if (flat.step(open, dt, calm)) busy = true
    goal = catchOn(raw)
    if (lens.step(goal, dt, calm)) busy = true

    const f = clamp(flat.at, -0.06, 1), wide = mix(big, even, f)
    const slim = (w - left - wide) / (n - 1 + bare)
    bounds[0] = left
    for (let i = 0; i < n; i++) {
      const near = smooth(0, 1, 1 - Math.abs(i + 0.5 - lens.at))
      bounds[i + 1] = bounds[i] + slim + (wide - slim) * near
    }
    // The first and last week can be pushed past their place for a moment; the band's end stays put.
    const fit = (w - left - bare * slim) / (bounds[n] - left)
    for (let i = 1; i <= n; i++) bounds[i] = left + (bounds[i] - left) * fit

    const top = 8, bottom = h - 64
    const week = clamp(Math.floor(lens.at), 0, today)
    const hair = even < 24 && f > 0.35 && (weeks[week].name || held === null)
    words.place(bounds, top, bottom, left, w, hair ? week : -1)
    tell()
    return {
      bounds, top, bottom, unit: big, head: 88, busy,
      rise: (i: number, size: number) => (weeks[i].kind === 4 ? 1 : smooth(0.75, 0.93, size / big) * (even > big * 0.8 ? 1 : 1 - smooth(0.05, 0.3, f))),
    }
  }

  const band = new Band(room, weeks, step)
  const under = (x: number) => (x - room.getBoundingClientRect().left - left) / even
  const go = (week: number) => { intro = 0; open = 0; raw = clamp(week, 0, today) + 0.5; goal = raw; tell(); band.wake() }
  if (reduced.matches) { intro = 0; flat.at = 0; open = 0 }
  band.wake()

  return {
    press(x: number, y: number) {
      intro = 0
      open = 0
      raw = goal
      speed = 0
      quiet = 0
      held = { x, at: performance.now(), startX: x, startY: y, moved: 0 }
      band.wake()
    },
    drag(x: number, y: number) {
      if (!held) return
      const now = performance.now(), dx = x - held.x, dt = Math.max(4, now - held.at)
      held.moved = Math.max(held.moved, Math.hypot(x - held.startX, y - held.startY))
      held.x = x
      held.at = now
      quiet = 0
      speed += (Math.abs(dx) / dt - speed) * (1 - Math.exp(-dt / 28))
      if (!dx || held.moved < 4) return
      // Closed, about a third of the screen is one week. Open, the thumb is simply over a stripe.
      const by = dx * mix(Math.min(1 / even, 3 / width), 1 / even, clamp(flat.at, 0, 1))
      const towards = (under(x) - (raw + by)) * Math.min(1, Math.abs(dx) * (0.012 + 0.08 * clamp(flat.at, 0, 1)))
      const both = by + towards
      raw = clamp(raw + (Math.sign(both) === Math.sign(dx) ? both : by * 0.2), 0.2, n - 0.2)
      band.wake()
    },
    release() {
      if (!held) return
      const { moved, x } = held
      held = null
      open = 0
      if (moved < 5) {
        const px = x - room.getBoundingClientRect().left
        const hit = bounds.findIndex((start, i) => i < n && px >= start && px < bounds[i + 1])
        if (hit >= 0) return go(hit)
        if (px >= bounds[n]) return go(today)
      }
      raw = goal = clamp(Math.floor(catchOn(raw)), 0, today) + 0.5
      band.wake()
    },
    key(key: string) {
      const week = Math.floor(goal)
      if (key === 'ArrowLeft' || key === 'ArrowDown') go(week - 1)
      else if (key === 'ArrowRight' || key === 'ArrowUp') go(week + 1)
      else if (key === 'PageDown') go(week - Math.ceil(n / 5))
      else if (key === 'PageUp') go(week + Math.ceil(n / 5))
      else if (key === 'Home') go(0)
      else if (key === 'End') go(today)
      else return false
      return true
    },
    dispose: () => band.dispose(),
  }
}
