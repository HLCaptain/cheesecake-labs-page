import { grainAlpha, greys, linear, mix, palettes, seamLight, smooth, toByte, type Lab, type Palette, type Theme } from '../palette'

/**
 * The two fields of colour. Each is computed on a small grid and stretched by the browser: a
 * gradient this soft keeps its look at 56 to 96 columns, and a frame stays a few thousand pixels.
 */
class Grid {
  cols = 0
  rows = 0
  private canvas: HTMLCanvasElement
  private context: CanvasRenderingContext2D | null
  private image: ImageData | null = null

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas
    this.context = canvas.getContext('2d', { alpha: false })
  }

  size(cols: number, rows: number) {
    if (!this.context || (cols === this.cols && rows === this.rows)) return
    this.cols = this.canvas.width = cols
    this.rows = this.canvas.height = rows
    this.image = this.context.createImageData(cols, rows)
  }

  paint(colorAt: (x: number, row: number) => Lab, startRow?: (row: number) => void) {
    if (!this.context || !this.image) return
    const { data } = this.image
    let at = 0
    for (let row = 0; row < this.rows; row++) {
      startRow?.(row)
      for (let col = 0; col < this.cols; col++) {
        const color = linear(colorAt((col + 0.5) / this.cols, row))
        for (const channel of color) data[at++] = toByte(channel)
        data[at++] = 255
      }
    }
    this.context.putImageData(this.image, 0, 0)
  }
}

const between = (x: number, low: number, high: number) => Math.min(Math.max(x, low), high)

/** The front between two apps leans about 10 degrees: px across per px down. */
export const slope = 0.17
/** The lights travel 26 % of a screen per app, so the next app's own light waits at the right edge. */
const parallax = 0.26

export interface StageFrame {
  theme: Theme
  /** Where the dial is, and the same held between its ends. */
  position: number
  held: number
  /** Stops of the dial in this view. */
  stops: number
  clock: number
  /** Where the front between two stops crosses the pivot's height, 0 to 1 of the width. */
  front: (stop: number) => number
  /** The height the front leans about, px, and how wide the change of colour is. */
  pivot: number
  blend: number
}

/** The stage's field: the light of the app the dial is on, or one band of every app's light. */
export class StageField {
  private grid: Grid
  private width = 1
  private height = 1
  /** The lights live in the first screen's height; below it a taller head shows the ground colour. */
  private lit = 1
  private aspect = [1, 1]

  constructor(canvas: HTMLCanvasElement) {
    this.grid = new Grid(canvas)
  }

  size(width: number, height: number, lit: number) {
    Object.assign(this, { width, height, lit })
    const cols = width >= 900 ? 96 : 56
    this.grid.size(cols, between(Math.round((cols * height) / width), 24, 150))
    const longer = Math.max(width, lit)
    this.aspect = [width / longer, lit / longer]
  }

  private sample({ base, lights }: Palette, x: number, y: number, skip = -1): Lab {
    let weight = 1
    let [L, a, b] = base
    for (let j = 0; j < 4; j++) {
      if (j === skip) continue
      const light = lights[j]
      const dx = (x - light.x) * this.aspect[0]
      const dy = (y - light.y) * this.aspect[1]
      const g = light.weight * Math.exp(-(dx * dx + dy * dy) / (light.r * light.r))
      weight += g
      L += g * light.color[0]
      a += g * light.color[1]
      b += g * light.color[2]
    }
    return [L / weight, a / weight, b / weight]
  }

  private drift(palette: Palette, clock: number, place: (homeX: number) => number, size = 1) {
    for (const light of palette.lights) {
      const angle = clock * light.speed + light.phase
      light.x = place(light.homeX) + 0.07 * Math.cos(angle)
      light.y = light.homeY + 0.05 * Math.sin(angle)
      light.r = light.radius * size * (1 + 0.08 * Math.sin(angle * 0.7))
    }
  }

  draw({ theme, position, held, stops, clock, front, pivot, blend }: StageFrame) {
    const all = palettes[theme]
    const stop = Math.min(Math.floor(held), stops - 2)
    const first = Math.max(stop - 1, 0)
    const last = Math.min(stop + 1, stops - 2)
    for (let k = first; k <= last + 1; k++) this.drift(all[k], clock, (x) => x - (position - k) * parallax)
    const fronts = Array.from({ length: last - first + 1 }, (_, m) => front(first + m))
    const thin = Math.max(0.022, 2.2 / this.grid.cols)
    const turning = 0.24 * Math.min(1, Math.abs(held - Math.round(held)) * 12)
    let y = 0
    let lean = 0
    this.grid.paint(
      (x) => {
        const across = x + lean
        let at = first // which app this pixel shows, as a number between two apps
        let seam = 0
        for (const f of fronts) {
          const e = across - f
          at += e <= -blend / 2 ? 0 : e >= blend / 2 ? 1 : smooth(0.5 + e / blend)
          if (e > -0.1 && e < 0.1) seam += Math.exp((-e * e) / (thin * thin))
        }
        const k = Math.min(Math.floor(at), stops - 2)
        const f = at - k
        const color = f <= 0 ? this.sample(all[k], x, y) : f >= 1 ? this.sample(all[k + 1], x, y) : mix(this.sample(all[k], x, y), this.sample(all[k + 1], x, y), f)
        if (seam <= 0.01 || !turning) return color
        const g = turning * Math.min(seam, 1) // the front itself: a thin line of light
        return [color[0] + (seamLight[theme] - color[0]) * g, color[1] * (1 - g * 0.6), color[2] * (1 - g * 0.6)]
      },
      (row) => {
        const part = (row + 0.5) / this.grid.rows
        y = (part * this.height) / this.lit
        lean = ((part * this.height - pivot) * slope) / this.width
      },
    )
  }

  /** Behind the head of a page that belongs to no app: every app's light, oldest on the left. Grey where there is no page. */
  drawBand(theme: Theme, clock: number, shift: number, grey = false) {
    const all = grey ? [greys[theme]] : palettes[theme].slice(0, -1)
    const count = all.length
    all.forEach((palette, k) => this.drift(palette, clock, (x) => (grey ? x : (k + 0.5) / count + shift + ((x - 0.6) * 1.3) / count), grey ? 1 : 0.62))
    let y = 0
    let lean = 0
    this.grid.paint(
      (x) => {
        let at = 0
        for (let k = 1; k < count; k++) at += smooth(0.5 + (x + lean - k / count - shift) / 0.3)
        const k = Math.min(Math.floor(at), Math.max(count - 2, 0))
        const color = this.sample(all[k], x, y, 2)
        return at > k ? mix(color, this.sample(all[k + 1], x, y, 2), at - k) : color
      },
      (row) => {
        y = (row + 0.5) / this.grid.rows
        lean = ((y * this.height - 300) * slope) / this.width
      },
    )
  }
}

/** How far the statement's field reaches under the stage below it, px. */
export const underlap = 160

/**
 * The field behind the statement: a soft light behind the words, a strong one at the right edge,
 * and the app's colour rising from the foot as the page scrolls toward the dial.
 */
export class TopField {
  private grid: Grid
  private wide = false
  private reach = 1
  private aspect = [1, 1]

  constructor(canvas: HTMLCanvasElement) {
    this.grid = new Grid(canvas)
  }

  size(width: number, height: number) {
    this.wide = width >= 900
    this.reach = (height + underlap) / height
    const cols = this.wide ? 48 : 28
    this.grid.size(cols, between(Math.round((cols * (height + underlap)) / width), 16, 120))
    const longer = Math.max(width, height)
    this.aspect = [width / longer, height / longer]
  }

  /** `scrolled` is how much of the statement has left the screen, 0 to 1. */
  draw(theme: Theme, held: number, clock: number, scrolled: number) {
    const { wide, aspect } = this
    const all = palettes[theme]
    const stop = Math.min(Math.floor(held), all.length - 2)
    const [from, to, f] = [all[stop], all[stop + 1], smooth(held - stop)]
    const ground = mix(from.base, to.base, f)
    const behind = mix(from.lights[1].color, to.lights[1].color, f)
    const beside = mix(from.lights[0].color, to.lights[0].color, f)
    const rising = theme === 'dark' ? behind : mix(from.glow, to.glow, f)
    const x1 = (wide ? 0.6 : 0.55) + 0.05 * Math.cos(clock * 0.16)
    const y1 = 0.5 + 0.03 * Math.sin(clock * 0.16)
    const q1 = 1 / ((wide ? 0.34 : 0.3) * (1 + 0.06 * Math.sin(clock * 0.11))) ** 2
    const x2 = (wide ? 0.98 : 1.03) + 0.03 * Math.cos(clock * 0.19 + 2)
    const y2 = 0.44 + 0.04 * Math.sin(clock * 0.19 + 2)
    const q2 = 1 / (wide ? 0.38 : 0.2) ** 2
    const height = 0.14 + 0.5 * scrolled
    let y = 0
    let g3 = 0
    this.grid.paint(
      (x) => {
        const near = (cx: number, cy: number) => ((x - cx) * aspect[0]) ** 2 + ((y - cy) * aspect[1]) ** 2
        const g1 = 1.3 * Math.exp(-near(x1, y1) * q1)
        const g2 = (wide ? 2.6 : 1.8) * Math.exp(-near(x2, y2) * q2)
        const channel = (i: 0 | 1 | 2) => (ground[i] + g1 * behind[i] + g2 * beside[i] + g3 * rising[i]) / (1 + g1 + g2 + g3)
        return [channel(0), channel(1), channel(2)]
      },
      (row) => {
        y = ((row + 0.5) / this.grid.rows) * this.reach
        g3 = (1.2 + 3 * scrolled) * smooth((y - 1 + height) / height)
      },
    )
  }
}

/** One tile of faint device-pixel grain over the stretched fields: it breaks the 8-bit steps of a gradient this slow. */
export function setGrain(theme: Theme) {
  const tile = document.createElement('canvas')
  const context = tile.getContext('2d')
  if (!context) return
  tile.width = tile.height = 128
  const image = context.createImageData(128, 128)
  let seed = 7 // fixed, so the grain never changes
  for (let i = 0; i < image.data.length; i += 4) {
    seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff
    image.data.fill(seed & 0x10000 ? 255 : 0, i, i + 3)
    image.data[i + 3] = grainAlpha[theme][(seed >> 20) & 1]
  }
  context.putImageData(image, 0, 0)
  const { style } = document.documentElement
  style.setProperty('--grain', `url(${tile.toDataURL()})`)
  style.setProperty('--grain-size', `${128 / Math.max(1, Math.round(devicePixelRatio || 1))}px`)
}
