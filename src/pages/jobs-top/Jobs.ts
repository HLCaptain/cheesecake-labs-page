import type { Weeks } from '../../apps/weeks'
import { theDial, type StandIn } from '../../dial/Dial'
import { fade } from '../../motion/fade'
import { reducedMotion } from '../../motion/reduced'
import { smooth } from '../../palette'
import { tileOf } from './Scrubber'

const between = (x: number, low: number, high: number) => Math.min(Math.max(x, low), high)
const px = (style: string) => parseFloat(style) || 0

interface Line {
  row: HTMLElement
  button: HTMLElement
  /** The job on one line at the small size, and at the large size, in two lines on a narrow screen. */
  small: HTMLElement
  large: HTMLElement
  beside: HTMLElement
  under: HTMLElement
  /** Its height in focus. */
  tall: number
  /** How far it is in focus, 0 to 1. */
  focus: number
}

/**
 * Sizes the lines and draws them from the dial's position: the line of the app the dial is on is
 * in focus, a turn between two apps is the focus between two lines. Coming into focus a line
 * grows; where it also breaks in two, its two settings cross-fade over the first 35 %.
 */
export class Jobs implements StandIn {
  readonly box: HTMLElement
  readonly field: HTMLElement
  readonly front: HTMLElement
  private readonly weeks: Weeks
  private readonly list: HTMLElement
  private readonly foot: HTMLElement
  private readonly who: HTMLElement
  private readonly tiles: HTMLElement[]
  private readonly marker: HTMLElement
  private readonly lines: Line[]
  private two = false
  private smallSize = 20
  private largeSize = 40
  private smallHeight = 22
  private rowHeight = 32
  private listTop = 0
  private height = 1
  private tileStep = 52

  constructor(box: HTMLElement, weeks: Weeks) {
    const one = (selector: string) => box.querySelector<HTMLElement>(selector)!
    this.box = box
    this.weeks = weeks
    this.field = one('.jf')
    this.front = one('.jin')
    this.list = one('.jl')
    this.foot = one('.jfoot')
    this.who = one('.who')
    this.marker = one('.wt i')
    this.tiles = Array.from(box.querySelectorAll<HTMLElement>('.wt > span'))
    this.lines = Array.from(box.querySelectorAll<HTMLElement>('.jr'), (row) => {
      const part = (selector: string) => row.querySelector<HTMLElement>(selector)!
      return { row, button: part('.jb'), small: part('.j1'), large: part('.j2'), beside: part('.jm'), under: part('.jc'), tall: 0, focus: -1 }
    })
  }

  /** A press on a line or a week: it comes into focus in place. */
  pick = (stop: number) => {
    const dial = theDial()
    if (reducedMotion() && Math.round(dial?.p ?? stop) !== stop) fade(this.list, 0.4, 1)
    dial?.go(stop)
  }

  /**
   * The line in focus is as large as the longest job allows (in two lines on a narrow or upright
   * screen), short of 15 % of the screen's height (8.5 % in two lines). The others share the height
   * the first screen has left (a screen too short is .tight) and take at most 72 % of the measure,
   * beside the app's name.
   */
  layOut(screen: number) {
    const { box, front, list, foot, lines } = this
    const width = box.clientWidth
    const two = (this.two = width < 720 || (screen > width * 1.1 && width < 1100))
    const others = lines.length - 1
    box.classList.toggle('jw', two)
    box.classList.toggle('frow', width >= 1000)
    box.classList.remove('tight', 'nom')
    const set = (name: string, value: number) => list.style.setProperty(name, `${value}px`)
    set('--fs', 100)
    set('--fb', 100)
    const room = list.clientWidth
    const small = lines.map((line) => line.small.offsetWidth)
    const enlarged = lines[0].small.offsetHeight / 108 // over 1 in a browser set to larger text
    const widest = Math.max(...small)
    const large = Math.max(24, Math.floor(Math.min((room / Math.max(...lines.map((line) => line.large.offsetWidth))) * 98, (two ? 96 : 132) / enlarged, (screen * (two ? 0.085 : 0.15)) / enlarged)))
    const mostSmall = Math.min(Math.round((two ? 0.5 : 0.46) * large), Math.floor((room / widest) * 72))
    const tall = Math.round((two ? 2.16 : 1.08) * large * enlarged + 24 + lines[0].under.offsetHeight) // its lines, and room for the caption
    const free = () => {
      const [frame, footer, margin] = [getComputedStyle(front), getComputedStyle(foot), getComputedStyle(list)]
      return screen - px(frame.paddingTop) - px(frame.paddingBottom) - this.who.offsetHeight - foot.offsetHeight - px(footer.marginTop) - 2 * px(margin.marginTop) - tall
    }
    let left = free()
    const leastRow = 28 * enlarged
    if (left < others * leastRow) {
      box.classList.add('tight')
      if (width >= 720) box.classList.add('frow')
      left = free()
    }
    const rowHeight = between(Math.floor(left / others), leastRow, Math.max(leastRow, two ? 52 : 44, Math.round(mostSmall * enlarged * 1.45))) // 44: a finger's height, where there is room
    const smallSize = between(Math.floor((rowHeight - 8) / 1.08 / enlarged), 14, Math.max(14, mostSmall))
    const names = Math.round((widest * smallSize) / 100 + between(0.035 * width, 24, 56)) // where the column of app names starts
    set('--fs', smallSize)
    set('--fb', large)
    set('--jh', tall + others * rowHeight)
    set('--rh', rowHeight)
    set('--mx', names)
    box.classList.toggle('nom', lines.some((line, k) => (two ? (small[k] * smallSize) / 100 + 12 : names) + line.beside.offsetWidth > room))
    for (const line of lines) {
      line.tall = tall
      line.focus = -1
    }
    Object.assign(this, { largeSize: large, smallSize, smallHeight: 1.08 * smallSize * enlarged, rowHeight, listTop: list.offsetTop, height: box.offsetHeight })
    this.tileStep = this.tiles[1].offsetLeft - this.tiles[0].offsetLeft
  }

  /** Returns where the field's lights stand: at the line in focus, 0 to 1 of the height. */
  draw(held: number) {
    const { rowHeight, two } = this
    const grown = this.largeSize / this.smallSize
    const rest = (rowHeight - this.smallHeight) / 2
    let y = 0
    let centre = 0
    this.lines.forEach((line, k) => {
      const focus = smooth(1 - Math.abs(k - held)) // over all lines this always adds up to one
      const height = rowHeight + (line.tall - rowHeight) * focus
      line.row.style.transform = `translateY(${y.toFixed(1)}px)`
      if (focus !== line.focus) {
        line.focus = focus
        const scale = 1 + (grown - 1) * focus
        const place = `translateY(${(rest + (4 - rest) * focus).toFixed(1)}px)`
        const swap = two ? between(focus / 0.35, 0, 1) : 1
        line.button.style.height = `${height.toFixed(1)}px`
        // The small setting is gone by 35 %, so it never reaches past the screen.
        line.small.style.transform = `${place} scale(${Math.min(scale, 1 + (grown - 1) * 0.35).toFixed(4)})`
        line.small.style.opacity = (1 - swap).toFixed(3)
        line.large.style.transform = `${place} scale(${(scale / grown).toFixed(4)})`
        line.large.style.opacity = swap.toFixed(3)
        line.under.style.opacity = between(focus * 2.5 - 1.5, 0, 1).toFixed(3)
        line.beside.style.opacity = between(1 - focus * 2.5, 0, 1).toFixed(3)
      }
      centre += focus * (y + height / 2)
      y += height
    })
    this.marker.style.transform = `translateX(${(tileOf(this.weeks, held) * this.tileStep).toFixed(1)}px)`
    return (this.listTop + centre) / this.height
  }

  parts(stop: number) {
    return { field: this.field, fg: this.front, name: this.lines[stop].under.querySelector<HTMLElement>('span') }
  }
}
