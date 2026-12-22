import type { Act } from '../../stage/Scene'

/**
 * A receipt folded small on the landing. One number, `p`, says how far it is unfolded:
 * 0 lies folded under the statement, 1 is the app's page. Everything on the screen is a
 * function of `p`, so pulling, letting go and Back all walk the same path.
 */
export interface Parts {
  root: HTMLElement
  stage: HTMLElement
  statement: HTMLElement
  sheet: HTMLElement
  shadow: HTMLElement
  slices: HTMLElement[]
  live: HTMLElement
  receipt: HTMLElement
  mark: HTMLElement
  name: HTMLElement
  job: HTMLElement
  grip: HTMLElement
  arrow: SVGElement
  after: HTMLElement
}

interface Spot { x: number; y: number; s: number }

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const mix = (a: number, b: number, k: number) => a + (b - a) * k
const soft = (p: number, a: number, b: number) => { const k = clamp((p - a) / (b - a)); return k * k * (3 - 2 * k) }
const px = (n: number) => `${n.toFixed(2)}px`

/** What shows of the folds while the receipt is closed: the edge of the folded stack. */
const closed = 0.07
const depth = 760

export class Fold {
  p = 0
  private v = 0
  private goal = 0
  private hand: number | null = null
  private frame = 0
  private last = 0
  private vw = 1
  private vh = 1
  private W = 1
  private land = { x: 0, y: 0, s: 1 }
  private x1 = 0
  private T = 84
  /** Heights of the two folded pairs, open. */
  private pairs = [88, 170]
  private C = 200
  private text = 170
  private spots: Record<'mark' | 'name' | 'job', [Spot, Spot]> = { mark: [{ x: 0, y: 0, s: 1 }, { x: 0, y: 0, s: 1 }], name: [{ x: 0, y: 0, s: 1 }, { x: 0, y: 0, s: 1 }], job: [{ x: 0, y: 0, s: 1 }, { x: 0, y: 0, s: 1 }] }
  private scrolls = { landing: 0, page: 0 }
  private from = 0
  private grabbed = 0
  private ready = false
  private tugging = false
  calm = false
  wake = () => {}

  private readonly lit
  private readonly texts
  private readonly prices
  private readonly halves
  private readonly shares

  constructor(private readonly parts: Parts, private readonly decided: (open: boolean) => void) {
    const all = (name: string) => Array.from(parts.sheet.querySelectorAll<HTMLElement>(name))
    this.lit = all('.pp-lit')
    this.texts = all('.pp-slice .pp-middle')
    this.prices = all('td')
    this.halves = all('.pp-half')
    this.shares = all('.pp-share')
  }

  /** For the field behind: its colours part as the page opens. */
  readonly act: Act = {
    resize: () => {}, prepare: () => {}, drawShadow: () => {}, draw: () => {}, recolor: () => {},
    step: () => this.frame !== 0,
    field: () => ({ parted: 0.15 + 0.85 * clamp(this.p), seam: this.vw / 2 }),
  }

  measure() {
    const { root, stage, statement, live, receipt, name } = this.parts
    this.vw = stage.clientWidth
    this.vh = stage.clientHeight
    const wide = this.vw / this.vh > 1.1
    const W = (this.W = wide ? Math.min(680, this.vw) : this.vw)
    const g = wide ? 44 : this.vw * 0.05128
    const set = (key: string, value: number) => root.style.setProperty(key, `${value}px`)
    set('--w', W)
    set('--g', g)
    set('--row', 27)
    set('--air', 0)
    const measured = () => (live.lastElementChild as HTMLElement).offsetHeight
    this.text = measured()
    const target = this.vh - 58
    const bare = name.offsetWidth / 100
    const size = (stacked: boolean) => Math.min((W - 2 * g - (stacked ? 0 : 66)) / bare, 96)
    /** From the top of the page to where the folded text begins. */
    const head = (stacked: boolean) => (stacked ? 68 + 64 + size(true) + 58 : 68 + 56 + 50)
    const spare = (stacked: boolean) => target - head(stacked) - this.text - receipt.offsetHeight
    // With height to spare the mark stands above the name, and the name fills the line.
    const stacked = spare(true) > 20
    let left = Math.max(0, spare(stacked))
    const row = 27 + Math.min(left / 5, 15)
    left -= (row - 27) * 5
    set('--row', row)
    set('--air', Math.min(28, left * 0.5))
    const above = Math.min(40, left * 0.3)
    this.text = measured()
    this.pairs = [head(stacked) + above - this.T, this.text]
    this.C = receipt.offsetHeight
    const first = 68 + above, big = size(stacked)
    const y1 = stacked ? first + 64 : first + (56 - big) / 2
    this.spots = {
      mark: [{ x: g, y: 18, s: 50 / 56 }, { x: g, y: first, s: 1 }],
      name: [{ x: g + 62, y: 17, s: 0.31 }, { x: g + (stacked ? -2 : 66), y: y1, s: big / 100 }],
      job: [{ x: g + 63, y: 49, s: 0.72 }, { x: g, y: stacked ? y1 + big + 10 : first + 60, s: 1 }],
    }
    const whole = this.T + (this.pairs[0] + this.pairs[1]) * closed + this.C
    const y0 = statement.offsetTop + statement.offsetHeight + 12
    const s0 = clamp((this.vh - y0 - 150) / whole, 0.6, wide ? 0.82 : 0.8)
    this.land = { x: wide ? this.vw * 0.72 - (W * s0) / 2 : (this.vw - W * s0) / 2, y: y0, s: s0 }
    this.x1 = (this.vw - W) / 2
    set('--whole', this.T + this.pairs[0] + this.pairs[1] + this.C)
    set('--first', this.T)
    set('--second', this.T + this.pairs[0])
    set('--third', this.T + this.pairs[0] + this.pairs[1])
    set('--pair1', this.pairs[0])
    set('--pair2', this.pairs[1])
    set('--under', this.vh - this.bottom(1) - 50)
    this.ready = true
    this.paint()
  }

  /** How far each folded pair is open, 0 to 1. A sheet pulled past its length goes a little slack. */
  private open(i: number, p: number) {
    if (p > 1) return 1 - (p - 1) * 0.6
    const k = i === 0 ? clamp(p / 0.9) : clamp((p - 0.1) / 0.9)
    return closed + (1 - closed) * Math.sin((k * Math.PI) / 2) ** 1.25
  }

  private place(p: number) {
    const k = p < 0 ? p * 0.4 : p > 1 ? 1 : soft(p, 0, 1) * 0.7 + p * 0.3
    return { x: mix(this.land.x, this.x1, k), y: mix(this.land.y, 0, k), s: mix(this.land.s, 1, k) }
  }

  private bottom(p: number) {
    const { y, s } = this.place(p)
    return y + s * (this.T + this.pairs[0] * this.open(0, p) + this.pairs[1] * this.open(1, p) + this.C)
  }

  /** The `p` at which the lower edge of the paper is under the thumb. */
  private at(y: number) {
    const low = this.bottom(0), high = this.bottom(1)
    if (y <= low) return Math.max(-0.12, (y - low) / 500)
    if (y >= high) return Math.min(1.1, 1 + (y - high) / 700)
    let a = 0, b = 1
    for (let i = 0; i < 18; i++) { const m = (a + b) / 2; if (this.bottom(m) < y) a = m; else b = m }
    return (a + b) / 2
  }

  /** Would letting go now open the page? */
  private get opens() {
    return this.from < 0.5 ? this.p > 0.42 : this.p > 0.62
  }

  private paint() {
    const { statement, sheet, shadow, slices, live, receipt, mark, name, job, grip, arrow, after, root } = this.parts
    const p = this.p, { x, y, s } = this.place(p), W = this.W
    const flat = p === 1
    sheet.style.transform = `translate(${px(x)}, ${px(y)}) scale(${s.toFixed(5)})`
    statement.style.opacity = (1 - soft(p, 0.3, 0.75)).toFixed(3)
    let top = this.T
    for (let i = 0; i < 2; i++) {
      const half = this.pairs[i] / 2
      const c = this.open(i, p)
      const angle = Math.acos(clamp(c))
      const deg = (angle * 180) / Math.PI
      const visible = half * c
      const middle = top + visible
      const eye = `translate(${W / 2}px, ${px(middle)}) perspective(${depth}px) translate(${-W / 2}px, 0)`
      slices[i * 2].style.transform = `${eye} translateY(${px(-visible)}) rotateX(${(-deg).toFixed(3)}deg)`
      slices[i * 2 + 1].style.transform = `${eye} translateY(${px(visible)}) rotateX(${deg.toFixed(3)}deg) translateY(${-half}px)`
      const dark = Math.min(1, (1 - c) * 1.5) ** 0.8
      ;(slices[i * 2].lastElementChild as HTMLElement).style.opacity = (dark * 0.75).toFixed(3)
      ;(slices[i * 2 + 1].lastElementChild as HTMLElement).style.opacity = (dark * 0.4).toFixed(3)
      top += visible * 2
    }
    receipt.style.transform = `translateY(${px(top)})`
    const height = top + this.C
    shadow.style.transform = `translate(${px(x)}, ${px(y)}) scale(${s.toFixed(5)}, ${((s * (height - 9)) / (this.T + this.pairs[0] + this.pairs[1] + this.C)).toFixed(5)})`
    const go = soft(p, 0.05, 0.95)
    for (const [element, key, k] of [[mark, 'mark', go], [name, 'name', go], [job, 'job', go]] as const) {
      const [a, b] = this.spots[key]
      element.style.transform = `translate(${px(mix(a.x, b.x, k))}, ${px(mix(a.y, b.y, k))}) scale(${mix(a.s, b.s, k).toFixed(4)})`
    }
    grip.style.transform = `translate(${px(x + (W * s) / 2)}, ${px(y + s * height)})`
    arrow.style.transform = `rotate(${this.opens ? 180 : 0}deg)`
    // Written on the few elements that change, not as variables on the page: every frame then only moves layers.
    const fade = (list: Iterable<HTMLElement>, value: number) => { for (const element of list) element.style.opacity = clamp(value).toFixed(3) }
    const shared = soft(p, 0.35, 0.95)
    fade(this.lit, soft(p, 0.1, 1))
    fade(this.texts, soft(p, 0.15, 0.5))
    fade(this.prices, 1 - 2.5 * shared)
    fade(this.halves, 3 * shared - 1.5)
    fade(this.shares, 1.6 * shared - 0.4)
    fade([after], soft(p, 0.7, 1))
    for (const share of this.shares) share.style.transform = `scaleY(${(0.7 + 0.3 * shared).toFixed(4)})`
    this.halves[0].style.transform = `translateX(${px((1 - shared) * 84)})`
    live.style.visibility = flat ? 'visible' : 'hidden'
    for (const slice of slices) slice.style.visibility = flat ? 'hidden' : 'visible'
    after.hidden = p <= 0
    root.dataset.flat = String(flat)
  }

  private scroll(p: number) {
    const top = mix(this.scrolls.landing, this.scrolls.page, clamp(p))
    if (!this.tugging && Math.abs(window.scrollY - top) > 0.5) window.scrollTo({ top, behavior: 'instant' })
  }

  private remember() {
    this.tugging = false
    if (this.p <= 0.001) this.scrolls = { landing: window.scrollY, page: 0 }
    else if (this.p >= 0.999) this.scrolls.page = window.scrollY
  }

  private run() {
    if (this.frame) return
    this.last = 0
    this.frame = requestAnimationFrame(this.tick)
    this.wake()
  }

  private readonly tick = (now: number) => {
    this.frame = 0
    const dt = this.last ? Math.min((now - this.last) / 1000, 0.04) : 1 / 60
    this.last = now
    const before = this.p
    if (this.hand !== null) {
      const goal = this.at(this.hand)
      this.p += (goal - this.p) * Math.min(1, dt * 45)
      this.v += ((this.p - before) / dt - this.v) * Math.min(1, dt * 18)
      if (this.from < 0.5 ? before <= 0.42 && this.p > 0.42 : before >= 0.62 && this.p < 0.62) navigator.vibrate?.(8)
    } else {
      for (let i = 0; i < 4; i++) {
        this.v += ((this.goal - this.p) * 120 - this.v * 17) * (dt / 4)
        this.p += this.v * (dt / 4)
      }
      if (Math.abs(this.goal - this.p) < 0.0006 && Math.abs(this.v) < 0.01) { this.p = this.goal; this.v = 0 }
    }
    this.paint()
    this.scroll(this.p)
    if (this.hand !== null || this.p !== this.goal) this.frame = requestAnimationFrame(this.tick)
  }

  /** Walks to one of the two ends from wherever it is. */
  go(open: boolean, jump = false) {
    if (!this.ready) return
    if (this.hand !== null) return
    this.remember()
    this.goal = open ? 1 : 0
    if (this.p === this.goal) return
    if (jump || this.calm) {
      this.p = this.goal
      this.v = 0
      this.paint()
      this.scroll(this.p)
      this.wake()
    } else this.run()
  }

  /** One small tug by itself, so the folds show that there is more in there. */
  tug() {
    if (this.calm || this.p || this.hand !== null) return
    this.remember()
    this.tugging = true
    this.v = 3.4
    this.run()
  }

  take(y: number) {
    this.remember()
    this.from = this.goal
    this.v = 0
    // Taking hold of it in flight stops it right there.
    this.hand = this.bottom(clamp(this.p))
    this.grabbed = this.hand - (y + window.scrollY)
  }

  pull(y: number) {
    this.hand = y + window.scrollY + this.grabbed
    this.run()
  }

  drop(tapped: boolean) {
    this.hand = null
    const next = tapped ? this.from < 0.5 : this.opens || (this.v > 1.8 && this.p > 0.1)
    const open = !tapped && this.from > 0.5 && this.v < -1.8 ? false : next
    this.goal = open ? 1 : 0
    if (this.calm) { this.p = this.goal; this.paint() } else this.run()
    this.decided(open)
  }

  dispose() {
    cancelAnimationFrame(this.frame)
  }
}
