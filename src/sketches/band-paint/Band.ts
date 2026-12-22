import { program, readColor, type Color, type Program } from '../../stage/gl'
import { bandFragment, bandVertex } from './shader'
import { Spring, type Week } from './weeks'

export interface Frame {
  /** Where each week begins, in CSS pixels, and where the last one ends. */
  bounds: Float32Array
  top: number
  bottom: number
  /** How far each week's object should be out of the paint, 0..1. */
  rise(index: number, width: number): number
  /** The wet front is being dragged this far into the bare surface, around this height. */
  reach?: number
  reachY?: number
  /** Room above the object for its name, in CSS pixels. */
  head: number
  /** The width of one week when it is open; the paint's pattern is drawn at this size. */
  unit: number
}

const samples = 1024
const rows = 5

/** Tileable smooth noise: two broad channels, one with more detail, one like bristles. */
function noiseData(side: number) {
  let state = 7
  const random = () => ((state = (state * 16807) % 2147483647) / 2147483647)
  const layer = (cells: number) => {
    const angles = Float32Array.from({ length: cells * cells }, () => random() * Math.PI * 2)
    return (x: number, y: number) => {
      const cx = (x / side) * cells, cy = (y / side) * cells, x0 = Math.floor(cx), y0 = Math.floor(cy), fx = cx - x0, fy = cy - y0
      const corner = (dx: number, dy: number) => {
        const angle = angles[((y0 + dy) % cells) * cells + ((x0 + dx) % cells)]
        return Math.cos(angle) * (fx - dx) + Math.sin(angle) * (fy - dy)
      }
      const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fy * fy * fy * (fy * (fy * 6 - 15) + 10)
      const above = corner(0, 0) + (corner(1, 0) - corner(0, 0)) * u, under = corner(0, 1) + (corner(1, 1) - corner(0, 1)) * u
      return (above + (under - above) * v) * 1.5
    }
  }
  const [r, g, b, a, a2] = [layer(8), layer(8), layer(8), layer(32), layer(64)]
  const data = new Float32Array(side * side * 4)
  for (let y = 0; y < side; y++) for (let x = 0; x < side; x++) data.set([r(x, y), g(x, y), b(x, y), a(x, y) * 0.7 + a2(x, y) * 0.5], (y * side + x) * 4)
  return data
}

/** Letters as distances to their outline, so they stay sharp at every size. */
function glyphData(side: number) {
  const letters = 'TIGERLA7K'
  const canvas = document.createElement('canvas')
  canvas.width = side * letters.length
  canvas.height = side
  const pen = canvas.getContext('2d', { willReadFrequently: true })!
  pen.font = `700 ${side * 0.92}px "Lexend Deca Variable"`
  pen.textAlign = 'center'
  pen.textBaseline = 'alphabetic'
  ;[...letters].forEach((letter, i) => pen.fillText(letter, side * (i + 0.5), side * 0.83))
  const { data } = pen.getImageData(0, 0, canvas.width, side)
  const reach = 14, field = new Uint8Array(canvas.width * side)
  const solid = (x: number, y: number) => x >= 0 && y >= 0 && x < canvas.width && y < side && data[(y * canvas.width + x) * 4 + 3] > 127
  for (let y = 0; y < side; y++) for (let x = 0; x < canvas.width; x++) {
    const here = solid(x, y)
    let best = reach
    for (let dy = -reach; dy <= reach; dy++) for (let dx = -reach; dx <= reach; dx++)
      if (solid(x + dx, y + dy) !== here) { const far = Math.hypot(dx, dy) - 0.5; if (far < best) best = far }
    // One step of the byte is 1/255 of a letter's width.
    field[y * canvas.width + x] = Math.round(Math.max(0, Math.min(1, 0.5 + ((here ? best : -best) / side) * 2)) * 255)
  }
  return { field, width: canvas.width }
}

/** Draws the band. It knows weeks and pixels, not thumbs: a sketch gives it a frame, whenever it wants one. */
export class Band {
  readonly canvas = document.createElement('canvas')
  private readonly gl: WebGL2RenderingContext
  private readonly shader: Program
  private readonly textures: Record<'noise' | 'columns' | 'weeks' | 'glyphs', WebGLTexture>
  private readonly columns = new Float32Array(samples)
  private readonly data: Float32Array
  private readonly rises: Spring[]
  private readonly doings: Spring[]
  private colors: Record<string, Color> = {}
  private night = 0
  private width = 0
  private height = 0
  private ratio = 1
  private sharpest = 2
  private late = 0
  private frame = 0
  private last = 0
  private time = 12
  private visible = false
  private even = false
  private readonly cleanup: (() => void)[] = []
  calm: boolean

  /** `step` advances the sketch and says what to draw; `busy` keeps full speed, otherwise only the wet paint moves. */
  constructor(private readonly host: HTMLElement, private readonly weeks: Week[], private readonly step: (dt: number, width: number, height: number) => Frame & { busy: boolean }) {
    host.prepend(this.canvas)
    const gl = this.canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: 'high-performance' })
    if (!gl) throw new Error('no WebGL 2')
    this.gl = gl
    this.shader = program(gl, bandVertex, bandFragment)
    this.data = new Float32Array(weeks.length * rows * 4)
    this.rises = weeks.map(() => new Spring(0, 120, 11))
    this.doings = weeks.map(() => new Spring(0, 26, 9))
    const make = (repeat: boolean, filter: number, small = filter) => {
      const texture = gl.createTexture()
      gl.bindTexture(gl.TEXTURE_2D, texture)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, small)
      for (const axis of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, axis, repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE)
      return texture
    }
    const noise = make(true, gl.LINEAR, gl.LINEAR_MIPMAP_LINEAR)
    // Smaller copies are made here: phones may refuse to make them for this kind of texture.
    for (let side = 256, level = 0, data = noiseData(side); side >= 1; side /= 2, level++) {
      gl.texImage2D(gl.TEXTURE_2D, level, gl.RGBA16F, side, side, 0, gl.RGBA, gl.FLOAT, data)
      const half = side / 2, small = new Float32Array(half * half * 4)
      if (half >= 1) for (let i = 0; i < small.length; i++) {
        const channel = i % 4, cell = (i - channel) / 4, x = (cell % half) * 2, y = Math.floor(cell / half) * 2
        const at = (dx: number, dy: number) => data[((y + dy) * side + x + dx) * 4 + channel]
        small[i] = (at(0, 0) + at(1, 0) + at(0, 1) + at(1, 1)) / 4
      }
      data = small
    }
    const glyphs = make(false, gl.LINEAR)
    const letters = glyphData(64)
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, letters.width, 64, 0, gl.RED, gl.UNSIGNED_BYTE, letters.field)
    this.textures = { noise, glyphs, columns: make(false, gl.NEAREST), weeks: make(false, gl.NEAREST) }
    gl.bindVertexArray(gl.createVertexArray())

    const reduced = matchMedia('(prefers-reduced-motion: reduce)')
    this.calm = reduced.matches
    const listen = (source: EventTarget, type: string, run: () => void) => { source.addEventListener(type, run); this.cleanup.push(() => source.removeEventListener(type, run)) }
    listen(reduced, 'change', () => { this.calm = reduced.matches; this.wake() })
    listen(document, 'visibilitychange', () => this.wake())
    const seen = new IntersectionObserver(([entry]) => { this.visible = entry.isIntersecting; this.wake() })
    seen.observe(this.canvas)
    const theme = new MutationObserver(() => { this.recolor(); this.wake() })
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
    const sizes = new ResizeObserver(() => this.resize())
    sizes.observe(host)
    this.cleanup.push(() => seen.disconnect(), () => theme.disconnect(), () => sizes.disconnect())
    this.recolor()
    this.resize()
  }

  private recolor() {
    const read = (name: string) => (this.colors[name] ??= readColor(this.host, `--${name}`))
    this.colors = {}
    this.night = document.documentElement.dataset.theme === 'dark' ? 1 : 0
    for (const name of ['ink', 'paper', 'yes', 'near', 'off', 'you', 'ben', 'hush']) read(`band-${name}`)
    const n = this.weeks.length
    this.weeks.forEach((week, i) => ['a', 'b', 'c'].forEach((letter, row) => this.data.set(read(`paint-${week.paint}-${letter}`), ((row + 1) * n + i) * 4)))
  }

  private resize() {
    const { width, height } = this.host.getBoundingClientRect()
    this.width = width
    this.height = height
    this.ratio = Math.min(devicePixelRatio || 1, this.sharpest)
    this.canvas.width = Math.round(width * this.ratio)
    this.canvas.height = Math.round(height * this.ratio)
    // Now, not in the next frame: a resized canvas is empty until it is drawn.
    if (width) this.draw(this.step(0, width, height), 0)
    this.wake()
  }

  wake() {
    if (this.frame || !this.visible || document.hidden || !this.width) return
    this.last = 0
    this.frame = requestAnimationFrame(this.tick)
  }

  private readonly tick = (now: number) => {
    this.frame = 0
    if (!this.visible || document.hidden) return
    const gap = this.last ? now - this.last : 0
    const dt = gap ? Math.min(gap / 1000, 0.04) : 1 / 60
    this.last = now
    if (gap > 24 && gap < 400) this.late++
    else if (this.late > 0) this.late -= 0.5
    if (this.late > 10 && this.ratio > 1) {
      this.late = 0
      this.sharpest = Math.max(1, this.ratio - 0.5)
      this.resize()
    }
    if (!this.calm) this.time += dt
    const next = this.step(dt, this.width, this.height)
    const moving = this.settle(next, dt) || next.busy
    // The wet paint alone is slow: half the frames are enough. Off screen it needs none.
    const wet = !this.calm && next.bounds[this.weeks.length - 1] < this.width
    this.even = !this.even
    if (moving || (wet && this.even)) this.draw(next, dt)
    if (moving || wet) this.frame = requestAnimationFrame(this.tick)
    else this.draw(next, dt)
  }

  private settle({ bounds, rise }: Frame, dt: number) {
    let moving = false
    this.weeks.forEach((week, i) => {
      if (week.kind < 0) return
      const goal = rise(i, bounds[i + 1] - bounds[i])
      if (this.rises[i].step(goal, dt, this.calm)) moving = true
      // What the object does begins once it is out, and is undone when it sinks.
      if (this.doings[i].step(this.rises[i].at > 0.8 && goal > 0.8 ? 1 : 0, dt, this.calm)) moving = true
    })
    return moving
  }

  private draw(next: Frame, dt: number) {
    const { gl, shader, weeks, data, columns } = this
    const { bounds, top, bottom, head, unit, reach = 0, reachY = 0 } = next
    const n = weeks.length
    if (!dt) this.settle(next, 0)
    for (let k = 0, i = -1; k < samples; k++) {
      const x = (k / (samples - 1)) * this.width
      while (i < n && x >= bounds[Math.min(i + 1, n)] && i + 1 <= n) i++
      columns[k] = i < 0 ? (x - bounds[0]) / unit : i >= n ? n + (x - bounds[n]) / unit : i + (x - bounds[i]) / Math.max(0.001, bounds[i + 1] - bounds[i])
    }
    weeks.forEach((week, i) => {
      const wide = bounds[i + 1] - bounds[i], room = bottom - top - head
      const scale = Math.min(wide * 0.84, room * (week.kind === 1 ? 1.32 : 0.93), 380)
      data.set([bounds[i] + wide / 2, wide, this.rises[i].at, week.kind], i * 4)
      data.set([scale, top + head + room * 0.47, Math.max(0, Math.min(1, this.doings[i].at)), 0], (4 * n + i) * 4)
    })
    gl.viewport(0, 0, this.canvas.width, this.canvas.height)
    shader.use()
    ;(['noise', 'columns', 'weeks', 'glyphs'] as const).forEach((name, unit) => {
      gl.activeTexture(gl.TEXTURE0 + unit)
      gl.bindTexture(gl.TEXTURE_2D, this.textures[name])
      gl.uniform1i(shader.uniform(name), unit)
      if (name === 'columns') gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32F, samples, 1, 0, gl.RED, gl.FLOAT, columns)
      if (name === 'weeks') gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, n, rows, 0, gl.RGBA, gl.FLOAT, data)
    })
    gl.uniform2f(shader.uniform('size'), this.width, this.height)
    const numbers = { ratio: this.ratio, time: this.time, top, bottom, start: bounds[0], front: bounds[n], reach, reachY, count: n, unit, night: this.night }
    for (const [name, value] of Object.entries(numbers)) gl.uniform1f(shader.uniform(name), value)
    for (const name of ['ink', 'paper', 'yes', 'near', 'off', 'you', 'ben', 'hush']) gl.uniform3fv(shader.uniform(name), this.colors[`band-${name}`])
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }

  dispose() {
    cancelAnimationFrame(this.frame)
    this.cleanup.forEach((run) => run())
    this.canvas.remove()
    this.gl.getExtension('WEBGL_lose_context')?.loseContext()
  }
}
