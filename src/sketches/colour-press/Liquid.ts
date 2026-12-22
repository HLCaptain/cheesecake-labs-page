import { program, readColor, target, type Color } from '../../stage/gl'
import { paint } from './paint'
import { blur, field, full, mask, page } from './shaders'

const wells = 14
const seconds = 1.7
const ease = (k: number) => { const x = Math.max(0, Math.min(1, k)); return x * x * (3 - 2 * x) }

interface Well { x: number; y: number; start: number; end: number; area: number }

/** The page's colours, and the liquid that brings new ones in. It moves on a press only. */
export class Liquid {
  readonly canvas = document.createElement('canvas')
  private sheet = document.createElement('canvas')
  private gl
  private programs
  private low
  private olds
  private bodies
  private words: WebGLTexture
  private colors: Color[] = []
  private shade: Color = [0, 0, 0]
  private shine = 0.5
  private width = 0
  private height = 0
  private ratio = 1
  private frame = 0
  private last = 0
  private time = 20
  private run = 1
  private plan: Well[] = []
  private waves = new Float32Array(20)
  private data = new Float32Array(wells * 4)
  private odd = false
  private gone = false
  private idle = 0
  /** The picture of the words no longer matches the page. */
  private stale = true
  private calm = matchMedia('(prefers-reduced-motion: reduce)').matches
  private sizes: ResizeObserver
  private theme: MutationObserver

  constructor(private root: HTMLElement, host: HTMLElement, private content: HTMLElement) {
    host.append(this.canvas)
    const gl = this.canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance' })
    if (!gl) throw new Error('no WebGL 2')
    this.gl = gl
    this.programs = { field: program(gl, full, field), mask: program(gl, full, mask), blur: program(gl, full, blur), page: program(gl, full, page) }
    this.low = target(gl)
    this.bodies = [target(gl), target(gl)]
    this.olds = [target(gl), target(gl)]
    for (const old of this.olds) { gl.bindTexture(gl.TEXTURE_2D, old.texture); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR) }
    this.words = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, this.words)
    for (const [name, value] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, name, value)
    gl.bindVertexArray(gl.createVertexArray())
    this.recolor()
    this.sizes = new ResizeObserver(() => this.resize())
    this.sizes.observe(host)
    this.theme = new MutationObserver(() => { this.recolor(); this.prepare(); this.wake() })
    this.theme.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
    document.addEventListener('visibilitychange', this.wake)
  }

  /** Pictures the words ahead of time, so that a press has half the work. */
  private prepare() {
    this.stale = true
    clearTimeout(this.idle)
    this.idle = window.setTimeout(() => { if (this.run === 1 && !this.calm && this.width) this.upload() }, 400)
  }

  private recolor() {
    this.colors = ['--f1', '--f2', '--f3', '--f4', '--ground'].map((name) => readColor(this.root, name))
    this.shade = readColor(this.root, '--shade')
    this.shine = Number(getComputedStyle(this.root).getPropertyValue('--shine'))
  }

  private resize() {
    const box = this.canvas.parentElement!.getBoundingClientRect()
    this.ratio = Math.min(devicePixelRatio || 1, 2)
    this.width = box.width; this.height = box.height
    this.canvas.width = Math.round(box.width * this.ratio); this.canvas.height = Math.round(box.height * this.ratio)
    this.low.resize(box.width / 5, box.height / 5)
    for (const body of this.bodies) body.resize(box.width / 3, box.height / 3)
    for (const old of this.olds) old.resize(this.canvas.width, this.canvas.height)
    this.finish()
    this.prepare()
    this.wake()
  }

  private finish() {
    this.run = 1
    this.content.style.opacity = ''
  }

  private upload() {
    this.stale = false
    paint(this.content, this.sheet, this.ratio)
    const { gl } = this
    gl.bindTexture(gl.TEXTURE_2D, this.words)
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.sheet)
  }

  /** Keeps a picture of the page as it is, lets `change` give it its new state, and pours that in at the point pressed. */
  press(x: number, y: number, change: () => void) {
    if (this.calm || !this.width) { change(); this.recolor(); this.wake(); return }
    const { gl } = this
    if (this.run === 1 && this.stale) this.upload()
    const next = this.olds[1]
    this.draw(next, true)
    this.olds.reverse()
    gl.bindTexture(gl.TEXTURE_2D, next.texture)
    gl.generateMipmap(gl.TEXTURE_2D)
    change()
    this.recolor()
    this.upload()
    this.content.style.opacity = '0'
    this.pour(x, y)
    this.run = 0
    navigator.vibrate?.(12)
    this.wake()
  }

  private pour(x: number, y: number) {
    const { width, height } = this
    const reach = Math.hypot(Math.max(x, width - x), Math.max(y, height - y)) + 90
    const scale = Math.max(1, Math.min(width, height) / 500)
    ;[330, 230, 160, 110, 76].forEach((length, i) => {
      const angle = Math.random() * 7
      this.waves.set([Math.cos(angle), Math.sin(angle), (2 * Math.PI) / (length * scale), Math.random() * 7], i * 4)
    })
    const turn = Math.random() * 7
    this.plan = Array.from({ length: wells }, (_, i) => {
      const start = i ? 0.03 + (i / wells) * 0.4 : 0
      // Each new spring opens near the edge of what is already there, and leans to where most page is left.
      const now = i ? reach * 0.79 * start : 0
      const angle = turn + i * 2.4
      const lean = start * 0.5
      return {
        x: Math.max(0, Math.min(width, x + Math.cos(angle) * now * 0.9 + (width / 2 - x) * lean)),
        y: Math.max(0, Math.min(height, y + Math.sin(angle) * now * 0.9 + (height / 2 - y) * lean)),
        start, end: 0.8, area: reach * reach * (i ? 0.05 + 0.011 * i : 0.4),
      }
    })
  }

  wake = () => { if (!this.frame && !this.gone && !document.hidden) { this.last = 0; this.frame = requestAnimationFrame(this.tick) } }

  private tick = (now: number) => {
    this.frame = 0
    if (document.hidden || this.gone) return
    const dt = this.last ? Math.min((now - this.last) / 1000, 0.034) : 1 / 60
    this.last = now
    if (!this.calm) this.time += dt
    const moving = this.run < 1
    if (moving) { this.run = Math.min(1, this.run + dt / seconds); if (this.run === 1) this.finish() }
    this.odd = !this.odd
    if (moving || this.odd || this.calm) this.draw(null, false)
    if (!this.calm) this.frame = requestAnimationFrame(this.tick)
  }

  private draw(into: ReturnType<typeof target> | null, whole: boolean) {
    const { gl, programs, width, height, run, data } = this
    if (!width) return
    const running = run < 1
    const stir = ease(run / 0.55)
    const show = (goal: { bind(): void }) => { goal.bind(); gl.drawArrays(gl.TRIANGLES, 0, 3) }
    const use = (unit: number, texture: WebGLTexture) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, texture) }
    gl.activeTexture(gl.TEXTURE0)
    programs.field.use()
    gl.uniform2f(programs.field.uniform('size'), width, height)
    gl.uniform1f(programs.field.uniform('time'), this.time)
    ;['a', 'b', 'c', 'd', 'ground'].forEach((name, i) => gl.uniform3fv(programs.field.uniform(name), this.colors[i]))
    show(this.low)
    if (running) {
      this.plan.forEach(({ x, y, start, end, area }, i) => {
        const k = (run - start) / (end - start)
        data.set([x, y, k > 0 ? area * Math.min(1, k) ** 2 : 0, 0], i * 4)
      })
      programs.mask.use()
      gl.uniform2f(programs.mask.uniform('size'), width, height)
      gl.uniform4fv(programs.mask.uniform('wells'), data)
      gl.uniform4fv(programs.mask.uniform('waves'), this.waves)
      gl.uniform1f(programs.mask.uniform('stir'), stir)
      show(this.bodies[0])
      programs.blur.use()
      for (const [from, to, sx, sy] of [[0, 1, 1, 0], [1, 0, 0, 1]]) {
        gl.bindTexture(gl.TEXTURE_2D, this.bodies[from].texture)
        gl.uniform2f(programs.blur.uniform('stride'), (sx * 3.2) / width, (sy * 3.2) / height)
        show(this.bodies[to])
      }
    }
    const last = programs.page
    last.use()
    use(0, this.olds[0].texture); use(1, this.low.texture); use(2, this.words); use(3, this.bodies[0].texture)
    ;['old', 'field', 'words', 'body'].forEach((name, i) => gl.uniform1i(last.uniform(name), i))
    gl.uniform2f(last.uniform('size'), width, height)
    gl.uniform1f(last.uniform('running'), running ? 1 : whole ? -1 : 0)
    gl.uniform4fv(last.uniform('wells'), data)
    gl.uniform4fv(last.uniform('waves'), this.waves)
    gl.uniform1f(last.uniform('stir'), stir)
    gl.uniform1f(last.uniform('settling'), 1 - ease((run - 0.12) / 0.83))
    gl.uniform3fv(last.uniform('shade'), this.shade)
    gl.uniform1f(last.uniform('shine'), this.shine)
    show(into ?? { bind: () => { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, this.canvas.width, this.canvas.height) } })
    gl.activeTexture(gl.TEXTURE0)
  }

  dispose() {
    if (this.gone) return
    this.gone = true
    cancelAnimationFrame(this.frame)
    clearTimeout(this.idle)
    this.content.style.opacity = ''
    this.sizes.disconnect(); this.theme.disconnect()
    document.removeEventListener('visibilitychange', this.wake)
    this.canvas.remove()
    this.gl.getExtension('WEBGL_lose_context')?.loseContext()
  }
}
