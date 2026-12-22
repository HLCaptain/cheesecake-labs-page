import { Band, room } from './Band'

export type Step = 'rest' | 'open' | 'sent'

/** A value on a spring. */
class Spring {
  speed = 0
  goal: number
  constructor(public at: number, public stiff: number, public damp: number) { this.goal = at }
  step(dt: number, calm: boolean) {
    if (calm) { this.at = this.goal; this.speed = 0; return }
    this.speed += ((this.goal - this.at) * this.stiff - this.speed * this.damp) * dt
    this.at += this.speed * dt
  }
  get moving() { return Math.abs(this.goal - this.at) > 0.001 || Math.abs(this.speed) > 0.01 }
}

interface Parts {
  root: HTMLElement
  title: HTMLElement
  names: HTMLElement
  words: HTMLElement
  foot: HTMLElement
}

export function createBand(parts: Parts) {
  const { root, title, names, words, foot } = parts
  const band = new Band(root)
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  // The band's edge and its top travel on their own springs, so the opening swings a little.
  const edge = new Spring(0, 120, 17), top = new Spring(0, 130, 21), bend = new Spring(0, 90, 11)
  const dent = new Spring(0, 420, 24), sunk = new Spring(0, 260, 20), bloom = new Spring(0, 9, 5.4), moved = new Spring(0, 110, 20)
  const all = [edge, top, bend, dent, sunk, bloom, moved]
  let step: Step = 'rest'
  let width = 0, height = 0, strip = 1, bottom = 0
  let places = { rest: { edge: 0, top: 0 }, open: { edge: 0, top: 0 }, sent: { edge: 0, top: 0 } }
  let typed = { x: 0, y: 0, w: 1, h: 1 }
  let thumb = { x: 0, y: 0 }
  let ink = 0
  let frame = 0, last = 0, time = 20, skip = false

  const aim = (now = false) => {
    edge.goal = places[step].edge
    top.goal = places[step].top
    moved.goal = step === 'sent' ? 1 : 0
    if (now) for (const spring of [edge, top, moved]) { spring.at = spring.goal; spring.speed = 0 }
  }

  const measure = () => {
    const box = root.getBoundingClientRect()
    const first = !width
    width = box.width
    height = box.height
    const wide = width >= 760
    const titleEnd = title.offsetTop + title.offsetHeight
    bottom = foot.offsetTop - 14
    const rest = wide ? width * 0.45 : width * 0.36
    strip = rest / 3
    places = {
      rest: { edge: rest, top: titleEnd + 22 },
      open: { edge: wide ? width * 0.3 : 12, top: 12 },
      sent: { edge: wide ? width * 0.45 : strip * 1.05, top: titleEnd + 22 },
    }
    for (const [name, value] of Object.entries({ rest, 'rest-top': places.rest.top, bottom: height - bottom, strip, 'open-edge': Math.max(0, places.open.edge), 'sent-edge': places.sent.edge }))
      root.style.setProperty(`--${name}`, `${value}px`)
    band.resize(width, height)
    aim(first || step !== 'open')
    wake()
  }

  const place = () => {
    const pad = width >= 760 ? 40 : 20
    const x = places.sent.edge + pad
    const k = Math.min(1, (width - x - pad) / typed.w)
    return { x, y: places.sent.top + pad, k }
  }

  const draw = () => {
    const to = place()
    const m = moved.at
    const k = 1 + (to.k - 1) * m
    band.draw({
      time, edge: edge.at, top: top.at, bottom, strip,
      bend: bend.at, bendAt: thumb.y,
      thumb: [thumb.x, thumb.y, dent.at * 13, 62],
      words: [typed.x + (to.x - typed.x) * m - room * k, typed.y + (to.y - typed.y) * m - room * k, (typed.w + 2 * room) * k, (typed.h + 2 * room) * k],
      ink, sunk: Math.max(0, sunk.at), bloom: Math.max(0, bloom.at),
    })
    names.style.transform = `translate(${(edge.at - places.rest.edge).toFixed(1)}px, ${(Math.max(0, top.at - places.rest.top)).toFixed(1)}px)`
    const gone = Math.min(1, Math.max(0, (places.rest.top - top.at) / Math.max(1, places.rest.top - places.open.top)))
    title.style.transform = `translateY(${(-gone * places.rest.top * 0.9).toFixed(1)}px)`
    title.style.opacity = String(Math.max(0, 1 - gone * 1.7).toFixed(3))
  }

  const tick = (now: number) => {
    frame = 0
    if (document.hidden) return
    const dt = last ? Math.min((now - last) / 1000, 0.034) : 1 / 60
    last = now
    const calm = reduced.matches
    // The paint near the thumb is pushed ahead of the rest of the edge.
    bend.goal = calm ? 0 : Math.max(-150, Math.min(150, edge.speed * 0.085))
    for (const spring of all) spring.step(dt, calm)
    const moving = all.some((spring) => spring.moving)
    if (!calm) time += dt
    skip = !moving && !skip
    if (!skip || calm) draw()
    if (moving || !calm) frame = requestAnimationFrame(tick)
  }
  const wake = () => { if (!frame) { last = 0; frame = requestAnimationFrame(tick) } }

  const sizes = new ResizeObserver(measure)
  sizes.observe(root)
  const theme = new MutationObserver(() => { band.recolor(); wake() })
  theme.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
  document.addEventListener('visibilitychange', wake)
  measure()

  // Untouched, the soft stretch gives way once by itself, to show that it can.
  let untouched = true
  const hint = [1300, 1720].map((after, i) => setTimeout(() => {
    if (!untouched || reduced.matches) return
    thumb = { x: places.rest.edge + (width - places.rest.edge) * 0.52, y: places.rest.top + (bottom - places.rest.top) * 0.68 }
    dent.goal = 1 - i
    wake()
  }, after))

  const local = (x: number, y: number) => {
    const box = root.getBoundingClientRect()
    return { x: x - box.left, y: y - box.top }
  }

  return {
    /** A thumb on the soft stretch: it gives way under it. */
    press(x: number, y: number) { untouched = false; thumb = local(x, y); dent.goal = 1; wake() },
    lift() { dent.goal = 0; wake() },
    go(next: Step, from?: { x: number; y: number }) {
      untouched = false
      if (from) thumb = local(from.x, from.y)
      dent.goal = 0
      step = next
      if (next === 'open') { sunk.goal = 0; bloom.goal = 0; bloom.stiff = 90; bloom.damp = 19 }
      aim()
      wake()
    },
    /** The words leave the field and lie on the soft stretch, at the same place. */
    lay() {
      const box = root.getBoundingClientRect(), at = words.getBoundingClientRect()
      typed = { x: at.left - box.left, y: at.top - box.top, w: at.width, h: at.height }
      band.write(words, at.width, at.height)
      root.style.setProperty('--note', `${typed.h * place().k}px`)
      ink = 1
      wake()
    },
    sink(depth: number) { sunk.goal = depth; wake() },
    /** The words are the field's again. */
    raise() { ink = 0; sunk.goal = 0; sunk.at = 0; wake() },
    bloom() { bloom.goal = 1; bloom.stiff = 9; bloom.damp = 5.4; wake() },
    dispose() {
      hint.forEach(clearTimeout)
      cancelAnimationFrame(frame)
      sizes.disconnect()
      theme.disconnect()
      document.removeEventListener('visibilitychange', wake)
      band.dispose()
    },
  }
}
