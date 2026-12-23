import type { Weeks } from '../apps/weeks'
import { slope } from './fields'
import type { StageElements, StatementElements } from './elements'

/** One stop's name as measured: sizes in px, places from the stage's top left corner. */
export interface NameBox {
  size: number
  /** The mask's box, with room around the letters. */
  x: number
  y: number
  w: number
  h: number
  /** The left end of the baseline, which the name scales about. */
  originX: number
  originY: number
  /** The box of the letters, and the height a turn crosses them at. */
  left: number
  right: number
  top: number
  bottom: number
  middle: number
  /** How long the leaning mask is across the box. */
  across: number
}

/** The line between two neighbouring stops. It crosses the names from `from` to `to`, as parts of the width. */
export interface Front {
  from: number
  to: number
  /** The size both names share while it crosses them, and when it reaches and leaves them (0 to 1 of the turn). */
  size: number
  reach: number
  leave: number
  /** Px of drag for the whole turn, and of all the turns before it. */
  gear: number
  start: number
}

export interface Layout {
  width: number
  height: number
  screen: number
  pad: number
  names: NameBox[]
  fronts: Front[]
  /** The height the fronts lean about, and how wide the change of colour is. */
  pivot: number
  blend: number
  ruler: { week: number; marks: number[]; icon: number; view: number; most: number }
}

const between = (x: number, low: number, high: number) => Math.min(Math.max(x, low), high)
const matches = (query: string) => window.matchMedia(query).matches

/** The same conditions as in src/styles/stage.css. */
const upright = '(max-aspect-ratio: 10/11)'
const twoLines = `(max-width: 719px), (max-width: 1099px) and ${upright}`
const beside = '(min-width: 880px) and (min-aspect-ratio: 10/11)'
export const panelBeside = '(min-width: 1024px) and (min-aspect-ratio: 10/11)'

let probe: HTMLElement | undefined
/** The height of a phone's screen while its toolbar shows, and at least 360 px. */
export function screenHeight() {
  if (!probe) {
    probe = document.createElement('i')
    probe.className = 'svh'
    document.body.append(probe)
  }
  return probe.offsetHeight || window.innerHeight
}

/** The statement is as large as its longer half fits; a wide screen keeps room for the band and the Apps heading under it. */
function fitStatement({ title, halves }: StatementElements, width: number, screen: number) {
  title.style.setProperty('--hf', '100px')
  const widest = Math.max(...halves.map((half) => half.offsetWidth))
  const size = Math.min((title.clientWidth / widest) * 100, 0.155 * screen - (width >= 900 && width > screen ? 32 : 0), 144)
  const fitted = Math.max(28, Math.floor(size))
  title.style.setProperty('--hf', `${fitted}px`)
  return fitted
}

/** Sets every name as large as it can be, on one shared baseline. */
function fitNames(el: StageElements, statement: StatementElements | null, width: number, screen: number, pad: number) {
  const landing = statement !== null
  const narrow = width < 720
  const two = !landing && matches(twoLines)
  const { names, hero, stage } = el
  const setSize = (box: HTMLElement, size: number) => box.style.setProperty('--fs', `${size}px`)
  for (const { box, text } of names) {
    setSize(box, 100)
    text.style.marginBottom = ''
  }
  const widths = names.map((name) =>
    two ? Math.max(...Array.from(name.two.querySelectorAll<HTMLElement>('.w'), (word) => word.offsetWidth)) : name.one.offsetWidth - 24, // less the mask's room
  )

  // On the landing the name shares the first screen with the statement and stays smaller than it.
  const title = statement ? fitStatement(statement, width, screen) : 0
  // What the first screen holds besides the name, on an app's page.
  const rest = screen > width * 1.1 ? (narrow ? 441 : 392) : screen < 560 ? 249 : 290 + 0.06 * screen
  const most = !landing ? Math.max(40, (screen - rest - 12) / (two ? 2.22 : 1.22)) : narrow ? between(0.7 * title, 28, 44) : 0.8 * title
  const least = Math.min(Math.max(28, 0.6 * title), most)
  const room = (width - 2 * pad) * (landing ? 1 : narrow ? 0.86 : two ? 0.9 : 0.92)

  /** Every name at its size under the cap; returns the sizes and the height of the statement and the band. */
  const put = (cap: number) => {
    let sizes = widths.map((w) => Math.floor(between((room / w) * 100, Math.min(40, cap), Math.min(cap, 380))))
    if (!landing) {
      if (matches(panelBeside)) sizes = sizes.map((size) => Math.min(size, Math.floor(0.3 * screen)))
      sizes[sizes.length - 1] = Math.min(...sizes.slice(0, -1)) // the present week never shows here
    }
    names.forEach(({ box, text }, k) => {
      setSize(box, sizes[k])
      text.style.marginBottom = ''
    })
    const drops = names.map((name) => name.text.getBoundingClientRect().bottom - (two ? name.two : name.one).querySelector('.bl')!.getBoundingClientRect().bottom)
    names.forEach(({ text }, k) => (text.style.marginBottom = `${-drops[k].toFixed(1)}px`))
    const largest = Math.max(...sizes)
    hero.style.setProperty('--lg', `${Math.round(0.22 * largest + 14)}px`)
    stage.style.setProperty('--fm', `${largest}px`)
    return { sizes, largest, height: (statement?.top.offsetHeight ?? 0) + stage.offsetHeight }
  }

  let fit = put(most)
  if (landing && fit.height > screen - 8 && most > least) {
    let low = least
    let high = Math.min(most, fit.largest)
    const goal = Math.max(screen - 8, put(low).height) // where even the smallest is too tall, no taller than that
    for (let n = 0; n < 9 && high - low > 0.5; n++) {
      const middle = (low + high) / 2
      if (put(middle).height <= goal) low = middle
      else high = middle
    }
    fit = put(low)
  }
  return { sizes: fit.sizes, two }
}

function measureNames({ stage, names }: StageElements, sizes: number[], two: boolean): NameBox[] {
  const at = stage.getBoundingClientRect()
  return names.map((name, k) => {
    const mask = (two ? name.two : name.one).getBoundingClientRect()
    const box = name.box.getBoundingClientRect()
    const [x, y, w, h] = [mask.left - at.left, mask.top - at.top, mask.width, mask.height]
    const [sideways, upward] = [0.12 * sizes[k], 0.3 * sizes[k]] // the mask's room around the letters
    const [top, bottom] = [y + upward, y + h - upward]
    const angle = Math.atan(slope)
    return {
      size: sizes[k], x, y, w, h, top, bottom,
      originX: box.left - at.left,
      originY: box.bottom - at.top,
      left: x + sideways,
      right: x + w - sideways,
      middle: top + (bottom - top) * 0.55,
      across: w * Math.cos(angle) + h * Math.sin(angle),
    }
  })
}

function placeFronts(names: NameBox[], width: number, pivot: number): Front[] {
  const place = (x: number, y: number) => (x + (y - pivot) * slope) / width
  const lowerRight = (n: NameBox, scale: number) => place(n.originX + (n.right - n.originX) * scale, n.originY + (n.bottom - n.originY) * scale)
  const upperLeft = (n: NameBox, scale: number) => place(n.originX, n.originY + (n.top - n.originY) * scale)
  const margin = 28 / width
  const fronts: Front[] = []
  for (let j = 0; j < names.length - 1; j++) {
    const [a, b] = [names[j], names[j + 1]]
    const size = Math.min(a.size, b.size)
    const [sa, sb] = [size / a.size, size / b.size]
    const from = Math.max(lowerRight(a, 1), lowerRight(b, sb)) + margin
    const to = Math.min(upperLeft(b, 1), upperLeft(a, sa)) - margin - 0.05 // 5 % more, so a spring's slow tail runs on empty field
    const before = fronts[j - 1]
    fronts.push({
      from, to, size,
      reach: Math.max(0.2, (from - Math.max(lowerRight(a, sa), lowerRight(b, sb))) / (from - to)),
      leave: Math.min(0.8, (from - Math.min(upperLeft(a, sa), upperLeft(b, sb))) / (from - to)),
      // One stroke from anywhere turns an app: about half a phone's width, and at most 560 px.
      gear: Math.max(120, Math.min((from - to) * width, 560, Math.max(0.55 * width, 200))),
      start: before ? before.start + before.gear : 0,
    })
  }
  return fronts
}

/**
 * A week with an app is a whole number of px a day, so every tick lands on a pixel. The weeks
 * spread over the ruler's width. With more of them the quiet weeks close up first, so that the
 * icons keep clear of the next week's mark; then the others do, and then the ruler scrolls.
 */
function measureRuler({ ruler, present }: StageElements, weeks: Weeks, pad: number) {
  const style = getComputedStyle(ruler)
  const read = (name: string) => parseFloat(style.getPropertyValue(name)) || 0
  const [icon, inset] = [read('--ic'), read('--io')]
  const view = ruler.clientWidth - pad - Math.max(0, -parseFloat(style.marginRight) || 0)
  const last = inset + Math.ceil(present.offsetWidth)
  const whole = (x: number) => 7 * Math.floor(Math.min(x, matches(beside) ? 182 : 357) / 7)
  const apps = weeks.stops.length - 1
  const quiet = weeks.quiet.length
  const days = (px: number) => 7 * Math.ceil(px / 7)
  const least = days(inset + 24)
  const even = whole((view - last) / (apps + quiet))
  const roomy = Math.min(days(inset + icon + 14), whole((view - last - quiet * least) / apps))
  const week = Math.max(days(inset + icon + 8), even, roomy)
  const short = quiet ? between(whole((view - last - apps * week) / quiet), least, week) : week
  ruler.style.setProperty('--sp', `${week}px`)
  ruler.style.setProperty('--sk', `${short}px`)
  const marks = weeks.stops.map((stop) => {
    const skipped = weeks.quiet.filter((w) => w < stop).length
    return (stop - skipped) * week + skipped * short
  })
  return { week, marks, icon, view, most: Math.max(0, Math.ceil(marks[apps] + last - view)) }
}

/** Fits and measures the stage for the landing or an app's page. */
export function layOut(el: StageElements, statement: StatementElements | null, weeks: Weeks): Layout {
  const { stage, stack, seam } = el
  const width = stage.clientWidth
  const screen = screenHeight()
  const pad = parseFloat(getComputedStyle(el.front).paddingLeft)
  stage.dataset.measure = ''
  const { sizes, two } = fitNames(el, statement, width, screen, pad)
  delete stage.dataset.measure
  const names = measureNames(el, sizes, two)
  const pivot = names.slice(0, -1).reduce((sum, name) => sum + name.middle, 0) / (names.length - 1)
  const tallest = Math.max(...names.map((name) => name.bottom - name.top))
  seam.style.setProperty('--sh', `${Math.round(tallest + (statement ? 0 : 56))}px`)
  stack.style.setProperty('--ang', `${(90 + (Math.atan(slope) * 180) / Math.PI).toFixed(2)}deg`)
  return {
    width, screen, pad, names, pivot,
    height: stage.clientHeight,
    fronts: placeFronts(names, width, pivot),
    blend: between(380 / width, 0.28, 0.42),
    ruler: statement ? measureRuler(el, weeks, pad) : { week: 1, marks: [], icon: 0, view: 0, most: 0 },
  }
}
