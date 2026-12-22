import { Band } from './Band'
import { clamp, mix, sentence, smooth, Spring, type Week } from './weeks'
import { createWords } from './words'

interface Parts {
  room: HTMLElement
  hand: HTMLElement
  grip: HTMLElement
  weeks: Week[]
  changed(state: { week: number; back: boolean }): void
}

/** The camera over the band: `at` is the week in the middle, `pull` is 0 beside it and 1 when every week is in view. */
export function createBand({ room, hand, grip, weeks, changed }: Parts) {
  const n = weeks.length, today = n - 1
  const bounds = new Float32Array(n + 1)
  const words = createWords(room, weeks)
  const at = new Spring(today - 0.5, 150, 17), pull = new Spring(1, 150, 21), reach = new Spring(0, 260, 9), swell = new Spring(0, 200, 20)
  let goal = today - 0.5, back = 1, touched = -1, reachGoal = 0, reachY = 200
  let width = 0, open = 300, all = 400, wide = 300, thin = 60, overLeft = 16
  let held: null | { kind: 'band' | 'stripes' | 'grip' | 'front'; x: number; y: number; from: number; moved: number } = null
  let track: [number, number][] = []
  let shown = ''
  let intro = 0
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')

  /** This week rests a little to the left: the bare strip after it belongs to the picture. */
  const rest = (week: number) => week + (week === today ? 0.62 : 0.5)

  const layout = () => {
    const p = clamp(pull.at, -0.08, 1.12)
    const z = wide * (thin / wide) ** p
    const stripe = overLeft + at.at * thin
    const anchor = mix(width / 2, stripe, smooth(0, 1, p))
    // The stripe under the thumb swells, so even a hair of a week can be seen and hit.
    const extra = swell.at * Math.max(0, 46 - thin * 0.25)
    bounds[0] = anchor - at.at * z
    for (let i = 0; i < n; i++) bounds[i + 1] = bounds[i] + z
    if (extra > 0.01 && touched >= 0) {
      const middle = (touched + 0.5) / n
      for (let i = 0; i <= n; i++) bounds[i] += (i > touched ? extra : 0) - extra * middle
    }
  }

  const tell = () => {
    const week = back ? (touched >= 0 ? touched : clamp(Math.floor(goal), 0, today)) : clamp(Math.floor(goal), 0, today)
    const next = `${week} ${back}`
    if (next === shown) return
    shown = next
    hand.setAttribute('aria-valuenow', String(week + 1))
    hand.setAttribute('aria-valuetext', sentence(weeks[week]))
    changed({ week, back: back === 1 })
  }

  const step = (dt: number, w: number, h: number) => {
    if (w !== width || !dt) {
      width = w
      const gutter = w * 0.05128
      wide = Math.min(w * 0.77, 560)
      thin = Math.min(w * 0.82 / n, 190)
      overLeft = gutter * 0.6
      all = h - 52
      open = all - clamp(h * 0.17, 60, 104)
      words.measure()
    }
    if (intro > 0 && (intro -= dt) <= 0) { back = 0; tell() }
    const calm = reduced.matches
    let busy = intro > 0
    if (held?.kind !== 'band' && at.step(goal, dt, calm)) busy = true
    if (held?.kind !== 'grip' && pull.step(back, dt, calm)) busy = true
    if (swell.step(touched >= 0 ? 1 : 0, dt, calm)) busy = true
    if (held?.kind === 'band' || held?.kind === 'front' ? (reach.at = reachGoal, true) : reach.step(0, dt, calm)) busy = true
    layout()
    const top = 8, bottom = top + mix(open, all, clamp(pull.at, -0.1, 1.06))
    const flagged = pull.at > 0.7 && thin < 24 ? (touched >= 0 ? touched : -1) : -1
    words.place(bounds, top, bottom, w * 0.05128, w, flagged)
    grip.style.transform = `translate3d(0, ${bottom.toFixed(1)}px, 0)`
    hand.style.height = `${mix(open, all, back) + top}px`
    return {
      bounds, top, bottom, unit: wide, head: mix(94, 0, smooth(0.1, 0.7, pull.at)), reach: reach.at, reachY,
      busy: busy || held !== null,
      rise: (i: number, size: number) => {
        if (weeks[i].kind === 4) return 1
        return smooth(0.62, 0.34, Math.abs(i + 0.5 - at.at)) * smooth(wide * 0.55, wide * 0.85, size)
      },
    }
  }

  const band = new Band(room, weeks, step)

  const stripeAt = (x: number) => {
    let best = clamp(Math.floor((x - overLeft) / thin), 0, today)
    // On a long band a week with an app has a catch around it, wider than its paint.
    if (thin < 24) weeks.forEach((week, i) => { if (week.name && Math.abs(overLeft + (i + 0.5) * thin - x) < 11) best = i })
    return best
  }
  const speed = () => {
    const now = performance.now(), recent = track.filter(([, t]) => now - t < 90)
    if (recent.length < 2) return 0
    const [a, b] = [recent[0], recent[recent.length - 1]]
    return (b[0] - a[0]) / Math.max(8, b[1] - a[1])
  }
  const go = (week: number) => { goal = rest(clamp(week, 0, today)); back = 0; touched = -1; intro = 0; tell(); band.wake() }
  const step1 = (by: number) => {
    intro = 0
    goal = rest(clamp(Math.floor(goal) + by, 0, today))
    touched = back ? Math.floor(goal) : -1
    tell()
    band.wake()
  }
  const toggle = (to = back ? 0 : 1) => { intro = 0; back = to; touched = -1; tell(); band.wake() }

  if (!reduced.matches) intro = 1.5
  else { back = 0; pull.at = 0 }
  tell()
  band.wake()

  return {
    press(kind: 'band' | 'grip', x: number, y: number) {
      if (intro > 0) { intro = 0; back = pull.at > 0.5 ? 1 : 0 }
      const real = kind === 'band' && back ? 'stripes' : kind
      held = { kind: real, x, y, from: real === 'grip' ? pull.at : at.at, moved: 0 }
      track = [[real === 'grip' ? y : x, performance.now()]]
      if (real === 'stripes') touched = stripeAt(x)
      // The wet edge itself can be taken hold of and drawn out into next week. It does not stay there.
      if (real === 'band' && Math.floor(goal) === today && x - room.getBoundingClientRect().left > bounds[n] - 70) held.kind = 'front'
      if (real === 'band') reachY = y - room.getBoundingClientRect().top
      tell()
      band.wake()
    },
    drag(x: number, y: number) {
      if (!held) return
      held.moved = Math.max(held.moved, Math.hypot(x - held.x, y - held.y))
      track.push([held.kind === 'grip' ? y : x, performance.now()])
      if (track.length > 12) track.shift()
      if (held.kind === 'grip') {
        const p = held.from + (y - held.y) / (all - open)
        pull.at = p < 0 ? -0.08 * (1 - Math.exp(p * 3)) : p > 1 ? 1 + 0.06 * (1 - Math.exp((1 - p) * 3)) : p
        pull.speed = 0
      } else if (held.kind === 'stripes') {
        touched = stripeAt(x)
      } else if (held.kind === 'front' && x > held.x - 12) {
        reachY = y - room.getBoundingClientRect().top
        reachGoal = 190 * (1 - Math.exp(-Math.max(0, x - held.x) / 130))
      } else {
        held.kind = 'band'
        const free = held.from - (x - held.x) / wide
        const low = 0.5, high = rest(today)
        // Past this week there is nothing to go to. The camera gives a little, the wet edge follows the thumb.
        const over = Math.max(0, free - high), under = Math.max(0, low - free)
        at.at = clamp(free, low, high) + 0.16 * (1 - Math.exp(-over * 2)) - 0.12 * (1 - Math.exp(-under * 2))
        at.speed = 0
        goal = rest(clamp(Math.floor(at.at), 0, today))
        reachY = y - room.getBoundingClientRect().top
        reachGoal = -56 * (1 - Math.exp(-over * 2.4))
      }
      tell()
      band.wake()
    },
    release() {
      if (!held) return
      const { kind, moved, x } = held
      held = null
      if (kind === 'grip') {
        const v = speed()
        if (moved < 5) toggle()
        else { back = pull.at + v * 0.9 > 0.5 ? 1 : 0; pull.speed = (v * 1000) / (all - open) }
      } else if (kind === 'stripes') {
        if (touched >= 0) go(touched)
      } else if (kind === 'front') {
        reachGoal = 0
      } else {
        const v = speed()
        if (moved < 5) {
          // A tap on a neighbour that looks in at the side goes there.
          const box = room.getBoundingClientRect(), px = x - box.left
          const hit = bounds.findIndex((left, i) => i < n && px >= left && px < bounds[i + 1])
          if (hit >= 0) goal = rest(hit)
        } else {
          const next = clamp(at.at - (v * 170) / wide, 0.5, n - 0.38)
          goal = rest(clamp(Math.floor(next), 0, today))
          at.speed = (-v * 1000) / wide
        }
        reachGoal = 0
      }
      tell()
      band.wake()
    },
    cancel() {
      if (!held) return
      held = null
      touched = -1
      reachGoal = 0
      tell()
      band.wake()
    },
    key(key: string) {
      if (key === 'ArrowLeft' || key === 'ArrowDown') step1(-1)
      else if (key === 'ArrowRight' || key === 'ArrowUp') step1(1)
      else if (key === 'Home') step1(-n)
      else if (key === 'End') step1(n)
      else if (key === 'Enter' || key === ' ') toggle()
      else return false
      return true
    },
    toggle: () => toggle(),
    dispose: () => band.dispose(),
  }
}
