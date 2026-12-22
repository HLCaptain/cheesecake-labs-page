import { Ground, type Pose } from './Ground'
import { things, type Place, type ThingId } from './things'

const header = 56

interface Parts {
  root: HTMLElement
  canvas: HTMLCanvasElement
  title: HTMLElement
  objects: Record<ThingId, HTMLElement>
  /** The hand has let go on its way to a place, or tapped one. */
  went(place: Place): void
}

interface Trip { from: Pose; to: Pose; t: number; speed: number }

/**
 * Between two poses the picture grows or shrinks about one still point, so every
 * thing on the plane moves in a straight line and a thumb can hold on to it.
 * Between two equally close places the camera rises and comes down again.
 */
function between({ from, to, t }: Trip): Pose {
  if (Math.abs(Math.log(to.s / from.s)) > 0.03) {
    const s = from.s * (to.s / from.s) ** t
    const f = (1 - from.s / s) / (1 - from.s / to.s)
    return { x: from.x + (to.x - from.x) * f, y: from.y + (to.y - from.y) * f, s }
  }
  const rise = Math.sin(Math.PI * Math.min(1, Math.max(0, t))) ** 2 * 0.42
  return { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t, s: from.s * (1 - rise) }
}

export class Camera {
  private place: Place
  private back: Place = 'home'
  private poses = {} as Record<Place, Pose>
  private spots = {} as Record<ThingId, { x: number; y: number; unit: number }>
  private trip: Trip
  private middle = { x: 0, y: 0 }
  private ground: Ground | null = null
  private frame = 0
  private last = 0
  private time = 30
  private odd = false
  private readonly pointers = new Map<number, { x: number; y: number }>()
  private grab: null | { x: number; y: number; time: number; id: number; thing: ThingId | null; moved: boolean; rail?: { from: Pose; to: Pose; goal: Place; origin: Place; start: Pose; vx: number; vy: number; size: number } } = null
  private pinch: null | { size: number; mid: { x: number; y: number }; pose: Pose; ratio: number } = null
  private trail: { t: number; at: number }[] = []
  private readonly calm = matchMedia('(prefers-reduced-motion: reduce)')
  private readonly off: (() => void)[] = []

  constructor(private readonly parts: Parts, start: Place) {
    this.place = start
    try { this.ground = new Ground(parts.canvas) } catch { parts.canvas.hidden = true }
    this.measure()
    const to = this.poses[start]
    // The first look is from above: the whole plane, then down to the place asked for.
    const from = this.calm.matches || start !== 'home' ? to : this.poses.apps
    this.trip = { from, to, t: from === to ? 1 : 0, speed: 0 }
    const listen = <K extends keyof HTMLElementEventMap>(type: K, run: (event: HTMLElementEventMap[K]) => void) => {
      parts.root.addEventListener(type, run)
      this.off.push(() => parts.root.removeEventListener(type, run))
    }
    listen('pointerdown', this.down)
    listen('pointermove', this.move)
    listen('pointerup', this.up)
    listen('pointercancel', this.up)
    // A drag that ends on a link is not a tap on it.
    const click = (event: MouseEvent) => { if (this.quiet) { event.preventDefault(); event.stopPropagation() } }
    parts.root.addEventListener('click', click, true)
    const sizes = new ResizeObserver(() => { this.measure(); this.trip = { from: this.poses[this.place], to: this.poses[this.place], t: 1, speed: 0 }; this.show(); this.wake() })
    sizes.observe(parts.root)
    const theme = new MutationObserver(() => { this.ground?.recolor(); this.show() })
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
    this.off.push(() => parts.root.removeEventListener('click', click, true), () => sizes.disconnect(), () => theme.disconnect())
    this.show()
    this.wake()
    // Left alone, the plane leans towards the receipt once and falls back: it can be pulled.
    const lean = setTimeout(() => {
      if (!this.asleep || this.calm.matches || this.place !== 'home' || this.trip.t !== 1) return
      this.trip = { from: this.poses.spliteasy, to: this.poses.home, t: 1, speed: -1.9 }
      this.wake()
    }, 3200)
    this.off.push(() => clearTimeout(lean))
  }
  private quiet = false
  private asleep = true

  /** Where everything lies, for this screen. One plane unit is one pixel when the camera is at the statement. */
  private measure() {
    const { width, height } = this.parts.root.getBoundingClientRect()
    const free = height - header
    this.middle = { x: width / 2, y: header + free / 2 }
    const wide = width > height
    const size = wide ? Math.min(free * 0.62, width * 0.23) : Math.min(width * 0.52, free * 0.4)
    const title = this.parts.title
    const half = title.offsetHeight / 2
    let left = 0, top = 0
    this.poses.home = { x: 0, y: 0, s: 1 }
    for (const { id, width: w, height: h, side } of things) {
      const unit = size / 340
      const x = side[0] * (wide ? Math.min(title.offsetWidth / 2 + (w * unit) / 2 - size * 0.2, width * (side[1] < 0 ? 0.37 : 0.45) - (w * unit) / 2) : (w * unit) / 2 - (w - 340) * unit * 0.3 + 1)
      const y = side[1] * (half + (h * unit) / 2 + free * 0.028)
      this.spots[id] = { x, y, unit }
      const near = Math.min((width - 32) / w, (free - 28) / h)
      this.poses[id] = { x, y, s: near / unit }
      left = Math.max(left, Math.abs(x) + (w * unit) / 2)
      top = Math.max(top, Math.abs(y) + (h * unit) / 2)
    }
    this.poses.apps = { x: 0, y: 0, s: Math.min((width - 24) / (2 * left), (free - 28) / (2 * top)) }
    this.ground?.resize(width, height, [this.middle.x, this.middle.y], [left, top])
  }

  /** Called when the address changes, by a link, a drag or the browser's Back. */
  go(place: Place, back: Place) {
    this.back = back
    if (place === this.place && this.trip.to === this.poses[place]) return
    this.place = place
    const to = this.poses[place]
    this.trip = this.calm.matches ? { from: to, to, t: 1, speed: 0 } : { from: between(this.trip), to, t: 0, speed: 0 }
    this.show()
    this.wake()
  }

  private readonly down = (event: PointerEvent) => {
    if (event.button !== 0) return
    this.quiet = false
    this.asleep = false
    this.pointers.set(event.pointerId, { x: event.clientX, y: event.clientY })
    if (this.pointers.size === 2) {
      const [a, b] = [...this.pointers.values()]
      this.grab = null
      this.quiet = true
      this.pinch = { size: Math.hypot(a.x - b.x, a.y - b.y), mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, pose: between(this.trip), ratio: 1 }
      return
    }
    const thing = (event.target as Element).closest<HTMLElement>('[data-thing]')?.dataset.thing as ThingId | undefined
    this.grab = { x: event.clientX, y: event.clientY, time: event.timeStamp, id: event.pointerId, thing: thing ?? null, moved: false }
  }

  private readonly move = (event: PointerEvent) => {
    const point = this.pointers.get(event.pointerId)
    if (!point) return
    point.x = event.clientX
    point.y = event.clientY
    if (this.pinch && this.pointers.size === 2) {
      const [a, b] = [...this.pointers.values()]
      const { pose, mid, size } = this.pinch
      const lowest = this.poses.apps.s * 0.9, highest = this.poses.spliteasy.s * 1.1
      const s = Math.min(highest, Math.max(lowest, (pose.s * Math.hypot(a.x - b.x, a.y - b.y)) / size))
      this.pinch.ratio = s / pose.s
      const qx = mid.x - this.middle.x, qy = mid.y - this.middle.y
      const now = { x: pose.x + qx / pose.s - ((a.x + b.x) / 2 - this.middle.x) / s, y: pose.y + qy / pose.s - ((a.y + b.y) / 2 - this.middle.y) / s, s }
      this.trip = { from: now, to: now, t: 1, speed: 0 }
      this.wake()
      return
    }
    const { grab } = this
    if (!grab || grab.id !== event.pointerId) return
    const dx = event.clientX - grab.x, dy = event.clientY - grab.y
    if (!grab.rail) {
      if (Math.hypot(dx, dy) < 7) return
      this.parts.root.setPointerCapture(event.pointerId)
      this.quiet = true
      grab.moved = true
      grab.rail = this.rail(grab, dx, dy)
      grab.x = event.clientX
      grab.y = event.clientY
      this.trail = []
      return
    }
    const { rail } = grab
    const s = rail.start.s * Math.max(0.05, 1 + (dx * rail.vx + dy * rail.vy) / rail.size)
    let t = Math.log(s / rail.from.s) / Math.log(rail.to.s / rail.from.s)
    if (t < 0) t = -0.06 * (1 - Math.exp(t * 5))
    if (t > 1) t = 1 + 0.06 * (1 - Math.exp((1 - t) * 5))
    this.trip = { from: rail.from, to: rail.to, t, speed: 0 }
    this.trail.push({ t: event.timeStamp, at: t })
    if (this.trail.length > 5) this.trail.shift()
    this.wake()
  }

  /** The line this drag runs along: from a place further away down to the object in hand. */
  private rail(grab: NonNullable<Camera['grab']>, dx: number, dy: number) {
    const inside = things.some(({ id }) => id === this.place)
    let goal: ThingId, origin: Place
    if (inside) { goal = this.place as ThingId; origin = this.back === this.place || things.some(({ id }) => id === this.back) ? 'home' : this.back }
    else {
      origin = this.place
      const column = grab.x < this.middle.x ? -1 : 1
      goal = grab.thing ?? things.find(({ side }) => side[0] === column && side[1] === (Math.abs(dy) >= Math.abs(dx) ? (dy > 0 ? -1 : 1) : grab.y < this.middle.y ? -1 : 1))!.id
    }
    const start = between(this.trip), from = this.poses[origin], to = this.poses[goal]
    // The one point that stands still while the camera travels this line, on the screen.
    const fx = ((to.x * to.s - from.x * from.s) / (to.s - from.s) - start.x) * start.s
    const fy = ((to.y * to.s - from.y * from.s) / (to.s - from.s) - start.y) * start.s
    const vx = grab.x - this.middle.x - fx, vy = grab.y - this.middle.y - fy
    return { from, to, goal, origin, start, vx, vy, size: vx * vx + vy * vy }
  }

  private readonly up = (event: PointerEvent) => {
    if (!this.pointers.delete(event.pointerId)) return
    // The click of this drag comes straight after it; the next one may be a key press.
    setTimeout(() => { this.quiet = false })
    if (this.pinch) {
      if (this.pointers.size) return
      const { ratio, mid } = this.pinch
      this.pinch = null
      const pose = between(this.trip)
      const at = { x: pose.x + (mid.x - this.middle.x) / pose.s, y: pose.y + (mid.y - this.middle.y) / pose.s }
      const nearest = things.reduce((best, { id }) => (Math.hypot(this.spots[id].x - at.x, this.spots[id].y - at.y) < Math.hypot(this.spots[best].x - at.x, this.spots[best].y - at.y) ? id : best), 'spliteasy' as ThingId)
      const inside = this.place !== 'home' && this.place !== 'apps'
      this.head(ratio > 1.12 ? (inside ? this.place : nearest) : ratio < 0.88 ? (inside ? this.back : 'apps') : this.place, 0)
      return
    }
    const { grab } = this
    this.grab = null
    if (!grab?.rail) return
    const { rail } = grab
    const first = this.trail[0], last = this.trail.at(-1)
    const speed = first && last && last.t > first.t && event.timeStamp - last.t < 60 ? ((last.at - first.at) / (last.t - first.t)) * 1000 : 0
    const started = this.place === rail.goal ? 1 : 0
    const end = this.trip.t + speed * 0.2
    const goal = started ? end > 0.72 : end > 0.28
    const place = goal ? rail.goal : rail.origin
    if (!goal) this.trip = { from: rail.to, to: rail.from, t: 1 - this.trip.t, speed: 0 }
    this.trip.speed = goal ? speed : -speed
    this.arrive(place)
  }

  private head(place: Place, speed: number) {
    this.trip = { from: between(this.trip), to: this.poses[place], t: 0, speed }
    this.arrive(place)
  }

  private arrive(place: Place) {
    if (this.calm.matches) this.trip = { from: this.trip.to, to: this.trip.to, t: 1, speed: 0 }
    const moved = place !== this.place
    this.place = place
    if (moved) this.parts.went(place)
    this.wake()
  }

  private wake() {
    if (this.frame) return
    this.last = 0
    this.frame = requestAnimationFrame(this.tick)
  }

  private readonly tick = (now: number) => {
    this.frame = 0
    const dt = this.last ? Math.min(0.04, (now - this.last) / 1000) : 1 / 60
    this.last = now
    const { trip } = this
    let moving = Boolean(this.grab?.rail || this.pinch)
    if (!moving && (trip.t !== 1 || trip.speed)) {
      // A spring that arrives without passing the place it goes to.
      trip.speed += ((1 - trip.t) * 90 - trip.speed * 18.5) * dt
      trip.t += trip.speed * dt
      if (Math.abs(1 - trip.t) < 0.0004 && Math.abs(trip.speed) < 0.004) { trip.t = 1; trip.speed = 0 }
      moving = true
    }
    if (!this.calm.matches) this.time += dt
    this.odd = !this.odd
    if (moving || this.odd) this.show(moving)
    if (moving || !this.calm.matches) this.frame = requestAnimationFrame(this.tick)
  }

  private show(moving = false) {
    const pose = between(this.trip)
    const { title, objects, root } = this.parts
    this.ground?.draw(pose, this.time)
    if (!moving && root.dataset.still === 'true') return
    root.dataset.still = String(!moving)
    const at = (x: number, y: number) => `translate(${((x - pose.x) * pose.s + this.middle.x).toFixed(2)}px, ${((y - pose.y) * pose.s + this.middle.y).toFixed(2)}px)`
    title.style.transform = `${at(0, 0)} scale(${pose.s.toFixed(4)}) translate(-50%, -50%)`
    let under = 0
    const deep = Math.min(1, Math.max(0, Math.log(pose.s) / Math.log(this.poses.spliteasy.s)))
    for (const { id, tilt, side } of things) {
      const { x, y, unit } = this.spots[id]
      const goal = this.poses[id]
      // Read up close an object lies straight; from further away it lies as it was dropped.
      const close = deep * Math.max(0, 1 - Math.hypot(pose.x - goal.x, pose.y - goal.y) * pose.s / 260)
      if (side[1] > 0) under = Math.max(under, close)
      objects[id].style.transform = `${at(x, y)} rotate(${(tilt * (1 - close * close * (3 - 2 * close))).toFixed(3)}deg) scale(${(pose.s * unit).toFixed(4)}) translate(-50%, -50%)`
    }
    // Below the statement its letters would end up behind the header: they step aside.
    title.style.opacity = (1 - Math.min(1, under * 1.6)).toFixed(3)
  }

  dispose() {
    cancelAnimationFrame(this.frame)
    this.off.forEach((run) => run())
    this.ground?.dispose()
  }
}
