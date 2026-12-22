import { program, readColor, target, type Color } from '../../stage/gl'
import { count, place, progress, soft, stride, type JobId } from './jobs'
import { barFragment, barVertex, copy, field, full } from './shaders'

const names = ['ground', 'face', 'pip', 'one', 'one-top', 'two', 'two-top', 'calm', 'calm-top', 'habit', 'habit-top', 'found', 'found-top', 'placed', 'placed-top', 'back', 'back-top', 'back-2', 'back-2-top',
  ...[1, 2, 3, 4].flatMap((n) => [`noise-${n}`, `noise-${n}-top`]), ...['split', 'quiet', 'word', 'card'].flatMap((job) => [1, 2, 3, 4].map((n) => `${job}-${n}`))]

/** Draws the light and keeps the hold: it fills while held, runs back when let go early, and stays once full. */
export class Band {
  readonly canvas = document.createElement('canvas')
  private gl
  private programs
  private low
  private buffer
  private colors: Record<string, Color> = {}
  private fields: Color[] = []
  private bars = new Float32Array(count * stride)
  private from = new Float32Array(count * stride)
  private size = [0, 0, 0, 0]
  private frame = 0
  private last = 0
  private time = 12
  private passing = 1
  private held = false
  private hold = 0
  private flash = 0
  private since = 0
  private press = 0.5
  private calm = matchMedia('(prefers-reduced-motion: reduce)').matches
  private strength = 0.5
  private watch: MutationObserver
  private sizes: ResizeObserver
  private gone = false
  job: JobId = 'split'

  constructor(private host: HTMLElement, private zone: HTMLElement, private done: (is: boolean) => void) {
    host.append(this.canvas)
    const gl = this.canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance' })
    if (!gl) throw new Error('no WebGL 2')
    this.gl = gl
    this.programs = { field: program(gl, full, field), copy: program(gl, full, copy), bar: program(gl, barVertex, barFragment) }
    this.low = target(gl)
    this.buffer = gl.createBuffer()
    gl.bindVertexArray(gl.createVertexArray())
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer)
    gl.bufferData(gl.ARRAY_BUFFER, this.bars.byteLength, gl.DYNAMIC_DRAW)
    for (let i = 0; i < 5; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, stride * 4, i * 16); gl.vertexAttribDivisor(i, 1) }
    this.recolor()
    this.fields = this.goal()
    if (this.calm) this.hold = 1
    this.watch = new MutationObserver(() => { this.recolor(); this.wake() })
    this.watch.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
    this.sizes = new ResizeObserver(() => this.resize())
    this.sizes.observe(host); this.sizes.observe(zone)
    document.addEventListener('visibilitychange', this.wake)
  }

  private recolor() {
    for (const name of names) this.colors[name] = readColor(this.canvas, `--${name}`)
    this.strength = Number(getComputedStyle(this.canvas).getPropertyValue('--halo'))
  }

  private goal() { return [1, 2, 3, 4].map((n) => this.colors[`${this.job}-${n}`]) }

  private resize() {
    const box = this.host.getBoundingClientRect(), zone = this.zone.getBoundingClientRect()
    const ratio = Math.min(devicePixelRatio || 1, 2)
    this.canvas.width = Math.round(box.width * ratio); this.canvas.height = Math.round(box.height * ratio)
    this.low.resize(box.width / 5, box.height / 5)
    this.size = [box.width, box.height, zone.top - box.top + zone.height / 2, zone.height / 2]
    this.wake()
  }

  to(job: JobId) {
    if (job !== this.job || this.hold) { this.from.set(this.bars); this.passing = this.calm ? 1 : 0 }
    this.job = job
    this.hold = this.calm ? 1 : 0
    this.done(this.calm)
    this.wake()
  }

  start(share: number) { this.press = share; this.held = true; this.wake() }
  stop() { this.held = false }
  get full() { return this.hold === 1 }

  wake = () => { if (!this.frame && !this.gone && !document.hidden) { this.last = 0; this.frame = requestAnimationFrame(this.tick) } }

  private tick = (now: number) => {
    this.frame = 0
    if (document.hidden) return
    const dt = this.last ? Math.min((now - this.last) / 1000, 0.05) : 1 / 60
    this.last = now
    if (!this.calm) this.time += dt
    this.passing = Math.min(1, this.passing + dt / 0.6)
    if (this.hold < 1) {
      if (this.held && this.passing > 0.75) this.hold = Math.min(1, this.hold + dt / 1.25)
      else if (!this.held) this.hold = Math.max(0, this.hold - dt / 0.6)
      if (this.hold === 1) { this.flash = 1; navigator.vibrate?.(20); this.done(true) }
    }
    this.since = this.hold === 1 && !this.calm ? this.since + dt : 0
    this.flash = this.flash < 0.01 ? 0 : this.flash * Math.exp(-dt * 4.5)
    const goal = this.goal()
    this.fields = this.fields.map((color, i) => color.map((v, j) => v + (goal[i][j] - v) * (this.calm ? 1 : Math.min(1, dt * 5))) as Color)
    this.draw()
    if (!this.calm) this.frame = requestAnimationFrame(this.tick)
  }

  private draw() {
    const { gl, programs, size, colors, bars, from } = this
    const [width, height, middle, half] = size
    if (!width) return
    const bench = { width, middle, half, time: this.time, since: this.since, color: (name: string) => colors[name] }
    for (let i = 0; i < count; i++) place(this.job, i, progress(this.job, i, this.hold, this.press), bench, bars)
    if (this.passing < 1) for (let i = 0; i < count; i++) {
      const k = soft(Math.max(0, Math.min(1, this.passing * 1.6 - (i / count) * 0.6)))
      for (let j = i * stride; j < (i + 1) * stride; j++) bars[j] = from[j] + (bars[j] - from[j]) * k
    }
    gl.disable(gl.BLEND)
    this.low.bind()
    programs.field.use()
    gl.uniform2f(programs.field.uniform('size'), width, height)
    gl.uniform1f(programs.field.uniform('time'), this.time)
    ;['a', 'b', 'c', 'd'].forEach((name, i) => gl.uniform3fv(programs.field.uniform(name), this.fields[i]))
    gl.uniform3fv(programs.field.uniform('ground'), colors.ground)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    gl.viewport(0, 0, this.canvas.width, this.canvas.height)
    programs.copy.use()
    gl.bindTexture(gl.TEXTURE_2D, this.low.texture)
    gl.drawArrays(gl.TRIANGLES, 0, 3)

    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, bars)
    const bar = programs.bar
    bar.use()
    gl.uniform2f(bar.uniform('size'), width, height)
    gl.uniform3fv(bar.uniform('face'), colors.face)
    gl.uniform3fv(bar.uniform('pip'), colors.pip)
    gl.uniform1f(bar.uniform('flash'), this.flash)
    gl.uniform1f(bar.uniform('strength'), this.strength)
    const reach = 15 + this.flash * 14
    for (const halo of [1, 0]) {
      gl.uniform1f(bar.uniform('halo'), halo)
      gl.uniform1f(bar.uniform('reach'), reach)
      gl.uniform1f(bar.uniform('pad'), halo ? reach * 4 : 1.5)
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count)
    }
  }

  dispose() {
    if (this.gone) return
    this.gone = true
    cancelAnimationFrame(this.frame)
    this.watch.disconnect(); this.sizes.disconnect()
    document.removeEventListener('visibilitychange', this.wake)
    this.canvas.remove()
    this.gl.getExtension('WEBGL_lose_context')?.loseContext()
  }
}
