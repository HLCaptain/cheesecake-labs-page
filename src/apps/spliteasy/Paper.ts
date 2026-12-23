import { bill, money, totals, type Share } from './bill'

/**
 * What is printed on the receipt, as a picture the sheet is covered with. When a
 * dish is split, its line fades out, and then each strip prints its own share.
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
  /** 1: the grip is over it, and its words keep clear of that. */
  aside: number
}

const face = '"Lexend Deca Variable", system-ui, sans-serif'

export class Paper {
  readonly canvas = document.createElement('canvas')
  private readonly context = this.canvas.getContext('2d')!
  private lines: Line[] = bill.dishes.map(() => ({ share: null, shown: null, split: 0, aside: 0 }))
  private place: Layout = layout(300, 360)
  private ratio = 2
  private colors = { paper: '', ink: '', soft: '', you: '', ben: '' }
  /** Where the grip rests on the sheet, if there is one. */
  grip: { x: number; v: number } | null = null
  private gripX = 0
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
    this.colors = { paper: read('--bill-paper'), ink: read('--bill-ink'), soft: read('--bill-ink-soft'), you: read('--bill-you-mark'), ben: read('--bill-ben-mark') }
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
    const { grip } = this
    let moving = false
    const approach = (value: number, to: number) => {
      if (value === to) return value
      moving = true
      const next = value + (to - value) * (instant ? 1 : Math.min(1, dt * 11))
      return Math.abs(to - next) < 0.01 ? to : next
    }
    this.lines.forEach((line, i) => {
      const middle = this.place.first + this.place.line * (i + 0.5)
      line.split = approach(line.split, line.share ? 1 : 0)
      line.aside = approach(line.aside, grip && Math.abs(middle - grip.v) < 38 ? 1 : 0)
    })
    if (grip && Math.abs(grip.x - this.gripX) > 0.5 && this.lines.some((line) => line.aside)) {
      this.gripX = grip.x
      moving = true
    }
    this.dirty ||= moving
    return moving
  }

  /** Prints the whole sheet. `seamAt` tells where the tear runs at a height, or will run. */
  print(seamAt: (v: number) => number) {
    const { context: c, place, colors, ratio } = this
    const { width, height, first, line, sums } = place
    const side = Math.max(16, width * 0.06)
    const size = Math.min(17, Math.max(14, width * 0.049))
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
    write(bill.place, side, 38, `400 ${size - 2}px ${face}`, 'left', 1, colors.soft)
    write(money(sum), width - side, 38, `400 ${size - 2}px ${face}`, 'right', 1, colors.soft)

    bill.dishes.forEach((dish, i) => {
      const { split, shown, aside } = this.lines[i]
      // One after the other, so the two never lie on top of each other.
      const [whole, parts] = [1 - 2 * split, 2 * split - 1]
      const y = first + line * (i + 0.5)
      // The seam runs at a slant: text keeps clear of the closest point beside its own line.
      const beside = [-0.5, 0, 0.5].map((k) => seamAt(y + size * k))
      const plain = `500 ${size}px ${face}`
      write(dish.name, side, y, plain, 'left', whole)
      write(money(dish.cents).slice(1), width - side, y, plain, 'right', whole)
      if (parts <= 0 || !shown) return
      const half = shown === 'half' && totals([dish], ['half'])
      const name = half ? `½ ${dish.name}` : dish.name
      const strip = (from: number, to: number, cents: number) => {
        const price = money(cents).slice(1)
        c.font = plain
        const wanted = c.measureText(name).width + c.measureText(price).width
        // On a narrow strip the line is set smaller, and a name that is still too long is cut short.
        const small = Math.max(12, Math.min(size, Math.floor((2 * size * (to - from - 8)) / wanted) / 2))
        const font = `500 ${small}px ${face}`
        let label = name
        if (small === 12) {
          c.font = font
          const room = to - from - 5 - c.measureText(price).width
          for (let cut = name.length - 1; cut > 0 && c.measureText(label).width > room; cut--) label = `${name.slice(0, cut).trimEnd()}…`
        }
        write(label, from, y, font, 'left', parts)
        write(price, to, y, font, 'right', parts)
      }
      const [left, right] = [Math.min(...beside) - 11, Math.max(...beside) + 11]
      if (shown !== 'ben') strip(side, left + Math.min(0, this.gripX - 34 - left) * aside, half ? half.you : dish.cents)
      if (shown !== 'you') strip(right + Math.max(0, this.gripX + 34 - right) * aside, width - side, half ? half.ben : dish.cents)
    })

    // Each strip ends in its own sum, on that person's colour.
    const seam = seamAt(sums + 30)
    const { you, ben } = totals(bill.dishes, this.shares)
    c.fillStyle = colors.you
    c.fillRect(0, sums, seam, height - sums)
    c.fillStyle = colors.ben
    c.fillRect(seam, sums, width - seam, height - sums)
    const big = `700 ${Math.min(27, width * 0.082)}px ${face}`
    const small = `600 ${size - 1}px ${face}`
    write('You', side, sums + 22, small, 'left', 1)
    write(money(you), side, sums + 48, big, 'left', 1)
    write('Ben', width - side, sums + 22, small, 'right', 1)
    write(money(ben), width - side, sums + 48, big, 'right', 1)
  }
}
