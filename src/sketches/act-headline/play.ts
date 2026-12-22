import { Scene, type Act } from '../../stage/Scene'

export type Word = 'apps' | 'job' | 'each'
export const words: Word[] = ['apps', 'job', 'each']
/** The drum behind the last letter of "job". Every stop is a word; only the first is the statement's. */
export const drum = ['b', 'y', 'g', 't']

/** Line height, shared with the style sheet. "apps." has no tall letters: on its own line it moves up by `tuck`. */
const tall = 0.96, tuck = 0.17

class Spring {
  v = 0
  goal: number
  constructor(public x: number, private readonly k: number, private readonly c: number) { this.goal = x }
  step(dt: number) {
    for (let i = 0; i < 2; i++) {
      this.v += ((this.goal - this.x) * this.k - this.v * this.c) * (dt / 2)
      this.x += this.v * (dt / 2)
    }
    if (Math.abs(this.v) + Math.abs(this.goal - this.x) < 0.001) { this.x = this.goal; this.v = 0; return false }
    return true
  }
  jump(x: number) { this.x = this.goal = x; this.v = 0 }
}

const clamp = (n: number, a = 0, b = 1) => Math.min(b, Math.max(a, n))
const noise = (n: number) => { const s = Math.sin(n * 91.17) * 43758.5453; return s - Math.floor(s) }

/** Lays the statement out, and lets each word do its app's job. Everything on screen moves by transform and opacity. */
export class Play {
  private readonly scene: Scene | null = null
  private readonly calm: boolean
  private readonly el
  private readonly press = new Spring(0, 520, 30)
  private readonly habit = new Spring(0, 300, 17)
  private readonly roll = new Spring(0, 190, 17)
  private readonly hop = [0, 1, 2].map(() => new Spring(0, 420, 15))
  private readonly rip = new Spring(0, 380, 30)
  private readonly apart = new Spring(0, 210, 15)
  private readonly done: Record<Word, boolean> = { apps: false, job: false, each: false }
  private active: Word | null = null
  private touched = false
  private hold: { word: Word; x: number; y: number; from: number; far: number; was: boolean; side: number; last: number; speed: number; at: number } | null = null
  private buzz = 0
  private greeting = -0.9
  private solved = 0
  private frame = 0
  private then = 0
  private clock = 0
  private box = { w: 1, h: 1, cut: 0 }
  private seam = 0
  private readonly off: (() => void)[] = []

  constructor(private readonly root: HTMLElement, private readonly tell: (word: Word | null, done: boolean, hint: boolean) => void) {
    const one = (s: string) => root.querySelector<HTMLElement>(s)!
    const all = (s: string) => [...root.querySelectorAll<HTMLElement>(s)]
    this.el = {
      title: one('h1'), lines: all('.ah-line'), groups: all('.ah-group'), board: one('.ah-board'), backdrop: one('.ah-backdrop'), apps: one('.ah-apps'), letters: all('.ah-apps i'), habit: one('.ah-habit'),
      base: one('.ah-base'), known: all('.ah-known'), cell: one('.ah-cell'), stops: all('.ah-stop'), each: one('.ah-each'), whole: one('.ah-whole'), halves: all('.ah-half'), sums: all('.ah-sum'),
    }
    const reduced = matchMedia('(prefers-reduced-motion: reduce)')
    this.calm = reduced.matches
    try {
      this.scene = new Scene(this.el.backdrop, () => {})
      const field: Act = {
        resize() {}, prepare() {}, drawShadow() {}, draw() {}, recolor() {}, step: () => this.apart.v !== 0 || this.hold?.word === 'each',
        field: () => ({ parted: clamp(this.rip.x * 0.55 + this.apart.x * 0.45), seam: this.seam }),
      }
      this.scene.setAct(field)
    } catch { /* The gradient in the style sheet stands in. */ }
    const sizes = new ResizeObserver(() => this.measure())
    sizes.observe(this.el.board)
    this.off.push(() => sizes.disconnect())
    this.measure()
    if (this.calm) {
      this.done.job = this.done.each = true
      this.solved = 1
      this.roll.jump(0); this.rip.jump(1); this.apart.jump(1)
      this.touched = true
    }
    root.dataset.ready = 'true'
    this.wake()
  }

  /** Each sentence stands on one line or on two, whichever fills the board with more letter; every line is as wide as the board. */
  private measure() {
    const { title, board, lines, groups, base, habit, each, whole, halves, apps } = this.el
    const width = board.clientWidth, height = board.clientHeight
    for (const part of [...groups, ...lines]) part.style.fontSize = ''
    title.style.fontSize = '100px'
    let best = { ink: 0, stacked: [false, false], sizes: [] as number[] }
    for (const stacked of width > height ? [[false, false]] : [[false, false], [false, true], [true, true]]) {
      groups.forEach((group, i) => { group.dataset.stacked = String(stacked[i]) })
      const wide = this.shown(stacked).map((line) => line.getBoundingClientRect().width / 100)
      const total = wide.reduce((sum, w, i) => sum + (width / w) * (stacked[0] && i === 1 ? tall - tuck : tall), 0)
      const squeeze = Math.min(1, height / total)
      const ink = wide.reduce((sum, w) => sum + width ** 2 / w, 0) * squeeze ** 2
      if (ink > best.ink) best = { ink, stacked, sizes: wide.map((w) => (width / w) * squeeze) }
    }
    title.style.fontSize = ''
    groups.forEach((group, i) => { group.dataset.stacked = String(best.stacked[i]) })
    this.shown(best.stacked).forEach((line, i) => { line.style.fontSize = `${best.sizes[i]}px` })
    const floor = base.offsetTop
    this.root.style.setProperty('--floor', `${floor}px`)
    habit.style.fontSize = '50px'
    habit.style.fontSize = `${Math.min((apps.offsetWidth / habit.offsetWidth) * 50, floor * (best.stacked[0] ? 0.8 : 0.5))}px`

    const w = each.offsetWidth, h = each.offsetHeight
    // Torn down the stem of the "a", where there is most to tear.
    const stem = document.createRange()
    stem.setStart(whole.firstChild!, 1)
    stem.setEnd(whole.firstChild!, 2)
    this.box = { w, h, cut: stem.getBoundingClientRect().right - each.getBoundingClientRect().left - parseFloat(getComputedStyle(each).fontSize) * 0.075 }
    const cut: number[][] = [], rim: number[][][] = [[], []]
    for (let y = -h * 0.2, i = 0; y <= h * 1.25; y += 5, i++) {
      const x = this.box.cut + Math.sin(y / h * 5 + 0.6) * w * 0.022 + (noise(i) - 0.5) * 7 + (noise(Math.floor(i / 3) + 40) - 0.5) * 9
      cut.push([x, y])
      rim[0].push([x + 3 + noise(i + 80) * 7, y])
      rim[1].push([x - 3 - noise(i + 120) * 7, y])
    }
    const shape = (edge: number[][], left: boolean) => `polygon(${[[left ? -w : 2 * w, -h * 0.2], ...edge, [left ? -w : 2 * w, h * 1.25]].map(([x, y]) => `${x.toFixed(1)}px ${y.toFixed(1)}px`).join(',')})`
    halves[0].style.clipPath = shape(rim[0], true)
    halves[1].style.clipPath = shape(rim[1], false)
    halves[2].style.clipPath = shape(cut, true)
    halves[3].style.clipPath = shape(cut, false)
    const stage = this.root.getBoundingClientRect()
    this.seam = each.getBoundingClientRect().left - stage.left + this.box.cut
    this.scene?.resize()
    this.paint()
  }

  private shown(stacked: boolean[]) {
    const { groups, lines } = this.el
    return stacked.flatMap((two, i) => (two ? lines.slice(i * 2, i * 2 + 2) : [groups[i]]))
  }

  private wake() {
    if (this.frame) return
    this.then = 0
    this.frame = requestAnimationFrame(this.tick)
  }

  private readonly tick = (now: number) => {
    this.frame = 0
    const dt = this.then ? Math.min((now - this.then) / 1000, 0.04) : 1 / 60
    this.then = now
    this.clock += dt
    if (!this.touched) this.greet(dt)
    const { hold } = this
    if (hold?.word === 'apps') this.press.goal = 1
    let moving = !this.touched || !!hold
    for (const s of [this.press, this.habit, this.roll, this.rip, this.apart, ...this.hop]) moving = (this.calm ? (s.jump(s.goal), false) : s.step(dt)) || moving
    // Pressed all the way: the noise is over, and what stands up in its place is a habit.
    if (this.press.x > 0.96 && this.press.goal === 1 && !this.done.apps) this.finish('apps')
    if (this.done.job && this.solved < 1) { this.solved = Math.min(1, this.solved + dt * 2.6); moving = true }
    this.buzz = Math.max(0, this.buzz - dt)
    if (this.buzz) moving = true
    this.paint()
    if (moving) this.frame = requestAnimationFrame(this.tick)
  }

  /** Untouched, the words take turns showing where they give, and which app they belong to. */
  private greet(dt: number) {
    const before = this.greeting
    this.greeting += dt
    const at = (t: number) => before < t && this.greeting >= t
    if (at(0)) { this.buzz = 0.75; this.tell('apps', false, true) }
    if (at(1.5)) { this.roll.goal = -0.42; this.tell('job', false, true) }
    if (at(1.85)) this.roll.goal = 0
    if (at(3)) { this.rip.goal = 0.42; this.tell('each', false, true) }
    if (at(3.45)) this.rip.goal = 0
    if (at(4.4)) this.tell(null, false, true)
    if (this.greeting > 7) this.greeting = -0.01
  }

  private finish(word: Word) {
    this.done[word] = true
    navigator.vibrate?.(word === 'each' ? 22 : 12)
    if (word === 'apps') { this.habit.goal = 1; this.press.goal = 1 }
    if (word === 'job') { this.roll.goal = Math.round(this.roll.x / 4) * 4; this.hop.forEach((h, i) => setTimeout(() => { h.v = this.calm ? 0 : -5.5; this.wake() }, i * 90)) }
    if (word === 'each') { this.rip.goal = 1; this.apart.goal = 1; this.apart.v = this.calm ? 0 : 5 }
    this.tell(word, true, false)
    this.wake()
  }

  private mend(word: Word) {
    this.done[word] = false
    if (word === 'apps') { this.press.goal = 0; this.habit.goal = 0; if (!this.calm) this.buzz = 0.5 }
    if (word === 'job') { this.solved = 0; this.roll.goal = Math.round(this.roll.x / 4) * 4 }
    if (word === 'each') { this.apart.goal = 0; this.rip.goal = 0 }
  }

  /** One word is out at a time, so the statement stays a statement. */
  private take(word: Word) {
    this.touched = true
    for (const other of words) if (other !== word) this.mend(other)
    this.active = word
    this.tell(word, this.done[word], false)
    this.wake()
  }

  /** A tap on a word or on its app's name: the whole job, or back again. */
  toggle(word: Word) {
    const was = this.done[word]
    this.take(word)
    if (was) { this.mend(word); this.active = null; this.tell(null, false, false) }
    else if (word === 'apps') this.press.goal = 1
    else if (word === 'each') this.finish('each')
    else this.run()
  }

  /** The drum looks through its words and stops on the right one. */
  private run() {
    const from = Math.round(this.roll.x)
    const left = (((from % 4) + 4) % 4) || 4
    if (this.calm) { this.roll.goal = from - left; this.finish('job'); return }
    for (let i = 1; i <= left; i++) setTimeout(() => {
      if (this.active !== 'job' || this.hold) return
      this.roll.goal = from - i
      if (i === left) setTimeout(() => this.active === 'job' && !this.hold && this.finish('job'), 220)
      this.wake()
    }, i * 380 - 300)
  }

  step(word: Word, way: number) {
    this.take(word)
    if (word !== 'job') return this.toggle(word)
    this.done.job = false; this.solved = 0
    this.land(Math.round(this.roll.goal) + way)
  }

  private land(stop: number) {
    this.roll.goal = stop
    if (((stop % 4) + 4) % 4 === 0) this.finish('job')
    this.wake()
  }

  down(word: Word, x: number, y: number) {
    const was = this.done[word]
    this.take(word)
    const box = this.el.each.getBoundingClientRect()
    this.hold = { word, x, y, was, far: 0, side: x < box.left + this.box.cut ? -1 : 1, from: word === 'job' ? this.roll.x : this.rip.x, last: x, speed: 0, at: performance.now() }
    if (word === 'job') { this.done.job = false; this.solved = 0 }
  }

  move(x: number, y: number) {
    const { hold } = this
    if (!hold) return
    hold.far = Math.max(hold.far, Math.hypot(x - hold.x, y - hold.y))
    if (hold.far < 5) return
    if (hold.word === 'job') {
      const now = performance.now()
      hold.speed = hold.speed * 0.6 + ((x - hold.last) / Math.max(now - hold.at, 4)) * 0.4
      hold.last = x; hold.at = now
      this.roll.goal = hold.from + (x - hold.x) / (this.el.cell.offsetWidth * 0.9)
    }
    if (hold.word === 'each') {
      const pull = hold.from + ((x - hold.x) * hold.side) / (this.box.w * 0.2)
      this.rip.goal = clamp(pull)
      if (pull >= 1 && !this.done.each) this.finish('each')
      else if (pull < 0.75 && this.done.each) { this.done.each = false; this.apart.goal = 0; this.tell('each', false, false) }
    }
    this.wake()
  }

  up(cancelled = false) {
    const { hold } = this
    this.hold = null
    if (!hold) return
    const { word } = hold
    // The thumb was only scrolling past: nothing happened.
    if (cancelled) {
      this.active = null
      this.mend(word)
      this.tell(null, false, false)
    } else if (word === 'apps') {
      if (hold.was) { this.mend('apps'); this.tell(null, false, false) }
    } else if (hold.far < 5) {
      if (hold.was) { this.mend(word); this.tell(null, false, false) }
      else if (word === 'job') this.run()
      else this.finish('each')
    } else if (word === 'job') this.land(Math.round(this.roll.goal + hold.speed * 0.5))
    else if (!this.done.each) this.rip.goal = 0
    this.wake()
  }

  private paint() {
    const { letters, habit, known, cell, stops, halves, sums } = this.el
    const { clock, box } = this
    const p = this.press.x
    const pressing = this.press.goal === 1 && !this.done.apps
    const loud = this.calm ? 0 : pressing ? 1.6 : Math.min(1, this.buzz * 4)
    letters.forEach((letter, i) => {
      const shake = loud * Math.sin(clock * (71 + i * 9) + i * 2)
      letter.style.transform = `translate(${(shake * 2.2).toFixed(2)}px, ${(loud * Math.sin(clock * (83 + i * 7) + i) * 2.6 * (1 - p)).toFixed(2)}px) rotate(${(shake * 2.4 * (1 - p)).toFixed(2)}deg) scale(${(1 + p * 0.05).toFixed(3)}, ${Math.max(0.07, 1 - p * 0.93).toFixed(3)})`
    })
    habit.style.transform = `scale(${(0.9 + this.habit.x * 0.1).toFixed(3)}, ${Math.max(0, this.habit.x).toFixed(3)})`

    const live = this.done.job || (this.active === 'job' && (this.hold?.word === 'job' || Math.abs(this.roll.x - Math.round(this.roll.x / 4) * 4) > 0.02))
    cell.dataset.live = String(live)
    cell.dataset.right = String(this.done.job)
    known.forEach((letter, i) => { letter.dataset.live = String(live); letter.style.transform = `translateY(${(this.hop[i].x * 40).toFixed(1)}px)` })
    cell.style.transform = `translateY(${(this.hop[2].x * 40).toFixed(1)}px)`
    stops.forEach((stop, i) => {
      let d = (((this.roll.x - i) % 4) + 4) % 4
      if (d > 2) d -= 4
      const a = clamp(d, -1.05, 1.05) * 1.4
      stop.style.transform = `translateX(${(Math.sin(a) * 74).toFixed(2)}%) scaleX(${Math.max(0, Math.cos(a)).toFixed(3)})`
      stop.style.opacity = Math.abs(d) > 1.05 ? '0' : '1'
    })

    const r = clamp(this.rip.x, 0, 1.1), a = this.apart.x
    const tip = 0.1 + r * 0.95
    const open = r * 0.065 * box.w
    const angle = Math.min(0.12, Math.atan2(open, tip * box.h)) * (1 - clamp(a))
    halves.forEach((half, i) => {
      const s = i % 2 ? 1 : -1
      const outer = i % 2 ? box.w : 0
      if (i < 2) half.style.opacity = r > 0.04 ? '1' : '0'
      half.style.transform = `translate(${outer}px, ${box.h * 0.8}px) rotate(${(s * a * 2.6).toFixed(3)}deg) scale(${(1 - a * 0.09).toFixed(4)}) translate(${-outer}px, ${-box.h * 0.8}px) translate(${box.cut}px, ${tip * box.h}px) rotate(${(s * angle).toFixed(4)}rad) translate(${-box.cut}px, ${-tip * box.h}px)`
    })
    sums.forEach((sum) => { sum.style.opacity = clamp(a * 2 - 0.8).toFixed(3); sum.style.transform = `translateY(${((1 - a) * 14).toFixed(1)}px)` })
  }

  dispose() {
    cancelAnimationFrame(this.frame)
    this.off.forEach((f) => f())
    this.scene?.dispose()
  }
}
