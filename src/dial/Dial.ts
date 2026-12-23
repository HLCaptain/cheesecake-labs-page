import { appIndex, apps } from '../apps/apps'
import type { Weeks } from '../apps/weeks'
import { fade } from '../motion/fade'
import { onReducedMotion, reducedMotion } from '../motion/reduced'
import { dropPaint, paintSoon, Spring } from '../motion/spring'
import { smooth, tintOf, toneAt } from '../palette'
import type { View } from '../site'
import { onTheme, theme } from '../theme'
import { choose, chosenStop } from './chosen'
import { stageElements, statementElements, type StageElements, type StatementElements } from './elements'
import { setGrain, slope, StageField, TopField } from './fields'
import { Hand } from './hand'
import { layOut, panelBeside, screenHeight, type Layout, type NameBox } from './layout'

const headerHeight = 56
const between = (x: number, low: number, high: number) => Math.min(Math.max(x, low), high)

/** Past either end the dial gives, less and less, up to 0.3 of a stop. `ungive` undoes it. */
const give = (x: number) => 0.3 * (1 - 1 / (x * 1.8 + 1))
const ungive = (x: number) => (1 / (1 - Math.min(x, 0.29) / 0.3) - 1) / 1.8

/** The browser's own bars. In a task of its own: read inside a frame, the colour would cost that frame a second pass of styles. */
const tintBrowser = () => setTimeout(() => {
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', getComputedStyle(document.body).backgroundColor)
})

/** The page's colours: an app's tint, or without one the studio's own (src/tokens.css). */
function tintPage(stop: number | null) {
  const { style } = document.documentElement
  for (const [name, value] of Object.entries(tintOf(stop ?? 0))) {
    if (stop === null) style.removeProperty(name)
    else style.setProperty(name, value)
  }
  tintBrowser()
}

/**
 * A landing without the statement and the ruler: a section in their place that draws itself from
 * the dial's position and lends the changes of page its parts (src/pages/jobs-top/).
 */
export interface StandIn {
  box: HTMLElement
  field: HTMLElement
  front: HTMLElement
  layOut(screen: number): void
  /** Returns the height its field's lights stand at. */
  draw(held: number): number
  parts(stop: number): Record<string, HTMLElement | null>
}
let standIn: StandIn | null = null
/** Set while its section is on the page; the dial meets it with the next `show`. */
export const standInWith = (top: StandIn | null) => {
  standIn = top
}

/**
 * The stage. `p` is the only state: 0 is the first app, `last` the final stop, anything between
 * is mid-turn. The hand, keys, buttons, links and springs only set p; `render` draws the field,
 * the names and the ruler from p alone, so every turn can be held, reversed or caught half-way.
 *
 * Between two neighbours there is one leaning front. Left of it is the app that leaves, right of
 * it the app that arrives, in the light and in the name alike.
 */
export class Dial {
  p = 0
  /** The stop the dial is on or heading to. */
  target = 0
  view: View
  layout!: Layout
  readonly el: StageElements
  readonly turn = new Spring(0, (x) => {
    this.p = x
    this.invalidate()
  })
  readonly dip = new Spring(1, (x) => {
    this.pressed = x
    this.invalidate()
  })
  inView = true

  private readonly weeks: Weeks
  private readonly field: StageField
  private statement: StatementElements | null = null
  private topField: TopField | null = null
  private topInView = true
  private topObserver: IntersectionObserver | null = null
  private pressed = 1
  private drawn = { p: NaN, pressed: NaN, colour: NaN, week: -1, line: -1 }
  private current = -1
  private fresh = true // the next frame shows its end state at once
  private slid = 0 // how far the ruler has scrolled
  private bandShift = 0
  private barOnField = true
  private clock = { now: 0, stage: 0, topNow: 0, top: 0 }
  private driftTimer = 0
  private awakeAt = performance.now()
  private onArrival: (() => void) | null = null
  private fading: Animation | null = null
  private readonly bar = document.querySelector<HTMLElement>('.bar')!
  private readonly edge = document.querySelector<HTMLElement>('.edge')!
  private readonly leaving: (() => void)[] = []
  private readonly hand: Hand

  constructor(stage: HTMLElement, weeks: Weeks, view: View) {
    this.weeks = weeks
    this.view = view
    this.el = stageElements(stage)
    delete stage.dataset.waiting
    this.field = new StageField(this.el.canvas)
    this.hand = new Hand(this)
    this.place(chosenStop())
    this.listen()
    setGrain(theme())
    this.show(view)
  }

  get landing() {
    return this.view.stage === 'landing'
  }
  /** The final stop in this view: only the landing has the week in development. */
  get last() {
    return this.landing && !standIn ? apps.length : apps.length - 1
  }

  /** What stands at the head of the page. */
  get head() {
    return standIn ?? { box: this.el.stage, field: this.el.field, front: this.el.front }
  }

  // ---- Views

  /** Shows a view's head at once. `keep` leaves the dial where it is, to turn from there. */
  show(view: View, keep = false) {
    this.view = view
    this.onArrival = null
    this.fading?.cancel()
    if (view.stage === 'app' && !keep) this.place(appIndex(view.app))
    if (standIn && this.target > this.last) this.place(this.last)
    this.meetStatement()
    this.fresh = true
    this.relayout()
    if (view.stage === 'landing' || view.stage === 'app') tintPage(this.current)
    else {
      this.freeBar()
      tintPage(view.stage === 'none' ? appIndex(view.app) : null)
    }
    this.scrolled()
    this.drift()
  }

  private meetStatement() {
    const statement = statementElements()
    if (statement?.top === this.statement?.top) return
    this.topObserver?.disconnect()
    this.statement = statement
    this.topField = statement && new TopField(statement.canvas)
    if (!statement) return
    this.topObserver = new IntersectionObserver((entries) => {
      this.topInView = entries.at(-1)!.intersectionRatio > 0
      if (this.topInView) paintSoon(this.renderTop)
      this.drift()
    }, { threshold: [0, 0.01] })
    this.topObserver.observe(statement.field)
    statement.canvas.addEventListener('contextrestored', this.invalidate)
  }

  relayout = () => {
    const { el, view } = this
    if (view.stage === 'none') return
    if (view.stage === 'band') {
      const head = document.querySelector('.phd')
      const height = head ? Math.round(head.getBoundingClientRect().bottom + scrollY + 120) : 420
      el.stage.style.setProperty('--phh', `${height}px`)
      const width = el.stage.clientWidth
      this.layout = { ...this.layout, width, height }
      this.field.size(width, height, height)
    } else if (standIn) {
      const { box } = standIn
      this.layout = { ...this.layout, width: box.clientWidth, height: box.offsetHeight, screen: screenHeight() }
      standIn.layOut(this.layout.screen)
      this.topField?.size(box.clientWidth, box.offsetHeight)
    } else {
      this.layout = layOut(el, this.statement, this.weeks)
      const { width, ruler } = this.layout
      this.slid = ruler.most
      if (this.statement) this.topField?.size(width, this.statement.top.offsetHeight)
      this.sizeField()
      this.settlePanel()
      this.hand.relayout()
    }
    this.drawn = { ...this.drawn, p: NaN, colour: NaN }
    this.fresh = true
    this.render(performance.now())
    this.renderTop(performance.now())
  }

  private sizeField() {
    const { width, height, screen } = this.layout
    this.field.size(width, height, Math.min(height, Math.max(screen, 600)))
  }

  /** Whatever an app shows on its field, in either of its places. */
  private get shown() {
    return [this.el.hanger, this.el.panel].find((place) => place.hasChildNodes())
  }

  /** On a wide app page the panel stands beside the name's line. It reaches past the field into the page, which keeps clear of it (--ov, --clear). */
  settlePanel() {
    if (this.view.stage !== 'app') return
    const { panel, hanger, front, hero, stack, stage } = this.el
    const { shown } = this
    const beside = !!shown && matchMedia(panelBeside).matches
    const top = Math.round(stack.getBoundingClientRect().bottom - front.getBoundingClientRect().top + 36)
    panel.style.top = beside && shown === panel ? `${top}px` : ''
    if (shown === hanger) this.hang(this.layout.names[appIndex(this.view.app)], beside)
    const bottom = !beside ? 0 : shown === panel ? top + panel.offsetHeight : hero.offsetTop + hanger.offsetTop + hanger.offsetHeight
    const { style } = document.documentElement
    style.setProperty('--ov', `${Math.max(0, Math.round(bottom - front.offsetHeight))}px`)
    style.setProperty('--clear', beside ? `${stage.clientWidth - (shown === panel ? panel : hanger).getBoundingClientRect().left}px` : '')
    if (stage.clientHeight === this.layout.height) return
    this.layout.height = stage.clientHeight
    this.sizeField()
    this.invalidate()
  }

  /** What hangs from the name ends under its last letter, clear of the words beside it, and knows how low that letter's tail reaches. */
  private hang({ right, size }: NameBox, beside: boolean) {
    const { hanger, hero } = this.el
    const { width, pad } = this.layout
    const least = beside ? hero.querySelector<HTMLElement>('.act')!.offsetWidth + 32 : 0
    const most = width - 2 * pad - hanger.offsetWidth
    hanger.style.marginLeft = `${Math.round(between(right - pad - 0.93 * hanger.offsetWidth, Math.min(least, most), most))}px`
    hanger.style.setProperty('--tail', `${Math.round(0.225 * size)}px`)
  }

  /** Changes what an app shows on its field; the words under the name glide to where that leaves them. */
  changePanel(change: () => void) {
    const words = Array.from(this.el.hero.querySelectorAll<HTMLElement>('.lines, .act'))
    const before = words.map(({ offsetLeft, offsetTop }) => [offsetLeft, offsetTop])
    change()
    this.fading?.cancel()
    this.settlePanel()
    const easing = getComputedStyle(document.documentElement).getPropertyValue('--spring')
    words.forEach((word, k) => {
      const [x, y] = [before[k][0] - word.offsetLeft, before[k][1] - word.offsetTop]
      if (x || y) word.animate({ transform: [`translate(${x}px, ${y}px)`, 'none'] }, { duration: 500, easing })
    })
  }

  // ---- Movement

  place(stop: number) {
    this.target = stop
    this.turn.set(stop)
    choose(stop)
  }

  /** A step by key, button or press. */
  go(stop: number) {
    const to = between(stop, 0, this.last)
    this.target = to
    if (!reducedMotion()) return this.turn.to(to, 380, 5e-4)
    const moved = Math.round(this.p) !== to
    this.turn.set(to)
    if (!moved) return
    fade(this.el.canvas, 0.4, 1)
    fade(this.el.dip, 0, 1)
  }
  step = (by: number) => this.go(this.target + by)

  get turning() {
    return this.turn.v !== 0
  }

  /** Turns to an app's page from another's; `arrived` runs when its name has taken over. */
  turnTo(stop: number, arrived?: () => void) {
    this.onArrival = arrived ?? null
    this.target = stop
    this.fading?.cancel()
    // Gone by the time the page changes.
    if (stop !== this.current) this.fading = this.el.hanger.animate({ opacity: [1, 0] }, { duration: 100, fill: 'forwards' })
    this.turn.to(stop, 380, 5e-4)
  }

  /** A released hand or wheel: on to the nearest stop, or to `stop`. */
  settle(stop = Math.round(this.p)) {
    this.target = between(stop, 0, this.last)
    this.turn.to(this.target, 700, 5e-4)
  }

  /** Where a hand that asks for `x` finds the dial, and back. */
  rubber = (x: number) => (x < 0 ? -give(-x) : x > this.last ? this.last + give(x - this.last) : x)
  unrubber = (x: number) => (x < 0 ? -ungive(-x) : x > this.last ? this.last + ungive(x - this.last) : x)

  /** A stop's place on the ruler in px, and back. */
  toRuler = (at: number) => {
    const { marks } = this.layout.ruler
    const j = between(Math.floor(at), 0, marks.length - 2)
    return marks[j] + (at - j) * (marks[j + 1] - marks[j])
  }
  fromRuler = (x: number) => {
    const { marks } = this.layout.ruler
    let j = 0
    while (j < marks.length - 2 && x > marks[j + 1]) j++
    return j + (x - marks[j]) / (marks[j + 1] - marks[j])
  }
  /** The same for a drag over the names, whose turns have gears of their own. */
  toDrag = (at: number) => {
    const { fronts } = this.layout
    const j = between(Math.floor(at), 0, fronts.length - 1)
    return fronts[j].start + (at - j) * fronts[j].gear
  }
  fromDrag = (x: number) => {
    const { fronts } = this.layout
    let j = 0
    while (j < fronts.length - 1 && x > fronts[j + 1].start) j++
    return j + (x - fronts[j].start) / fronts[j].gear
  }

  // ---- Drawing

  invalidate = () => {
    // The statement first: it reads the scroll place, which would cost a layout after the stage's writes.
    if (this.landing) paintSoon(this.renderTop)
    paintSoon(this.render)
  }

  private render = (now: number) => {
    const { stage } = this.view
    if (stage === 'none') return
    const passed = between(now - this.clock.now, 0, 64)
    this.clock.now = now
    if (this.drifting) this.clock.stage += passed / 1000 // its own clock: the drift never jumps after a rest
    if (stage === 'band') return this.field.drawBand(theme(), this.clock.stage, this.bandShift, this.view.stage === 'band' && this.view.grey)

    const { p, last, drawn } = this
    const held = between(p, 0, last)
    const { fronts, pivot, blend } = this.layout
    const front = (stop: number) => fronts[stop].from + (fronts[stop].to - fronts[stop].from) * between(held - stop, 0, 1)
    if (!standIn) this.field.draw({ theme: theme(), position: p, held, stops: last + 1, clock: this.clock.stage, front, pivot, blend })
    if (p === drawn.p && this.pressed === drawn.pressed && !this.fresh) return // only the field drifts
    drawn.p = p
    drawn.pressed = this.pressed
    if (!standIn) this.renderNames(held, front)
    if (stage === 'landing' && !standIn) this.renderRuler(held)
    this.renderColours(held)
    // One stop is the chosen one. It changes a little past the middle, with give both ways, so a hold never flickers.
    const near = Math.round(held)
    if (this.current < 0 || (near !== this.current && (Math.abs(held - this.current) >= 0.56 || held === near))) this.setCurrent(near)
    this.fresh = false
  }

  /**
   * At rest one name shows whole. In a turn the leaving one is cut off to the right of the front
   * and the arriving one to the left of it, both at the smaller of their sizes while the front
   * crosses them, so they meet on one baseline and one height.
   */
  private renderNames(held: number, front: (stop: number) => number) {
    const { el, last } = this
    const { names, fronts, width, pivot } = this.layout
    const stop = Math.min(Math.floor(held), last - 1)
    const f = held - stop
    const turning = f > 0 && f < 1
    const { size, reach, leave } = fronts[stop]
    const [a, b] = [names[stop], names[stop + 1]]
    const leaving = a.size + (size - a.size) * smooth(f / reach)
    const arriving = size + (b.size - size) * smooth((f - leave) / (1 - leave))
    const at = front(stop) * width
    names.forEach((name, k) => {
      const { box } = el.names[k]
      const side = turning ? (k === stop ? 'leaving' : k === stop + 1 ? 'arriving' : null) : k === Math.round(held) ? 'whole' : null
      box.style.visibility = side ? 'visible' : ''
      if (!side) return
      box.dataset.side = side
      const scale = side === 'leaving' ? leaving / name.size : side === 'arriving' ? arriving / name.size : 1
      box.style.transform = scale === 1 ? '' : `scale(${scale.toFixed(4)})`
      // Where the front crosses the middle of this name, in its own unscaled px.
      const middle = name.originY + (name.y + name.h / 2 - name.originY) * scale
      const x = name.originX + (at - (middle - pivot) * slope - name.originX) / scale - name.x
      box.style.setProperty('--mp', `${((x - name.w / 2) * Math.cos(Math.atan(slope)) + name.across / 2).toFixed(1)}px`)
    })
    // Past either end the name leans against the pull.
    el.dip.style.transform = `translateX(${((held - this.p) * 110).toFixed(2)}px) scale(${this.pressed})`

    const heightOf = (name: typeof a, now: number) => name.originY + ((name.middle - name.originY) * now) / name.size
    const y = heightOf(a, leaving) + (heightOf(b, arriving) - heightOf(a, leaving)) * smooth(f)
    const inset = width < 720 ? this.layout.pad + 22 : 30
    const x = between(at - (y - pivot) * slope, inset, width - inset)
    el.seam.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) rotate(${Math.atan(slope)}rad)`
    el.seam.classList.toggle('on', turning && !(f > 0.9 && (stop < last - 1 || width < 720)))
  }

  /** The ruler stands still and the marker goes to the chosen week. A ruler wider than the screen scrolls only as far as keeps that week and one either side in view. */
  private renderRuler(held: number) {
    const { el, drawn } = this
    const { week, icon, view, most } = this.layout.ruler
    const x = this.toRuler(held) + (this.p - held) * week
    const margin = Math.min(week, (view - icon) / 2)
    this.slid = Math.round(between(between(this.slid, x + icon + margin - view, x - margin), 0, most))
    el.track.style.transform = `translateX(${this.layout.pad - this.slid}px)`
    el.needle.style.transform = `translateX(${(x - this.slid).toFixed(2)}px)`
    el.ruler.classList.toggle('fl', this.slid > 0)
    el.ruler.classList.toggle('fr', this.slid < most)
    el.weeks.forEach((stop, k) => stop.style.setProperty('--v', smooth((Math.abs(k - held) - 0.15) / 0.7).toFixed(2)))
    const near = Math.round(held)
    if (near === drawn.week) return
    drawn.week = near
    for (const set of [el.weeks, el.statuses]) set.forEach((part, k) => part.classList.toggle('on', k === near))
  }

  private renderColours(held: number) {
    if (Math.abs(held - this.drawn.colour) < 0.004) return
    this.drawn.colour = held
    const paint = (element: HTMLElement, paper: 'paper' | 'base') => {
      element.style.setProperty('--ink', toneAt(theme(), 'ink', held))
      element.style.setProperty('--acc', toneAt(theme(), 'acc', held))
      element.style.setProperty('--paper', toneAt(theme(), paper, held))
    }
    paint(this.head.box, 'paper')
    if (this.barOnField) paint(this.bar, 'base') // the header over the field turns with it
  }

  private freeBar() {
    for (const name of ['--ink', '--acc', '--paper']) this.bar.style.removeProperty(name)
  }

  private renderTop = (now: number) => {
    if (!this.landing || !this.statement) return
    const passed = between(now - this.clock.topNow, 0, 100)
    this.clock.topNow = now
    if (this.drifting) this.clock.top += passed / 1000
    if (!this.topInView) return
    const held = between(this.p, 0, this.last)
    const scrollTop = reducedMotion() ? 0 : scrollY
    if (standIn && this.topField) this.topField.lens = standIn.draw(held)
    this.topField?.draw(theme(), held, this.clock.top, scrollTop)
  }

  private setCurrent(stop: number) {
    const instant = this.fresh || reducedMotion() || this.current < 0
    this.current = stop
    this.lineTo(stop, instant)
    tintPage(stop)
    choose(stop)
    if (stop !== this.target || !this.onArrival) return
    const arrived = this.onArrival
    this.onArrival = null
    arrived()
  }

  /** The leaving line rises out in 120 ms, the arriving one comes up in 240 ms after it. */
  private lineTo(stop: number, instant: boolean) {
    const { lines } = this.el
    const before = this.drawn.line
    this.drawn.line = stop
    lines.forEach((line, k) => {
      for (const animation of line.getAnimations()) animation.cancel()
      line.style.visibility = k === stop || (k === before && !instant) ? 'visible' : 'hidden'
    })
    if (instant || before < 0 || before === stop) return
    const out = lines[before].animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(-8px)' }], { duration: 120, easing: 'cubic-bezier(.3,0,.8,.15)', fill: 'forwards' })
    out.onfinish = () => {
      if (this.drawn.line !== before) lines[before].style.visibility = 'hidden'
      out.cancel()
    }
    lines[stop].animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 240, delay: 80, easing: 'cubic-bezier(.2,0,0,1)', fill: 'backwards' })
  }

  // ---- The page around it

  /** The header's blur grows with the first 16 px of scroll, and the header wears the field's colours while one is under it. */
  scrolled = () => {
    const { stage } = this.view
    this.edge.style.setProperty('--k', between(scrollY / 16, 0, 1).toFixed(3))
    let onField = false
    if (stage === 'landing' || stage === 'app') {
      const box = this.head.box.getBoundingClientRect()
      onField = (stage === 'landing' || box.top < headerHeight / 2) && box.bottom > headerHeight / 2
    }
    if (this.landing && this.topInView && !reducedMotion()) paintSoon(this.renderTop)
    if (onField !== this.barOnField) {
      this.barOnField = onField
      if (onField) {
        this.drawn.p = this.drawn.colour = NaN
        this.invalidate()
      } else this.freeBar()
    }
    const overBand = stage === 'band' && scrollY < this.layout.height - headerHeight
    if (stage === 'band' && !reducedMotion() && scrollY < this.layout.height + 40) {
      const shift = (-Math.min(scrollY, this.layout.height) / this.layout.width) * 0.9
      if (shift !== this.bandShift) {
        this.bandShift = shift
        this.invalidate()
      }
    }
    this.bar.classList.toggle('onf', onField || overBand)
  }

  /** Whether the stage covers the middle of the screen with at least half of it, or half a screen, showing. */
  get seen() {
    if (this.view.stage === 'none') return false
    const { top, height } = this.head.box.getBoundingClientRect()
    return covers(top, height)
  }

  /** What a change of page moves: see src/travel/travel.ts. */
  parts(): Record<string, HTMLElement | null> {
    const { el, current } = this
    if (standIn) return standIn.parts(current)
    const inFront = (selector: string) => el.front.querySelector<HTMLElement>(selector)
    return {
      field: el.field,
      fg: el.front,
      name: el.names[current].text,
      line: el.lines[current],
      stores: inFront('.stores'),
      meta: inFront('.meta'),
      ui: (this.view.stage === 'app' && this.shown) || null,
    }
  }

  // ---- Life

  /** The field drifts about 16 times a second while it shows and the visitor has done something in the last minute. */
  private get drifting() {
    return !reducedMotion() && (this.inView || (this.landing && this.topInView)) && this.view.stage !== 'none' && !document.hidden && performance.now() - this.awakeAt < 60000
  }
  private drift = () => {
    if (this.driftTimer || !this.drifting) return
    if (this.inView) this.invalidate()
    else paintSoon(this.renderTop)
    this.driftTimer = window.setTimeout(() => {
      this.driftTimer = 0
      this.drift()
    }, 60)
  }

  private listen() {
    const { stage } = this.el
    const on = (target: EventTarget, type: string, listener: () => void) => {
      target.addEventListener(type, listener, { passive: true })
      this.leaving.push(() => target.removeEventListener(type, listener))
    }
    const wake = () => {
      this.awakeAt = performance.now()
      this.drift()
    }
    for (const type of ['pointermove', 'pointerdown', 'keydown', 'scroll', 'wheel']) on(window, type, wake)
    on(window, 'scroll', this.scrolled)
    on(document, 'visibilitychange', this.drift)
    // A phone may take the graphics away in the background and give back empty canvases.
    on(this.el.canvas, 'contextrestored', this.invalidate)
    on(document.fonts, 'loadingdone', this.relayout)
    // A phone's toolbar that shows or hides changes nothing here.
    let resizing = 0
    on(window, 'resize', () => {
      cancelAnimationFrame(resizing)
      resizing = requestAnimationFrame(() => {
        if (this.view.stage !== 'none' && (this.head.box.clientWidth !== this.layout.width || screenHeight() !== this.layout.screen)) this.relayout()
      })
    })
    const seen = new IntersectionObserver((entries) => {
      this.inView = entries.at(-1)!.intersectionRatio > 0
      this.drift()
    }, { threshold: [0, 0.01] })
    seen.observe(stage)
    this.leaving.push(
      () => seen.disconnect(),
      onTheme(() => {
        setGrain(theme())
        this.drawn = { ...this.drawn, p: NaN, colour: NaN }
        this.render(performance.now())
        this.renderTop(performance.now())
        tintBrowser()
      }),
      onReducedMotion(() => {
        this.dip.set(1)
        this.place(between(Math.round(this.p), 0, this.last))
        this.drift()
      }),
    )
  }

  dispose() {
    for (const leave of this.leaving) leave()
    this.hand.dispose()
    this.topObserver?.disconnect()
    clearTimeout(this.driftTimer)
    this.turn.stop()
    this.dip.stop()
    dropPaint(this.render)
    dropPaint(this.renderTop)
  }
}

export const covers = (top: number, height: number) => top < innerHeight * 0.5 && top + height > Math.min(height, innerHeight) * 0.5

/** The one stage of the site, while it is mounted. */
let mounted: Dial | null = null
export const theDial = () => mounted
export const mountDial = (dial: Dial | null) => {
  mounted = dial
}
