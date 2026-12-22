import { bill, money, totals, type Share } from './bill'

/**
 * What is printed on the receipt, as a picture the sheet is covered with. When a
 * dish is split, its line fades out and each strip prints its own share.
 */
export interface Layout {
  width: number
  height: number
  /** Top of the first dish line, and the height of each. */
  first: number
  line: number
  /** Top of the block with the two sums. */
  sums: number
}

export function layout(width: number, height: number): Layout {
  const first = 58
  const block = 84
  const line = (height - first - block - 8) / bill.dishes.length
  return { width, height, first, line, sums: height - block }
}

interface Line {
  share: Share | null
  /** The share shown while it fades out again after healing. */
  shown: Share | null
  /** 0: the dish as ordered. 1: split. */
  split: number
}

const text = '"Instrument Sans Variable", system-ui, sans-serif'
const display = '"Anybody Variable", "Arial Black", sans-serif'

export class Paper {
  readonly canvas = document.createElement('canvas')
  private readonly context = this.canvas.getContext('2d')!
  private lines: Line[] = bill.dishes.map(() => ({ share: null, shown: null, split: 0 }))
  private place: Layout = layout(300, 360)
  private ratio = 2
  private colors = { paper: '', ink: '', soft: '', you: '', ben: '' }
  private counted = { you: 0, ben: 0 }
  /** Set when the picture changed and must be sent to the graphics card again. */
  dirty = true

  resize(place: Layout, ratio: number) {
    this.place = place
    this.ratio = ratio
    this.canvas.width = Math.round(place.width * ratio)
    this.canvas.height = Math.round(place.height * ratio)
    this.dirty = true
  }

  recolor(element: Element) {
    const style = getComputedStyle(element)
    const read = (name: string) => style.getPropertyValue(name).trim()
    this.colors = { paper: read('--paper'), ink: read('--ink'), soft: read('--ink-soft'), you: read('--you-mark'), ben: read('--ben-mark') }
    this.dirty = true
  }

  split(index: number, share: Share | null) {
    const line = this.lines[index]
    line.share = share
    if (share) line.shown = share
    this.dirty = true
  }

  get shares() {
    return this.lines.map((line) => line.share)
  }

  /** Moves the ink along; returns true while something is still changing. */
  step(dt: number, instant: boolean) {
    const goal = totals(bill.dishes, this.shares)
    let moving = false
    const approach = (value: number, to: number, rate: number, least: number) => {
      if (value === to) return value
      moving = true
      const next = value + (to - value) * (instant ? 1 : Math.min(1, dt * rate))
      return Math.abs(to - next) < least ? to : next
    }
    for (const line of this.lines) line.split = approach(line.split, line.share ? 1 : 0, 11, 0.01)
    this.counted.you = approach(this.counted.you, goal.you, 14, 1)
    this.counted.ben = approach(this.counted.ben, goal.ben, 14, 1)
    this.dirty ||= moving
    return moving
  }

  /** Prints the whole sheet. `seamAt` tells where the tear runs at a height, or will run. */
  print(seamAt: (v: number) => number) {
    const { context: c, place, colors, ratio } = this
    const { width, height, first, line, sums } = place
    const side = Math.max(16, width * 0.06)
    const size = Math.min(18, Math.max(15, width * 0.053))
    this.dirty = false
    c.setTransform(ratio, 0, 0, ratio, 0, 0)
    c.fillStyle = colors.paper
    c.fillRect(0, 0, width, height)
    c.textBaseline = 'middle'

    const write = (value: string, x: number, y: number, font: string, align: CanvasTextAlign, alpha: number, color = colors.ink) => {
      if (alpha <= 0.01) return
      c.font = font
      c.textAlign = align
      c.globalAlpha = alpha
      c.fillStyle = color
      c.fillText(value, x, y)
      c.globalAlpha = 1
    }

    const sum = bill.dishes.reduce((total, dish) => total + dish.cents, 0)
    write(bill.place, side, 38, `500 ${size - 2}px ${text}`, 'left', 1, colors.soft)
    write(money(sum), width - side, 38, `500 ${size - 2}px ${text}`, 'right', 1, colors.soft)

    bill.dishes.forEach((dish, i) => {
      const { split, shown } = this.lines[i]
      const y = first + line * (i + 0.5)
      // The seam runs at a slant: text keeps clear of the closest point beside its own line.
      const beside = [-0.5, 0, 0.5].map((k) => seamAt(y + size * k))
      const plain = `600 ${size}px ${text}`
      write(dish.name, side, y, plain, 'left', 1 - split)
      write(money(dish.cents).slice(1), width - side, y, plain, 'right', 1 - split)
      if (split <= 0.01 || !shown) return
      const [half, whole] = [totals([dish], ['half']), dish.cents]
      const strip = (from: number, to: number, cents: number, name: string) => {
        const price = money(cents).slice(1)
        c.font = plain
        const room = to - from - c.measureText(price).width - 10
        // A narrow strip keeps the price and shortens or drops the name.
        const fits = [name, name.replace('½ ', '')].find((label) => c.measureText(label).width <= room)
        if (fits) write(fits, from, y, plain, 'left', split)
        write(price, to, y, plain, 'right', split)
      }
      const gap = 11
      if (shown !== 'ben') strip(side, Math.min(...beside) - gap, shown === 'half' ? half.you : whole, shown === 'half' ? `½ ${dish.name}` : dish.name)
      if (shown !== 'you') strip(Math.max(...beside) + gap, width - side, shown === 'half' ? half.ben : whole, shown === 'half' ? `½ ${dish.name}` : dish.name)
    })

    // Each strip ends in its own sum, on that person's colour.
    const seam = seamAt(sums + 30)
    c.fillStyle = colors.you
    c.fillRect(0, sums, seam, height - sums)
    c.fillStyle = colors.ben
    c.fillRect(seam, sums, width - seam, height - sums)
    const big = `800 ${Math.min(27, width * 0.082)}px ${display}`
    const small = `600 ${size - 1}px ${text}`
    write('You', side, sums + 22, small, 'left', 1)
    write(money(Math.round(this.counted.you)), side, sums + 48, big, 'left', 1)
    write('Ben', width - side, sums + 22, small, 'right', 1)
    write(money(Math.round(this.counted.ben)), width - side, sums + 48, big, 'right', 1)
  }
}
