import { Scene, type Act } from '../../stage/Scene'

export const order = ['spliteasy', 'mindshift', 'lexidash'] as const
export type Inside = (typeof order)[number]

class Spring {
  v = 0
  goal: number
  constructor(public x: number, private readonly k: number, private readonly c: number) { this.goal = x }
  step(dt: number) {
    for (let i = 0; i < 2; i++) {
      this.v += ((this.goal - this.x) * this.k - this.v * this.c) * (dt / 2)
      this.x += this.v * (dt / 2)
    }
    if (Math.abs(this.v) + Math.abs(this.goal - this.x) < 0.02) { this.x = this.goal; this.v = 0; return false }
    return true
  }
  jump(x: number) { this.x = this.goal = x; this.v = 0 }
}

const clamp = (n: number, a = 0, b = 1) => Math.min(b, Math.max(a, n))
const noise = (n: number) => { const s = Math.sin(n * 91.17) * 43758.5453; return s - Math.floor(s) }

/**
 * The two lines of the statement are the two halves of a lid. Open, there is a mess
 * between them; shut, one thing is left. Everything inside hangs by its lower edge
 * from the lower line, so what the lid closes on is always the result.
 */
export class Lid {
  private readonly scene: Scene | null = null
  private readonly calm = matchMedia('(prefers-reduced-motion: reduce)').matches
  private readonly el
  private readonly open = new Spring(0, 260, 21)
  private readonly solved = new Spring(0, 9000, 190)
  private readonly nudge = new Spring(0, 500, 16)
  private held = -1
  private coming = -1
  private room = 280
  private rest = 104
  private hand: { y: number; from: number; far: number } | null = null
  private closing = false
  private auto = 0
  private stream = 0
  private speed = 0
  private touched = false
  private greeting = -0.8
  private frame = 0
  private then = 0
  private heights: number[] = [1, 1, 1]
  private readonly off: (() => void)[] = []

  constructor(root: HTMLElement, private readonly tell: (at: Inside | null) => void) {
    const one = (s: string) => root.querySelector<HTMLElement>(s)!
    const all = (s: string) => [...root.querySelectorAll<HTMLElement>(s)]
    this.el = {
      root, board: one('.tl-board'), stack: one('.tl-stack'), title: one('h1'), upper: one('.tl-upper'), lower: one('.tl-lower'), low: one('.tl-low'), band: one('.tl-band'), inner: one('.tl-inner'),
      things: all('.tl-thing'), halves: all('.tl-half'), total: all('.tl-total'), sums: all('.tl-sum'), feed: one('.tl-feed'), strip: one('.tl-strip'), habit: one('.tl-habit'), tick: one('.tl-tick'), rows: all('.tl-row'),
    }
    try {
      this.scene = new Scene(one('.tl-backdrop'), () => {})
      const field: Act = { resize() {}, prepare() {}, drawShadow() {}, draw() {}, recolor() {}, step: () => !!this.frame, field: () => ({ parted: 0, seam: 0 }) }
      this.scene.setAct(field)
    } catch { /* The gradient in the style sheet stands in. */ }
    const sizes = new ResizeObserver(() => this.measure())
    sizes.observe(this.el.board)
    this.off.push(() => sizes.disconnect())
    if (this.calm) { this.held = 0; this.touched = true; this.tell(order[0]); this.solved.jump(1) }
    this.measure()
    if (this.calm) this.open.jump(this.rest)
    root.dataset.ready = 'true'
    this.wake()
  }

  private measure() {
    const { board, title, upper, lower, low, root, halves, things } = this.el
    const width = board.clientWidth, height = board.clientHeight
    const row = low.offsetHeight
    const tile = Math.min(72, (width - 32) / 5)
    root.style.setProperty('--tile', `${tile}px`)
    this.rest = tile + 40
    const least = Math.max(236, tile * 3 + 48)
    const budget = (height - row - least) / 2
    title.style.fontSize = '100px'
    upper.style.fontSize = lower.style.fontSize = ''
    const fitted = [upper, lower].map((line) => Math.min((width / line.offsetWidth) * 100, budget / 0.94))
    upper.style.fontSize = `${fitted[0]}px`
    lower.style.fontSize = `${fitted[1]}px`
    const seam = upper.offsetHeight - fitted[0] * 0.12
    root.style.setProperty('--seam', `${seam}px`)
    root.style.setProperty('--below', `${upper.offsetHeight + lower.offsetHeight + 12}px`)
    this.room = Math.min(height - row - upper.offsetHeight - lower.offsetHeight - 24, 420)
    root.style.setProperty('--room', `${this.room + 14}px`)
    this.heights = things.map((thing) => thing.offsetHeight)

    const w = halves[0].offsetWidth, h = halves[0].offsetHeight
    const edges: number[][][] = [[], []]
    for (let y = 0, i = 0; y <= h + 6; y += 5, i++) {
      const x = w / 2 + Math.sin(y / h * 7) * 7 + (noise(i) - 0.5) * 6
      edges[0].push([x + 2 + noise(i + 50) * 3, y])
      edges[1].push([x, y])
    }
    halves.forEach((half, i) => {
      const side = i ? w : 0
      half.style.clipPath = `polygon(${[[side, 0], ...edges[i], [side, h + 6]].map(([x, y]) => `${x.toFixed(1)}px ${y.toFixed(1)}px`).join(',')})`
    })
    this.scene?.resize()
    if (this.held >= 0) this.open.goal = this.rest
    this.paint()
  }

  private wake() {
    if (this.frame) return
    this.then = 0
    this.frame = requestAnimationFrame(this.tick)
  }

  private readonly tick = (now: number) => {
    const dt = this.then ? Math.min((now - this.then) / 1000, 0.04) : 1 / 60
    this.then = now
    if (!this.touched) this.greet(dt)
    if (this.auto > 0 && (this.auto -= dt) <= 0) this.shut()
    let moving = !this.touched || !!this.hand || this.auto > 0
    if (!this.hand) moving = this.open.step(dt) || moving
    // The lid meets what is inside: that is the moment the job is done.
    if (this.closing && this.open.x < this.rest * 1.25) {
      this.closing = false
      this.solved.goal = 1
      this.nudge.v = -90
      navigator.vibrate?.(18)
    }
    if (this.solved.goal !== this.solved.x) { this.solved.x = Math.min(1, this.solved.x + dt * 2.8); moving = true }
    moving = this.nudge.step(dt) || moving
    const noisy = this.showing === 1 && this.solved.x < 1
    this.speed += ((noisy ? 260 + this.open.x * 1.6 : 0) - this.speed) * Math.min(1, dt * 6)
    this.stream += this.speed * dt
    if (noisy) moving = true
    this.paint()
    this.frame = moving ? requestAnimationFrame(this.tick) : 0
  }

  private get showing() { return this.coming >= 0 ? this.coming : this.held }

  /** Untouched, the lid lifts a little and drops again. */
  private greet(dt: number) {
    const before = this.greeting
    this.greeting += dt
    const at = (t: number) => before < t && this.greeting >= t
    if (at(0)) { this.coming = 0; this.open.goal = 92 }
    if (at(0.9)) this.open.goal = 0
    if (this.greeting > 5.5) this.greeting = -0.01
  }

  private begin() {
    if (!this.touched) { this.touched = true; this.solved.jump(0) }
    this.auto = 0
    this.closing = false
  }

  /** Something new is on its way as soon as the lid opens past what it holds. */
  private fetch() {
    if (this.coming >= 0) return
    this.coming = (this.held + 1) % order.length
    this.solved.jump(0)
    this.tell(order[this.coming])
  }

  press(y: number) {
    const fresh = !this.touched
    this.begin()
    if (fresh) this.tell(order[0])
    this.hand = { y, from: this.open.x, far: 0 }
    this.wake()
  }

  move(y: number) {
    const { hand } = this
    if (!hand) return
    const way = y - hand.y
    hand.far = Math.max(hand.far, Math.abs(way))
    if (hand.far < 5) return
    let to = hand.from + way * 2
    if (to > this.room) to = this.room
    if (to < 0) to = 0
    if (to > (this.held >= 0 ? this.rest : 0) + 6) this.fetch()
    this.open.jump(to)
    this.wake()
  }

  release() {
    const { hand } = this
    this.hand = null
    if (!hand) return
    if (hand.far < 5) this.pull()
    else this.shut()
  }

  /** Lets the lid fall shut round what is inside, or shut for good if it was pushed closed. */
  private shut() {
    const base = this.held >= 0 ? this.rest : 0
    if (this.open.x < this.rest * 0.6 && this.coming < 0) return this.empty()
    if (this.coming >= 0) {
      if (this.open.x < base + 60) {
        this.coming = -1
        this.open.goal = base
        this.solved.jump(this.held >= 0 ? 1 : 0)
        this.tell(this.held >= 0 ? order[this.held] : null)
        return this.wake()
      }
      this.held = this.coming
      this.coming = -1
      this.closing = true
    }
    this.open.goal = this.rest
    if (this.calm) { this.open.jump(this.rest); this.closing = false; this.solved.jump(1) }
    this.wake()
  }

  empty() {
    this.begin()
    this.held = this.coming = -1
    this.open.goal = 0
    if (this.calm) this.open.jump(0)
    this.tell(null)
    this.wake()
  }

  /** A tap, a click or a key: one whole pull. */
  pull() {
    this.begin()
    this.fetch()
    if (this.calm) { this.open.jump(this.room); return this.shut() }
    this.open.goal = this.room
    this.auto = 1.25
    this.wake()
  }

  private paint() {
    const { upper, lower, low, band, inner, things, halves, total, sums, feed, strip, habit, tick, rows } = this.el
    const open = this.open.x
    // Shut, the statement stands in the middle; opening parts both lines from there, so the thumb goes half the way.
    this.el.stack.style.transform = `translateY(${((this.room - open) / 2).toFixed(2)}px)`
    const shift = `translateY(${open.toFixed(2)}px)`
    lower.style.transform = low.style.transform = shift
    upper.style.transform = `translateY(${this.nudge.x.toFixed(2)}px)`
    const seen = Math.max(0, open + 6)
    band.style.transform = `translateY(calc(${seen.toFixed(2)}px - 100%))`
    inner.style.transform = `translateY(calc(100% - ${seen.toFixed(2)}px))`

    // What was held slides down behind the lower line while the next thing comes out from under the upper one.
    const away = this.coming >= 0 && this.held >= 0 ? clamp((open - this.rest) / 90) : 0
    const place = (i: number, floor: number) => { things[i].style.transform = `translateY(${(floor - this.heights[i]).toFixed(2)}px)`; things[i].style.zIndex = i === this.coming ? '1' : '0' }
    things.forEach((thing, i) => { thing.style.visibility = i === this.coming || (i === this.held && away < 1) ? 'visible' : 'hidden' })
    if (this.held >= 0) place(this.held, open + this.rest * away * 1.2)
    if (this.coming >= 0) place(this.coming, this.held >= 0 ? open - this.rest * (1 - away) : open)

    const s = this.solved.x
    const near = (k: number) => (this.showing === k && this.held !== k ? s : this.held === k ? (this.coming >= 0 ? 1 : s) : s)
    const bill = near(0), quiet = near(1), word = near(2)
    const pulled = clamp((open - (this.held >= 0 ? this.rest : 0)) / Math.max(1, this.room - this.rest))
    const e = 1 - (1 - bill) ** 3
    halves.forEach((half, i) => { const way = i ? 1 : -1; half.style.transform = `translateX(${(way * e * 13).toFixed(2)}px) rotate(${(way * (e * 2.2 + Math.sin(bill * 9) * (1 - bill) * 2)).toFixed(3)}deg)` })
    total.forEach((t) => { t.style.opacity = (1 - clamp(bill * 3)).toFixed(3) })
    sums.forEach((t) => { t.style.opacity = clamp(bill * 3 - 1).toFixed(3) })

    const pack = strip.offsetHeight / 2 || 1
    strip.style.transform = `translateY(${(-(this.stream % pack)).toFixed(1)}px)`
    feed.style.transform = `scaleY(${Math.max(0.0, 1 - clamp(quiet * 2.2)).toFixed(3)})`
    const up = clamp(quiet * 2 - 0.7)
    habit.style.transform = `translateY(${((1 - up) * 26).toFixed(1)}px)`
    habit.style.opacity = up.toFixed(3)
    tick.style.strokeDashoffset = (1 - clamp(quiet * 3 - 2)).toFixed(3)

    rows.forEach((row, r) => {
      if (r < 2) row.style.opacity = (1 - word).toFixed(3)
      const at = r === 2 ? word * 1.5 : this.coming === 2 ? (pulled - 0.42 - r * 0.24) * 5 : 2
      ;[...row.children].forEach((node, i) => {
        const tile = node as HTMLElement
        const k = clamp(at - i * 0.12, 0, 0.5) * 2
        tile.style.transform = `rotateX(${(k < 0.5 ? k * 180 : (k - 1) * 180).toFixed(1)}deg)`
        tile.dataset.shown = String(k >= 0.5)
      })
    })
  }

  dispose() {
    cancelAnimationFrame(this.frame)
    this.off.forEach((f) => f())
    this.scene?.dispose()
  }
}
