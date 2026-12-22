import type { Act, Scene } from '../../stage/Scene'
import { deal, rivals, score, type Mark, type Rival, type Round } from './rules'
import { Slabs, type Size, type Slab } from './Slabs'

export type Phase = 'ready' | 'race' | 'won' | 'lost'

export interface Report {
  phase: Phase
  word: string
  gap: number
  loose: { letter: string; mark: Mark; placed: boolean }[]
  rival: string
  next: string
  /** Seconds the rival still needed when you were done. */
  lead: number
  said: string
  calm: boolean
  /** The finished picture before anyone has raced. */
  untouched: boolean
}

export interface Spot { x: number; y: number; w: number; h: number }
export interface Tag { x: number; y: number; angle: number }

export interface Hooks {
  changed(report: Report): void
  laid(spots: Spot[], middle: { top: number; bottom: number; edge: number }): void
  moved(you: Tag, rival: Tag): void
  /** Something heavy landed: 0 light, 1 the word is won, 2 the word is knocked over. */
  hit(force: 0 | 1 | 2): void
}

type Block = Slab & {
  home: { x: number; y: number }
  mode: 'stand' | 'lie' | 'held' | 'move' | 'fall' | 'slide'
  fall: number
  drop: number
  sway: number
  still: number
}

const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v))
const ease = (k: number) => k * k * (3 - 2 * k)
const laid = 1.42

export class Race implements Act {
  private readonly slabs: Slabs
  private width = 1
  private height = 1
  private size: Size = { w: 60, h: 200, d: 34 }
  private wide = 20
  private long = 1
  private wordFloor = 0
  private trayFloor = 0
  private row: Block[] = []
  private loose: (Block & { mark: Mark; placed: boolean })[] = []
  private passing: Block[] = []
  private jobs: { at: number; run: () => void }[] = []
  private moves = new Set<(dt: number) => boolean>()
  private clock = 0
  private round: Round = deal(rivals[0])
  private level = 0
  private rival: Rival = rivals[0]
  private phase: Phase = 'ready'
  private busy = false
  private queued: number | null = null
  private pace = 0
  private run = 0
  private surge = 0
  private you = 0
  private youGoal = 0
  private invaded = 0
  private lead = 0
  private lap = 0
  private gapShown = 0
  private said = ''
  private hand: { i: number; x: number; y: number } | null = null
  private tags = { you: 40, rival: 40 }
  calm = false

  constructor(private readonly scene: Scene, private readonly hooks: Hooks) {
    this.slabs = new Slabs(scene)
  }

  recolor() {
    this.slabs.recolor()
  }

  /* ---------- where things are ---------- */

  resize(width: number, height: number, ratio: number) {
    const fresh = this.width === 1
    this.width = width
    this.height = height
    this.wide = width > 700 ? 28 : 20
    this.measure(ratio)
    if (fresh) this.open(this.round, true)
    else this.settle()
  }

  private ratio = 2

  private measure(ratio = this.ratio) {
    this.ratio = ratio
    const { width, height, wide } = this
    const count = this.round.word.length
    const top = wide + 4
    const foot = 84
    const tall = Math.min(height * 0.4, 400)
    const inner = width - 2 * (top + 8)
    const h0 = Math.min((inner - (count - 1) * 4) / count, tall / 1.6)
    const h = Math.min(h0 * 4, tall)
    this.size = { w: h0, h, d: Math.min(h0 * 0.62, 70) }
    this.wordFloor = top + 26 + tall
    this.trayFloor = height - foot - 14
    this.slabs.eye = { x: width / 2, y: top, depth: Math.max(760, height * 1.15) }
    this.slabs.shape(this.size, ratio)
    this.long = 2 * (height - this.bend - this.inset) + (width - 2 * (this.inset + this.bend)) + Math.PI * this.bend
    this.slabs.track((s) => this.along(s), this.long, wide)
    this.slabs.slot(this.wordX(this.round.gap), this.wordFloor)
    this.hooks.laid(
      this.round.loose.map((_, i) => ({ x: this.trayX(i), y: this.trayFloor, w: this.size.w + 12, h: 120 })),
      { top: this.wordFloor, bottom: this.trayFloor, edge: top + 8 },
    )
  }

  private get inset() { return this.wide / 2 + 4 }
  private get bend() { return this.wide * 1.7 }

  /** The track runs up the left edge, over the top and down the right edge. */
  private along(s: number): Tag {
    const { width, height, inset, bend } = this
    const side = height - bend - inset
    const top = width - 2 * (inset + bend)
    const curve = (Math.PI / 2) * bend
    if (s < side) return { x: inset, y: height - s, angle: -Math.PI / 2 }
    s -= side
    if (s < curve) { const a = s / bend; return { x: inset + bend * (1 - Math.cos(a)), y: inset + bend * (1 - Math.sin(a)), angle: a - Math.PI / 2 } }
    s -= curve
    if (s < top) return { x: inset + bend + s, y: inset, angle: 0 }
    s -= top
    if (s < curve) { const a = s / bend; return { x: width - inset - bend * (1 - Math.sin(a)), y: inset + bend * (1 - Math.cos(a)), angle: a } }
    s -= curve
    return { x: width - inset, y: inset + bend + s, angle: Math.PI / 2 }
  }

  private wordX(i: number, count = this.round.word.length) {
    return this.width / 2 + (i - (count - 1) / 2) * (this.size.w + 4)
  }

  private trayX(i: number) {
    const count = this.round.loose.length
    const step = Math.min(this.size.w * 1.5, (this.width - 2 * (this.wide + 12) - this.size.w * 0.9) / (count - 1))
    return this.width / 2 + (i - (count - 1) / 2) * Math.max(step, this.size.w + 6)
  }

  private block(letter: string, x: number, y: number, lying: boolean): Block {
    return { letter, x, y, z: -this.size.d / 2, floor: y, back: lying ? laid : 0, turn: 0, tilt: 0, sides: ['open', 'open'], home: { x, y }, mode: lying ? 'lie' : 'stand', fall: 0, drop: 0, sway: 0, still: 0 }
  }

  /** After a turn of the phone everything stands where it belongs. */
  private settle() {
    this.row.forEach((b, n) => { const i = this.places[n]; b.home = { x: this.wordX(i), y: this.wordFloor }; Object.assign(b, { x: b.home.x, y: b.home.y, floor: b.home.y }) })
    this.loose.forEach((b, i) => {
      b.home = { x: this.trayX(i), y: this.trayFloor }
      if (b.placed) Object.assign(b, { x: this.wordX(this.round.gap), y: this.wordFloor, floor: this.wordFloor })
      else Object.assign(b, { x: b.home.x, y: b.home.y, floor: b.home.y })
    })
    this.passing = []
  }

  private get places() {
    return [...this.round.word].map((_, i) => i).filter((i) => i !== this.round.gap)
  }

  /* ---------- the race ---------- */

  private open(round: Round, first = false) {
    const far = this.width * 1.15
    this.passing = [...this.row, ...this.loose].map((b) => ({ ...b, mode: 'slide' as const }))
    const gone = this.passing
    if (gone.length) this.glide(0.36, (k) => gone.forEach((b) => { b.x = b.home.x - far * k * k; b.tilt = -0.16 * k }), () => { this.passing = [] })
    this.round = round
    this.measure()
    this.phase = 'ready'
    this.busy = false
    this.queued = null
    this.hand = null
    this.run = this.surge = this.pace = this.lap = 0
    this.said = ''
    const n = round.word.length
    this.you = first ? this.share(n) : 0
    this.youGoal = this.share(n)
    this.row = this.places.map((i) => this.block(round.word[i], this.wordX(i), this.wordFloor, false))
    this.loose = round.loose.map((letter, i) => ({ ...this.block(letter, this.trayX(i), this.trayFloor, true), mark: 'open' as Mark, placed: false }))
    if (this.calm) {
      this.phase = first ? 'won' : 'race'
      if (first) this.finished()
      this.tell()
      return
    }
    this.tell()
    // The next word comes in like a train and leans as it brakes.
    this.row.forEach((b, i) => {
      b.x = b.home.x + far
      this.wait((first ? 0.1 : 0.2) + i * 0.045, () => this.glide(0.5, (k) => {
        const e = 1 - (1 - k) ** 3
        b.x = b.home.x + far * (1 - e)
        b.tilt = -0.2 * (1 - k) + Math.sin(Math.max(0, k - 0.6) * 12) * 0.05 * (1 - k)
      }, () => { b.x = b.home.x; b.tilt = 0 }))
    })
    this.loose.forEach((b, i) => {
      b.x = b.home.x + far
      this.wait((first ? 0.35 : 0.4) + i * 0.05, () => this.glide(0.42, (k) => { b.x = b.home.x + far * (1 - k) ** 3 }))
    })
    this.wait(first ? 1.1 : 0.95, () => {
      this.phase = 'race'
      this.tell()
      const next = this.queued
      this.queued = null
      if (next !== null) this.place(next)
    })
  }

  /** Where the act ends, for visitors who asked for no motion: the word complete, the race won. */
  private finished() {
    const b = this.loose.find((one) => one.letter === this.round.word[this.round.gap])!
    Object.assign(b, { placed: true, mode: 'stand', x: this.wordX(this.round.gap), y: this.wordFloor, floor: this.wordFloor, back: 0, mark: 'correct' })
    for (const one of [...this.row, b]) one.sides[0] = 'correct'
    this.loose = [b]
    this.you = this.youGoal = this.lap = 1
    this.untouched = true
  }

  private untouched = false

  /** The game's own sum: four fifths of the way for letters you know, a tenth for letters you typed. */
  private share(count: number) {
    return ((count - 1) / count) * 0.9
  }

  /** One more go: the same rival after a loss, the next one after a win. */
  again() {
    if (this.phase !== 'won' && this.phase !== 'lost') return
    if (this.phase === 'won' && !this.untouched) this.level = Math.min(rivals.length - 1, this.level + 1)
    this.untouched = false
    this.jobs = []
    this.moves.clear()
    this.rival = rivals[this.level]
    this.open(deal(this.rival, this.round))
    this.scene.wake()
  }

  private tell() {
    const after = this.phase === 'won' && !this.untouched ? rivals[Math.min(rivals.length - 1, this.level + 1)] : this.rival
    this.hooks.changed({
      phase: this.phase, word: this.round.word, gap: this.round.gap, rival: this.rival.name, next: after.name, lead: this.lead, said: this.said, calm: this.calm, untouched: this.untouched,
      loose: this.loose.map(({ letter, mark, placed }) => ({ letter, mark, placed })),
    })
  }

  private wait(seconds: number, run: () => void) {
    this.jobs.push({ at: this.clock + seconds, run })
    this.scene.wake()
  }

  private glide(seconds: number, move: (k: number) => void, then?: () => void) {
    let k = 0
    this.moves.add((dt) => {
      k = Math.min(1, k + dt / seconds)
      move(k)
      if (k < 1) return true
      then?.()
      return false
    })
    this.scene.wake()
  }

  /* ---------- the thumb ---------- */

  get playing() { return this.phase === 'race' }

  find(letter: string) {
    return this.loose.findIndex((b) => b.letter === letter && b.mark === 'open' && !b.placed)
  }

  take(i: number) {
    const b = this.loose[i]
    if (!b || !this.playing || b.placed || b.mark !== 'open' || b.mode === 'move') return false
    this.hand = { i, x: b.x, y: b.y - 40 }
    b.mode = 'held'
    this.scene.wake()
    return true
  }

  /** Where the thumb is, on the stage. */
  carry(x: number, y: number) {
    if (this.hand) Object.assign(this.hand, { x, y })
    this.scene.wake()
  }

  /** `up`: the thumb left upward or stood high enough. Anything else lays the block back. */
  drop(up: boolean) {
    if (!this.hand) return
    const { i } = this.hand
    this.hand = null
    const b = this.loose[i]
    if (up) this.place(i)
    else this.fly(b, b.home.x, b.home.y, laid, 0.24, 0, () => { b.mode = 'lie' })
  }

  place(i: number) {
    const b = this.loose[i]
    if (!b || b.placed || b.mark !== 'open') return
    if (this.phase === 'ready') this.queued = i
    if (!this.playing) return
    if (this.busy) {
      this.queued = i
      if (b.mode === 'held') this.fly(b, b.home.x, b.home.y, laid, 0.2, 0, () => { b.mode = 'lie' })
      return
    }
    this.busy = true
    b.placed = true
    this.tell()
    const distance = Math.hypot(b.x - this.wordX(this.round.gap), b.y - this.wordFloor)
    this.fly(b, this.wordX(this.round.gap), this.wordFloor, 0, clamp(distance / 1100, 0.15, 0.3), this.size.h * 0.16, () => {
      b.mode = 'stand'
      this.hooks.hit(0)
      for (const other of this.row) other.drop = -210 * Math.exp(-Math.abs(other.x - b.x) / (this.size.w * 1.8))
      this.answer(b)
    })
  }

  private fly(b: Block, x: number, y: number, back: number, seconds: number, arc: number, then: () => void) {
    const from = { ...b }
    b.mode = 'move'
    this.glide(seconds, (k) => {
      const e = ease(k)
      b.x = from.x + (x - from.x) * e
      b.y = from.y + (y - from.y) * (arc ? k : e) - Math.sin(k * Math.PI) * arc
      b.floor = from.floor + (y - from.floor) * e
      b.back = from.back + (back - from.back) * e
      b.tilt = from.tilt * (1 - k)
      b.z = from.z + (-this.size.d / 2 - from.z) * k * k
      if (k === 1) b.y = y
    }, then)
  }

  /** The blocks turn over from left to right and say what the letter was worth. */
  private answer(b: Slab & { mark: Mark; placed: boolean } & Block) {
    if (!this.playing) return
    const { word, gap } = this.round
    const guess = [...word].map((letter, i) => (i === gap ? b.letter : letter)).join('')
    const marks = score(guess, word)
    const right = marks.every((mark) => mark === 'correct')
    const all = [...word].map((_, i) => (i === gap ? b : this.row[this.places.indexOf(i)]))
    const step = 0.085
    all.forEach((slab, i) => this.wait(0.05 + i * step, () => {
      const from = slab.turn
      const shown = Math.round(from / Math.PI) % 2
      slab.sides[1 - shown] = marks[i]
      this.glide(0.34, (k) => {
        const over = 1 + 2.2 * (k - 1) ** 3 + 1.2 * (k - 1) ** 2
        slab.turn = from + Math.PI * over
      }, () => { slab.turn = from + Math.PI })
    }))
    this.wait(0.05 + (all.length - 1) * step + 0.24, () => {
      b.mark = marks[gap]
      if (right) this.win(all)
      else this.wrong(b)
    })
  }

  private wrong(b: Block & { placed: boolean }) {
    this.said = `${b.letter} is not it. ${this.rival.name} gains.`
    this.surge += 0.13
    this.wait(0.16, () => {
      b.placed = false
      this.fly(b, b.home.x, b.home.y, laid, 0.32, this.size.h * 0.2, () => { b.mode = 'lie' })
      this.busy = false
      this.tell()
      const next = this.queued
      this.queued = null
      if (next !== null) this.wait(0.12, () => this.place(next))
    })
  }

  private win(all: Block[]) {
    this.lead = (1 - this.run) * this.rival.seconds
    this.phase = 'won'
    this.youGoal = 1
    this.said = ''
    this.wait(0.3, () => this.hooks.hit(1))
    all.forEach((b, i) => this.wait(0.12 + i * 0.05, () => { b.drop = -430 }))
    this.clear()
    this.wait(0.45, () => this.tell())
  }

  private lose() {
    this.phase = 'lost'
    this.hand = null
    this.jobs = []
    this.busy = false
    this.hooks.hit(2)
    // The rival comes home on the right, so the word goes over from the right.
    const all = [...this.row, ...this.loose.filter((b) => b.placed)].sort((a, b) => b.x - a.x)
    all.forEach((b, i) => this.wait(i * 0.075, () => { b.mode = 'fall'; b.fall = 2.6; b.drop = -60 }))
    this.clear()
    this.wait(0.75, () => this.tell())
  }

  /** The letters left over slide out of the way of the words to come. */
  private clear() {
    this.loose.filter((b) => !b.placed).forEach((b, i) => this.wait(0.1 + i * 0.04, () => {
      const from = b.x
      b.mode = 'slide'
      this.glide(0.4, (k) => { b.x = from + this.width * 1.2 * k * k }, () => { this.loose = this.loose.filter((one) => one !== b) })
    }))
  }

  /* ---------- every frame ---------- */

  private runner(progress: number, tag: number) {
    return tag + 4 + progress * (this.long - tag - 4)
  }

  labels(you: number, rival: number) {
    this.tags = { you: you + this.wide * 0.9, rival: rival + this.wide * 0.9 }
    this.scene.wake()
  }

  field() {
    // Your colour holds the page until the rival's lead eats into it.
    return { parted: 1, seam: this.width * (1.5 - this.invaded * 2) }
  }

  step(dt: number, _time: number) {
    if (!this.calm) return this.advance(dt)
    // Without motion every change is simply done; the rival only moves when a letter was wrong.
    for (let i = 0; i < 240 && this.advance(1 / 60); i++);
    return false
  }

  private advance(dt: number) {
    this.clock += dt
    const due = this.jobs.filter((job) => job.at <= this.clock)
    if (due.length) {
      this.jobs = this.jobs.filter((job) => job.at > this.clock)
      for (const job of due) job.run()
    }
    for (const move of [...this.moves]) if (!move(dt) ) this.moves.delete(move)

    let moving = this.jobs.length > 0 || this.moves.size > 0
    if (this.phase === 'race') {
      // While the blocks turn, time holds its breath; a wrong letter gives it back with interest.
      const goal = this.calm ? 0 : this.busy ? 0.25 : 1
      this.pace += (goal - this.pace) * Math.min(1, dt * 9)
      const jump = Math.min(this.surge, dt * (this.calm ? 9 : 0.42))
      this.surge -= jump
      this.run += (dt / this.rival.seconds) * this.pace + jump * (this.calm ? 2.6 : 1)
      if (this.run >= 1) { this.run = 1; this.lose() }
      moving = moving || !this.calm || this.surge > 0
    } else if (this.phase === 'won') {
      this.pace *= Math.exp(-dt * 2.5)
      this.run = Math.min(0.97, this.run + (dt / this.rival.seconds) * this.pace)
    }
    const youStep = this.phase === 'won' ? Math.min(this.youGoal - this.you, dt * 1.5) : (this.youGoal - this.you) * Math.min(1, dt * 6)
    this.you += youStep
    const goal = this.phase === 'won' ? -0.2 : this.phase === 'lost' ? 1.4 : ease(clamp(this.run)) * 0.72
    const change = (goal - this.invaded) * Math.min(1, dt * (this.phase === 'race' ? 3 : 4))
    this.invaded += change
    moving = moving || Math.abs(change) > 0.0006 || Math.abs(youStep) > 0.0006

    if (this.phase === 'won') { this.lap = Math.min(1, this.lap + dt * 1.6); moving = moving || this.lap < 1 }
    const free = (this.playing || this.phase === 'ready') && !this.loose.some((b) => b.placed) ? 1 : 0
    this.gapShown += (free - this.gapShown) * Math.min(1, dt * 10)

    for (const b of [...this.row, ...this.loose]) moving = this.weigh(b, dt) || moving
    this.hooks.moved(this.tag(this.you, this.tags.you), this.tag(this.shown, this.tags.rival))
    return moving
  }

  /** The rival runs in five pulls, one for every letter it gets. */
  private get shown() {
    return clamp(this.run + 0.026 * Math.sin(2 * Math.PI * 5 * this.run))
  }

  private tag(progress: number, tag: number): Tag {
    return this.along(this.runner(progress, tag) - tag / 2)
  }

  private weigh(b: Block, dt: number) {
    if (b.mode === 'held' && this.hand) {
      const near = Math.min(1, dt * 34)
      const x = this.hand.x
      const y = this.hand.y - 24
      const before = b.x
      b.x += (x - b.x) * near
      b.y += (y - b.y) * near
      // In the hand it is nearer to you than the word, so it passes in front.
      b.z += (this.size.d * 0.9 - b.z) * Math.min(1, dt * 16)
      b.back += (0.04 - b.back) * Math.min(1, dt * 16)
      b.floor += (Math.min(this.trayFloor, Math.max(this.wordFloor, b.y)) - b.floor) * near
      // The top lags behind the hand and swings through when it stops.
      const speed = (b.x - before) / Math.max(dt, 0.001)
      b.sway += ((clamp(-speed * 0.00055, -0.42, 0.42) - b.tilt) * 190 - b.sway * 15) * dt
      b.tilt += b.sway * dt
      return true
    }
    if (b.mode === 'fall') {
      b.fall += Math.sin(Math.max(b.back, 0.12)) * 34 * dt
      b.back += b.fall * dt
      if (b.back > Math.PI / 2) { b.back = Math.PI / 2; b.fall *= -0.26; if (Math.abs(b.fall) < 0.5) b.fall = 0 }
      if (b.fall === 0) b.mode = 'slide'
    }
    if (b.mode === 'stand' || b.mode === 'fall') {
      if (b.drop || b.y < b.home.y) {
        b.drop += 2600 * dt
        b.y += b.drop * dt
        const ground = b.mode === 'stand' ? this.wordFloor : b.home.y
        if (b.y >= ground) { b.y = ground; b.drop = b.drop > 160 ? -b.drop * 0.28 : 0 }
        return true
      }
    }
    return b.mode === 'fall'
  }

  prepare() {}

  private get everything() {
    return [...this.passing, ...this.row, ...this.loose].filter((b) => b.x > -this.size.w * 3 && b.x < this.width + this.size.w * 3)
  }

  drawShadow() {
    this.slabs.shadows(this.everything, this.width, this.height)
  }

  draw() {
    const { you, rival } = this.tags
    this.slabs.draw(this.everything, { wide: this.wide, won: this.lap, tag: you, rivalTag: rival, you: this.runner(this.you, you), rival: this.runner(this.shown, rival) }, this.gapShown < 0.01 ? 0 : this.gapShown, this.width, this.height)
  }
}
