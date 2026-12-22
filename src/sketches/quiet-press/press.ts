import { readColor, type Color } from '../../stage/gl'
import { Field, reach, type Front } from './field'
import { drawPost, words, type Tones } from './posts'

export interface PressParts {
  stage: HTMLElement
  air: HTMLElement
  overlay: HTMLCanvasElement
  slot: HTMLElement
  bar: HTMLElement
  hold: HTMLElement
  verdict: HTMLElement
  words: HTMLElement[]
  /** Everything whose colour turns when the front passes it. */
  turning: HTMLElement[]
  /** Where the feed sticks its badges on the page, as fractions of each element's box. */
  stuck: { element: HTMLElement; x: number; y: number }[]
  changed(blocked: boolean): void
}

interface Badge {
  x: number
  y: number
  count: number
  rate: number
  size: number
  speed: number
}

const seconds = 1.25
const rest = 46
const mix = (a: number, b: number, k: number) => a + (b - a) * k
const clamp = (v: number) => Math.min(1, Math.max(0, v))
const smooth = (v: number) => { const k = clamp(v); return k * k * (3 - 2 * k) }
const near = (dt: number, rate: number) => 1 - Math.exp(-dt * rate)

/** The feed's motor, the thumb that stalls it, and the dusk that spreads while it does. */
export class Press {
  private readonly field: Field
  private readonly pen: CanvasRenderingContext2D
  private readonly reduced = matchMedia('(prefers-reduced-motion: reduce)')
  private readonly cleanup: (() => void)[] = []
  private frame = 0
  private last = 0
  private seen = true
  private width = 1
  private height = 1
  private ratio = 1
  private window = { x: 0, y: 0, w: 1, h: 1, bar: 56 }
  private home = { x: 0, y: 0 }
  private front: Front = { x: 0, y: 0, radius: rest, bend: 0.02, turn: 0 }
  private far = 1000
  private tones: Tones[] = []
  private hush: Tones[] = []
  private airs: Color[] = []
  private noise: [Color, Color, Color] = [[1, 1, 1], [1, 1, 1], [1, 1, 1]]
  private dusk: [Color, Color, Color] = [[0, 0, 0], [0, 0, 0], [0, 0, 0]]
  private paint: Record<string, string> = {}
  private badges: Badge[] = []
  private posts = new Map<number, Badge>()

  /** How far the thumb has pushed the quiet, 0..1. */
  private pushed = 0
  private holding = false
  private ghost = 0
  private untouched = true
  private waited = 0
  blocked = false
  /** 0: posts stand in the feed. 1: they lie at the horizon. */
  private sunk = 0
  private night = 0
  private ticked = false

  private motor = 1
  private surge = 0
  private phase = 0.2
  private noisy = 3
  private hit = 0
  private jolt = { y: 0, speed: 0, turn: 0, turnSpeed: 0 }
  private clock = 30
  private ticks = 0

  constructor(private readonly parts: PressParts) {
    this.field = new Field(parts.air)
    this.pen = parts.overlay.getContext('2d')!
    const listen = (source: EventTarget, type: string, handler: () => void) => {
      source.addEventListener(type, handler)
      this.cleanup.push(() => source.removeEventListener(type, handler))
    }
    listen(document, 'visibilitychange', () => this.wake())
    listen(this.reduced, 'change', () => { if (this.reduced.matches) this.settle(); this.wake() })
    const seen = new IntersectionObserver(([entry]) => { this.seen = entry.isIntersecting; this.wake() })
    seen.observe(parts.stage)
    const theme = new MutationObserver(() => { this.recolor(); this.wake() })
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
    const sizes = new ResizeObserver(() => this.resize())
    sizes.observe(parts.stage)
    sizes.observe(parts.slot)
    this.cleanup.push(() => seen.disconnect(), () => theme.disconnect(), () => sizes.disconnect())
    this.badges = parts.stuck.map((_, i) => ({ x: 0, y: 0, count: 2 + i * 5, rate: 4 + ((i * 7) % 5) * 3, size: 1, speed: 0 }))
    this.recolor()
    this.noise = [this.airs[0], this.airs[1], this.airs[5]]
    this.resize()
    if (this.reduced.matches) this.settle()
    this.wake()
  }

  private recolor() {
    const { stage } = this.parts
    const style = getComputedStyle(stage)
    const read = (name: string) => style.getPropertyValue(`--${name}`).trim()
    this.tones = words.map((_, i) => ({ back: read(`post${i}`), front: read(`shout${i}`), ink: read('noise-ink') }))
    this.hush = words.map((_, i) => ({ back: read(`hill${i % 3}`), front: read(`hush${i % 3}`), ink: read(`hill${i % 3}`) }))
    this.airs = words.map((_, i) => readColor(stage, `--air${i}`))
    this.dusk = [readColor(stage, '--dusk0'), readColor(stage, '--dusk1'), readColor(stage, '--dusk2')]
    for (const name of ['window', 'window-hush', 'badge', 'badge-type', 'line']) this.paint[name] = read(name)
  }

  private resize() {
    const { stage, overlay, slot, bar, hold, stuck, verdict } = this.parts
    const box = stage.getBoundingClientRect()
    this.width = box.width
    this.height = box.height
    this.ratio = Math.min(devicePixelRatio || 1, 2)
    overlay.width = Math.round(box.width * this.ratio)
    overlay.height = Math.round(box.height * this.ratio)
    this.field.resize(box.width, box.height, Math.min(this.ratio, 1.5))
    const place = slot.getBoundingClientRect()
    // The feed's name climbs from its bar to the headline's place.
    stage.style.setProperty('--climb', `${place.top - verdict.getBoundingClientRect().top + 14}px`)
    this.window = { x: place.left - box.left, y: place.top - box.top, w: place.width, h: place.height, bar: bar.offsetHeight }
    this.home = { x: this.window.x + hold.offsetLeft + hold.offsetWidth / 2, y: this.window.y + hold.offsetTop + hold.offsetHeight / 2 }
    if (!this.holding && this.pushed === 0) { this.front.x = this.home.x; this.front.y = this.home.y }
    this.far = Math.max(...[[0, 0], [box.width, 0], [0, box.height], [box.width, box.height]].map(([x, y]) => Math.hypot(x - this.home.x, y - this.home.y))) * 1.22
    stuck.forEach(({ element, x, y }, i) => {
      const at = element.getBoundingClientRect()
      this.badges[i].x = at.left - box.left + at.width * x
      this.badges[i].y = at.top - box.top + at.height * y
    })
    this.wake()
  }

  /** Starts the loop if it should run; it stops itself off screen, in a hidden tab, and when nothing moves. */
  wake() {
    if (this.frame || !this.seen || document.hidden) return
    this.last = 0
    this.frame = requestAnimationFrame(this.tick)
  }

  press(clientX?: number, clientY?: number) {
    if (this.blocked) return
    this.untouched = false
    this.ghost = 0
    this.holding = true
    if (clientX !== undefined && clientY !== undefined && this.pushed < 0.05) {
      const box = this.parts.stage.getBoundingClientRect()
      // Quiet starts where the thumb came down, and stays there.
      if (Math.hypot(clientX - box.left - this.home.x, clientY - box.top - this.home.y) > rest) {
        this.front.x = clientX - box.left
        this.front.y = clientY - box.top
      }
    }
    if (this.reduced.matches) this.settle()
    this.wake()
  }

  release() {
    if (!this.holding) return
    this.holding = false
    if (!this.blocked) this.surge = this.pushed
    this.wake()
  }

  /** The whole press by itself: a click from a keyboard or a screen reader. */
  through() {
    this.untouched = false
    this.ghost = 1
    if (this.reduced.matches) this.settle()
    this.wake()
  }

  tickOff(ticked: boolean) {
    this.ticked = ticked
    if (this.reduced.matches) this.night = Number(ticked)
    this.wake()
  }

  /** Lets the noise back in, from where it stood. */
  again() {
    this.blocked = false
    this.ticked = false
    this.holding = false
    this.ghost = 0
    this.surge = 1
    if (this.reduced.matches) { this.pushed = 0; this.sunk = 0; this.night = 0; this.count(1) }
    this.parts.changed(false)
    this.wake()
  }

  private settle() {
    this.pushed = 1
    this.sunk = 1
    this.motor = 0
    this.holding = false
    this.ghost = 0
    this.badges.forEach((badge) => { badge.count = 0; badge.size = 0 })
    this.block()
  }

  private count(size: number) {
    this.badges.forEach((badge, i) => { badge.count = 9 + i * 7; badge.size = size })
  }

  private block() {
    if (this.blocked) return
    this.blocked = true
    this.parts.changed(true)
  }

  private readonly tick = (now: number) => {
    this.frame = 0
    if (!this.seen || document.hidden) return
    const dt = this.last ? Math.min((now - this.last) / 1000, 0.05) : 1 / 60
    this.last = now
    const calm = this.reduced.matches
    if (!calm) this.step(dt)
    this.draw()
    const still = calm || (this.blocked && this.pushed === 1 && this.sunk > 0.999 && Math.abs(this.night - Number(this.ticked)) < 0.002)
    if (!still) this.frame = requestAnimationFrame(this.tick)
  }

  private step(dt: number) {
    // Untouched, the quiet swells once by itself and loses, so the thumb knows what to help with.
    if (this.untouched && !this.blocked) {
      this.waited += dt
      this.ghost = this.waited > 2 && this.waited < 2.42 ? 0.5 : 0
      if (this.waited > 8) this.waited = 0
    }
    const pushing = this.holding || this.ghost > 0 || this.blocked
    if (this.blocked) this.pushed = Math.min(1, this.pushed + dt * 2.6)
    else if (pushing) this.pushed = Math.min(1, this.pushed + dt / seconds)
    else if (this.sunk === 0) this.pushed = Math.max(0, this.pushed - dt * (0.9 + this.pushed * 3))
    if (!this.blocked && this.pushed >= 0.8 && (this.holding || this.ghost === 1)) {
      navigator.vibrate?.(28)
      this.block()
    }
    const ticks = Math.floor(this.pushed * 9)
    if (this.holding && !this.blocked && ticks > this.ticks) navigator.vibrate?.(6)
    this.ticks = ticks

    const strain = pushing && !this.blocked ? this.pushed : 0
    if (this.sunk === 0) this.surge = Math.max(0, this.surge - dt * 1.4)
    this.motor += ((pushing || this.sunk > 0 ? 0 : 1 + this.surge * 1.3) - this.motor) * near(dt, pushing || this.sunk > 0 ? 4.5 : 7)
    this.clock += dt * this.motor

    const before = Math.floor(this.phase)
    this.phase += dt * this.motor * 1.15
    this.hit *= Math.exp(-dt * 7)
    if (Math.floor(this.phase) > before) {
      this.hit = 1
      for (const badge of this.badges) badge.speed += 5 * this.motor
      this.jolt.speed -= 170 * this.motor
      this.jolt.turnSpeed += (before % 2 ? 26 : -26) * this.motor
    }
    const { jolt } = this
    jolt.speed += (-jolt.y * 520 - jolt.speed * 14) * dt
    jolt.y += jolt.speed * dt
    jolt.turnSpeed += (-jolt.turn * 420 - jolt.turnSpeed * 11) * dt
    jolt.turn += jolt.turnSpeed * dt

    const { front } = this
    front.turn += dt * (1.5 + strain * 16)
    front.bend += ((this.blocked ? 0.01 : 0.03 + strain * 0.09) - front.bend) * near(dt, 9)
    const first = 1 - Math.exp(-this.pushed * 13)
    const breath = this.pushed === 0 ? Math.sin(this.clock * 3.4) * 2.5 + this.hit * 3 : 0
    front.radius = rest + breath + 62 * first + (this.far - rest - 62) * this.pushed ** 2.3
    if (this.pushed === 0) {
      front.x = mix(front.x, this.home.x, near(dt, 14))
      front.y = mix(front.y, this.home.y, near(dt, 14))
    }

    this.sunk = clamp(this.sunk + dt * (this.blocked && this.pushed === 1 ? 1 / 1.1 : -1 / 0.35))
    this.night += (Number(this.ticked) - this.night) * near(dt, 2.6)
    if (Math.abs(this.night - Number(this.ticked)) < 0.002) this.night = Number(this.ticked)

    const count = (badge: Badge, inside: boolean) => {
      if (inside) badge.count = Math.max(0, badge.count - (badge.count * 7 + 14) * dt)
      else badge.count = Math.min(99, badge.count + badge.rate * dt * (1 + this.surge * 3) * (0.3 + this.motor + strain * 2))
      const goal = inside && badge.count === 0 ? 0 : 1
      badge.speed += ((goal - badge.size) * 420 - badge.speed * 17) * dt
      badge.size = Math.max(0, badge.size + badge.speed * dt)
    }
    for (const badge of this.badges) count(badge, Math.hypot(badge.x - front.x, badge.y - front.y) < front.radius)
    const top = Math.floor(this.phase) - 1
    for (let k = top; k < top + 5; k++) {
      if (!this.posts.has(k)) this.posts.set(k, { x: 0, y: 0, count: (Math.abs(k) * 5) % 9, rate: 14 + ((k * 7) % 5) * 5, size: 1, speed: 0 })
      const badge = this.posts.get(k)!
      count(badge, this.pushed > 0 && Math.hypot(badge.x - front.x, badge.y - front.y) < front.radius)
    }
    this.posts.delete(top - 1)

    const kind = Math.floor(this.phase + 0.3)
    const goals = [this.airs[kind % 6], this.airs[(kind + 1) % 6], this.airs[(kind + 5) % 6]]
    this.noise = this.noise.map((color, i) => color.map((v, j) => mix(v, goals[i][j], near(dt * Math.max(0.15, this.motor), 4))) as Color) as typeof this.noise
    this.noisy = strain
  }

  /** Where post `k` stands, and where it lies once the feed is over. */
  private post(k: number, shake: number) {
    const { x, y, w, h, bar } = this.window
    const step = Math.min(236, (h - bar) * 0.76)
    const whole = Math.floor(this.phase)
    const part = this.phase - whole
    // The feed does not glide, it whips: a short wait, then the next one lands.
    const whip = part < 0.45 ? 0 : 1 - (1 - (part - 0.45) / 0.55) ** 3 * Math.cos(((part - 0.45) / 0.55) * 2.2)
    const from = { x: x + 14, y: y + bar + 12 + (k - whole - whip) * step + shake, w: w - 28, h: step - 14, r: 30 }
    if (this.sunk === 0) return from
    const place = k - whole
    const u = smooth(this.sunk * 1.25 - Math.max(0, place) * 0.08)
    const size = Math.max(this.width, this.height) * [1.5, 1.35, 1.7, 1.5, 1.5][clamp(place / 4) * 4 | 0]
    const middle = this.width * [0.2, 0.95, 0.45, 0.5, 0.5][clamp(place / 4) * 4 | 0]
    const top = this.height * [0.735, 0.79, 0.86, 1.1, 1.1][clamp(place / 4) * 4 | 0] + this.night * 14 * (place + 1)
    return {
      x: mix(from.x, middle - size / 2, u),
      y: mix(from.y, top, u) + Math.sin(u * Math.PI) * 26,
      w: mix(from.w, size, u),
      h: mix(from.h, size, u),
      r: mix(from.r, size / 2, u),
    }
  }

  private feed(quiet: boolean) {
    const { pen, window: { x, y, w, h, bar }, sunk } = this
    const shake = quiet ? 0 : Math.sin(this.clock * 90 + this.front.turn * 9) * this.noisy * 5
    const drop = quiet ? 0 : this.jolt.y * 0.35
    const u = smooth(sunk)
    pen.save()
    pen.translate(shake, drop)
    if (u < 1) {
      pen.globalAlpha = 1 - u
      pen.fillStyle = quiet ? this.paint['window-hush'] : this.paint.window
      pen.beginPath()
      pen.roundRect(x, y, w, h, 34)
      pen.fill()
      pen.globalAlpha = 1
    }
    pen.save()
    pen.beginPath()
    if (sunk === 0) pen.roundRect(x, y + bar, w, h - bar, [0, 0, 34, 34])
    else pen.rect(mix(x, 0, clamp(sunk * 8)), mix(y + bar, 0, clamp(sunk * 8)), mix(w, this.width, clamp(sunk * 8)), mix(h - bar, this.height, clamp(sunk * 8)))
    pen.clip()
    const whole = Math.floor(this.phase)
    for (let k = whole; k < whole + 3; k++) {
      const at = this.post(k, 0)
      if (at.y > this.height) continue
      const kind = ((k % 6) + 6) % 6
      const tones = quiet ? this.hush[kind] : this.tones[kind]
      pen.fillStyle = quiet ? this.hush[sunk > 0.15 ? k - whole : kind].back : tones.back
      pen.beginPath()
      pen.roundRect(at.x, at.y, at.w, at.h, at.r)
      pen.fill()
      if (sunk > 0.4) continue
      pen.save()
      pen.translate(at.x + at.w / 2, at.y + Math.min(at.h, 240) / 2)
      drawPost(pen, kind, Math.min(at.w, 420), Math.min(at.h, 240), tones, this.clock, quiet ? 0 : this.hit, 1 - clamp(sunk * 2.6))
      pen.restore()
      const badge = this.posts.get(k)
      if (badge) {
        badge.x = at.x + at.w - 32
        badge.y = at.y + 30
        this.badge(badge)
      }
    }
    pen.restore()
    pen.restore()
  }

  private badge({ x, y, count, size }: Badge) {
    if (size < 0.02) return
    const { pen } = this
    const label = String(Math.ceil(count))
    const w = label.length > 1 ? 42 : 32
    pen.save()
    pen.translate(x, y)
    pen.scale(size, size)
    pen.fillStyle = this.paint.badge
    pen.beginPath()
    pen.roundRect(-w / 2, -16, w, 32, 16)
    pen.fill()
    pen.strokeStyle = this.paint['badge-type']
    pen.lineWidth = 2.5
    pen.stroke()
    pen.fillStyle = this.paint['badge-type']
    pen.font = '800 17px "Lexend Deca Variable"'
    pen.textAlign = 'center'
    pen.textBaseline = 'middle'
    pen.fillText(label, 0, 1)
    pen.restore()
  }

  private draw() {
    const { pen, front, parts, jolt } = this
    this.field.draw({ noise: this.noise, dusk: this.dusk, front: this.pushed === 1 ? { ...front, radius: 9999, bend: 0 } : front, time: this.clock, light: smooth(this.sunk) * (1 - this.night) })
    pen.setTransform(this.ratio, 0, 0, this.ratio, 0, 0)
    pen.clearRect(0, 0, this.width, this.height)
    if (this.pushed < 1) this.feed(false)
    pen.save()
    if (this.pushed < 1) {
      pen.beginPath()
      for (let i = 0; i <= 96; i++) {
        const a = (i / 96) * Math.PI * 2 - Math.PI
        const r = reach(front, a)
        pen.lineTo(front.x + Math.cos(a) * r, front.y + Math.sin(a) * r)
      }
      pen.closePath()
      pen.clip()
    }
    this.feed(true)
    pen.restore()
    this.badges.forEach((badge) => this.badge(badge))

    const inside = (element: HTMLElement) => {
      if (this.pushed === 1) return true
      const box = element.getBoundingClientRect()
      const stage = parts.stage.getBoundingClientRect()
      return Math.hypot(box.left + box.width / 2 - stage.left - front.x, box.top + box.height / 2 - stage.top - front.y) < front.radius
    }
    for (const element of parts.turning) element.toggleAttribute('data-quiet', inside(element))
    const shiver = Math.sin(this.clock * 90 + front.turn * 9) * this.noisy
    parts.words.forEach((element, i) => {
      const still = element.hasAttribute('data-quiet') || this.reduced.matches
      element.style.transform = still
        ? ''
        : `translate(${(shiver * (i % 2 ? 4 : -4)).toFixed(2)}px, ${(jolt.y * (0.7 + (i % 3) * 0.3)).toFixed(2)}px) rotate(${(jolt.turn * (i % 2 ? 1 : -0.8)).toFixed(3)}deg)`
    })
    parts.bar.style.transform = parts.bar.hasAttribute('data-quiet') || this.reduced.matches ? '' : `translate(${(shiver * 5).toFixed(2)}px, ${(jolt.y * 0.35).toFixed(2)}px)`
    parts.hold.style.transform = `translate(${(front.x - this.home.x).toFixed(1)}px, ${(front.y - this.home.y).toFixed(1)}px)`
    parts.stage.toggleAttribute('data-pushing', this.holding || this.ghost === 1)
  }

  dispose() {
    cancelAnimationFrame(this.frame)
    this.frame = -1
    this.cleanup.forEach((run) => run())
    this.field.dispose()
  }
}
