import { readColor } from '../../stage/gl'
import { Bus, type Look } from './Bus'
import { drawBack, drawFace, spoken, type Card } from './cards'
import { Deck, type Pose } from './Deck'

export const stops = 5
export type Guess = 'higher' | 'lower'
export type Phase = 'wait' | 'turn' | 'right' | 'wrong' | 'home'

export interface View {
  phase: Phase
  streak: number
  /** The card everyone can see, and the one that was just turned. */
  open: string
  turned: string | null
}

interface Parts {
  root: HTMLElement
  body: HTMLElement
  view: HTMLElement
  cards: HTMLCanvasElement
  table: HTMLElement
  open: HTMLElement
  next: HTMLElement
  labels: Record<Guess, HTMLElement>
  changed(view: View): void
}

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const ease = (k: number) => 1 - (1 - k) ** 3
const turnBy = { open: -0.055, next: 0.035 }

export function createRide({ root, body, view, cards, table, open, next, labels, changed }: Parts) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const css = (name: string) => getComputedStyle(root).getPropertyValue(`--${name}`).trim()
  const look = (): Look => ({ far: css('town-far'), near: css('town-near'), lit: css('lit') })
  const bus = new Bus(view, look())
  const deck = new Deck(cards)

  const seen = new Set<number>()
  /** Of three cards the one nearer the ends of the deck lies on top, and it is laid before anyone guesses. */
  const pick = (than: Card): Card => {
    const one = () => { let id = 0; do id = Math.floor(Math.random() * 52); while (seen.has(id) || (id % 13) + 2 === than.rank); return id }
    const id = [one(), one(), one()].reduce((a, b) => (Math.abs((a % 13) - 6) >= Math.abs((b % 13) - 6) ? a : b))
    seen.add(id)
    if (seen.size > 26) seen.clear()
    return { rank: (id % 13) + 2, suit: Math.floor(id / 13) }
  }

  let shown: Card = { rank: 7, suit: 0 }
  let hidden: Card = { rank: 12, suit: 1 }
  let paper = ''
  let faces = { shown: deck.gl.createTexture(), hidden: deck.gl.createTexture(), gone: deck.gl.createTexture() }
  const print = () => {
    paper = css('paper')
    deck.texture(drawFace(shown, paper), faces.shown)
    deck.texture(drawFace(hidden, paper), faces.hidden)
  }

  let phase = 'wait' as Phase
  let streak = 0
  let turn = 0
  let goal = 0
  let way: 1 | -1 = 1
  let decided = false
  let held: { y: number; from: number; travel: number } | null = null
  let touched = false
  let idle = 0
  let after = 0
  let dealing = 1
  let slide = 0
  let slideSpeed = 0
  let lurch = 0
  let lurchSpeed = 0
  let landed = 0
  let boxes = { open: new DOMRect(), next: new DOMRect(), table: 0, width: 1 }
  let frame = 0
  let last = 0
  let visible = true

  const tell = () => changed({ phase, streak, open: spoken(shown), turned: phase === 'right' || phase === 'wrong' || phase === 'home' ? spoken(hidden) : null })

  /** The card is flat on the table, face up. */
  const land = () => {
    const correct = way === 1 ? hidden.rank > shown.rank : hidden.rank < shown.rank
    landed = 1
    if (correct) {
      streak++
      phase = streak === stops ? 'home' : 'right'
      bus.goal = 2.5
      after = 1.15
      if (touched) navigator.vibrate?.(14)
    } else {
      phase = 'wrong'
      streak = 0
      bus.goal = 0
      bus.laughGoal = 1
      after = 1.75
      lurchSpeed = 330
      slideSpeed = 560
      if (touched) navigator.vibrate?.([30, 40, 18])
    }
    if (streak === stops) bus.laughGoal = 0.85
    bus.dawnGoal = streak / stops
    tell()
  }

  const arrived = () => phase === 'home'

  const deal = () => {
    shown = hidden
    hidden = pick(shown)
    faces = { shown: faces.hidden, hidden: faces.gone, gone: faces.shown }
    deck.texture(drawFace(hidden, paper), faces.hidden)
    turn = goal = 0
    decided = false
    dealing = 0
    phase = 'wait'
    idle = 0
    bus.goal = 1
    bus.laughGoal = 0
    tell()
  }

  const settle = () => {
    if (!decided) return
    goal = 1
  }

  const step = (dt: number) => {
    if (phase === 'wait' && !held && !decided && dealing === 1) {
      idle += dt
      if (!touched && idle > 1.1) { way = 1; decided = true; goal = 1; phase = 'turn' }
      else if (touched) {
        // An untouched card lifts an edge now and then: first the lower one, then the upper one.
        const beat = (idle - 2.2) % 5
        const lifting = beat > 0 && beat < 2
        if (lifting) way = beat < 1 ? 1 : -1
        goal = lifting ? Math.sin((beat % 1) * Math.PI) * 0.16 : 0
      }
    }
    // Follows a thumb closely; falls over or back by itself at a steadier pace.
    if (held) turn += (goal - turn) * Math.min(1, dt * 34)
    else {
      const rate = decided ? (touched ? 3.1 : 0.85) : 4
      turn += clamp(goal - turn, -rate * dt, rate * dt)
    }
    if (decided && !held && turn >= 0.999 && (phase === 'turn' || phase === 'wait')) { turn = 1; land() }
    if (phase === 'right' || phase === 'wrong') {
      after -= dt
      if (after < 0.8 && phase === 'right') bus.goal = 1
      if (after < 0) deal()
    }
    // Home: one last pull, then it rolls to a halt at the stop.
    if (arrived()) { after -= dt; if (after < 0.2) bus.goal = 0; else bus.goal = 2.5 }
    if (dealing < 1) dealing = Math.min(1, dealing + dt / 0.55)
    landed = Math.max(0, landed - dt * 5)

    const awe = phase === 'turn' || held ? clamp(turn * 2.2) : 0
    bus.awe += (awe - bus.awe) * Math.min(1, dt * 9)
    bus.step(dt)
    slideSpeed += (-slide * 60 - slideSpeed * 9) * dt
    slide += slideSpeed * dt
    lurchSpeed += (-lurch * 420 - lurchSpeed * 15) * dt
    lurch += lurchSpeed * dt
  }

  const draw = () => {
    bus.draw()
    const { open: a, next: b, width } = boxes
    const k = ease(dealing)
    const at = (from: DOMRect, x = 0) => ({ x: from.x + from.width / 2 + x + slide, y: from.y + from.height / 2, width: from.width, height: from.height })
    const list: Pose[] = []
    if (dealing < 1) {
      const old = at(a)
      list.push({ ...old, x: old.x - k * (a.width * 1.5), spin: turnBy.open - k * 0.3, turn: 1, way: 1, lift: 0, face: faces.gone })
      const start = at(b)
      const end = at(a)
      list.push({ ...end, x: start.x + (end.x - start.x) * k, spin: turnBy.next + (turnBy.open - turnBy.next) * k, turn: 1, way: 1, lift: Math.sin(k * Math.PI) * 26, face: faces.shown })
    } else list.push({ ...at(a), spin: turnBy.open - slide * 0.0012, turn: 1, way: 1, lift: 0, face: faces.shown })
    const card = at(b, (1 - k) * (width * 0.6))
    list.push({ ...card, y: card.y - (goal ? turn * (1 - turn) * 30 * way : 0), spin: turnBy.next + (1 - k) * 0.4 + slide * 0.0018, turn, way, lift: (held ? 10 : 0) + landed * 5, face: faces.hidden })
    deck.draw(list)
    body.style.transform = Math.abs(lurch) > 0.05 ? `translateX(${lurch.toFixed(2)}px)` : ''
    const lean = clamp(turn * 2)
    labels.higher.style.opacity = String(way === 1 || turn < 0.02 ? 1 : 1 - lean * 0.75)
    labels.lower.style.opacity = String(way === -1 || turn < 0.02 ? 1 : 1 - lean * 0.75)
  }

  const tick = (now: number) => {
    frame = 0
    if (!visible || document.hidden) return
    const dt = last ? Math.min((now - last) / 1000, 0.05) : 1 / 60
    last = now
    step(dt)
    draw()
    frame = requestAnimationFrame(tick)
  }
  const wake = () => {
    if (reduced.matches) { bus.still(); draw(); return }
    if (frame) return
    last = 0
    frame = requestAnimationFrame(tick)
  }

  const measure = () => {
    const box = body.getBoundingClientRect()
    const local = (element: HTMLElement) => { const r = element.getBoundingClientRect(); return new DOMRect(r.x - box.x, r.y - box.y, r.width, r.height) }
    boxes = { open: local(open), next: local(next), table: local(table).y - local(view).y, width: box.width }
    bus.resize(look(), boxes.table)
    deck.resize()
    // A canvas that changes size is blank until it is drawn again.
    draw()
    wake()
  }
  const recolor = () => {
    print()
    deck.texture(drawBack(css('back'), css('back-line'), css('back-soft')), deck.back)
    deck.tint = readColor(root, '--shade')
    deck.strength = Number(css('shade-strength')) || 0.3
    measure()
  }

  /** Turns the card without a thumb: buttons, keys, a tap. */
  const guess = (side: Guess) => {
    if (phase !== 'wait') return
    touched = true
    way = side === 'higher' ? 1 : -1
    decided = true
    goal = 1
    phase = 'turn'
    dealing = 1
    if (!reduced.matches) return wake()
    turn = 1
    land()
    slide = slideSpeed = lurch = lurchSpeed = landed = 0
    wake()
    if (!arrived()) setTimeout(() => { deal(); dealing = 1; bus.laughGoal = 0; wake() }, 1600)
  }

  const again = () => {
    touched = true
    streak = 0
    bus.dawnGoal = 0
    deal()
    if (reduced.matches) dealing = 1
    wake()
  }

  const sizes = new ResizeObserver(measure)
  const theme = new MutationObserver(recolor)
  const onScreen = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; if (visible) wake() })
  const shownAgain = () => wake()
  document.fonts.load("800 100px 'Lexend Deca Variable'").finally(() => {
    recolor()
    if (reduced.matches) {
      // Standing still, the ride is over and everything it says is on the page.
      shown = { rank: 7, suit: 0 }
      turn = 1
      streak = stops
      phase = 'home'
      bus.dawnGoal = 1
      bus.laughGoal = 0.85
    }
    tell()
    sizes.observe(body)
    sizes.observe(next)
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
    onScreen.observe(root)
    document.addEventListener('visibilitychange', shownAgain)
    wake()
  })

  return {
    press(y: number) {
      if (phase !== 'wait' && !(phase === 'turn' && !touched)) return false
      touched = true
      if (!held) { decided = false; phase = 'wait' }
      dealing = 1
      held = { y, from: turn * way, travel: 0 }
      return true
    },
    drag(y: number) {
      if (!held) return
      const pushed = held.from + (held.y - y) / (boxes.next.height * 0.72)
      held.travel = Math.max(held.travel, Math.abs(held.y - y))
      if (decided) { goal = clamp(pushed * way, 0.52, 1); return }
      // The side is chosen by the push, and may change while the card is nearly flat.
      if (turn < 0.03 && Math.abs(pushed) > 0.004) way = pushed > 0 ? 1 : -1
      goal = clamp(pushed * way, 0, 1)
      if (goal > 0.5) { decided = true; phase = 'turn'; navigator.vibrate?.(6); tell() }
    },
    release() {
      if (!held) return
      held = null
      idle = 0
      if (decided) settle()
      else goal = 0
    },
    guess,
    again,
    dispose() {
      cancelAnimationFrame(frame)
      sizes.disconnect(); theme.disconnect(); onScreen.disconnect()
      document.removeEventListener('visibilitychange', shownAgain)
      deck.gl.getExtension('WEBGL_lose_context')?.loseContext()
    },
  }
}
