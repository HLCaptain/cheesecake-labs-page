import { program, readColor, target, type Color, type GL } from './gl'

/**
 * A transparent canvas over the page's field: whatever object stands on it, and that object's
 * shadow. An act supplies the object; the scene knows nothing about receipts.
 */
export interface Act {
  resize(width: number, height: number, ratio: number): void
  /** Advances by `dt` seconds. Returns false when no more than a breath still moves. */
  step(dt: number, time: number): boolean
  /** Uploads this frame's shape once; both draw calls below use it. */
  prepare(): void
  drawShadow(height: number, scale: number): void
  /** `height` is the picture's height in its own pixels, `scale` how many of those make a CSS pixel. */
  draw(height: number, scale: number): void
  recolor(): void
}

/** After this many quiet seconds nothing is drawn until something happens again. */
const patience = 20

const fullscreen = `
out vec2 uv;
void main() {
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  uv = p;
  gl_Position = vec4(p * 2. - 1., 0., 1.);
}`

/** The longest step the motion stays stable with, in seconds. */
const longestStep = 0.05

const blurShader = `
in vec2 uv; out vec4 color;
uniform sampler2D image; uniform vec2 stride;
void main() {
  float sum = 0., weight = 0.;
  for (int i = -6; i <= 6; i++) {
    float w = exp(-float(i * i) / 14.);
    sum += texture(image, uv + stride * float(i)).r * w; weight += w;
  }
  color = vec4(sum / weight);
}`

// The shadow alone, as a premultiplied tint that darkens whatever field the page has under it.
const composeShader = `
in vec2 uv; out vec4 color;
uniform sampler2D near, far; uniform vec3 shade; uniform float strength; uniform vec2 size;
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
void main() {
  float s = texture(near, uv + vec2(-5., 9.) / size).r * .45 + texture(far, uv + vec2(-16., 34.) / size).r * .8;
  float dark = min(s * strength, .8) * .75;
  dark = max(0., dark + (hash(gl_FragCoord.xy) - .5) / 128. * step(.002, dark));
  color = vec4(shade * dark, dark);
}`

export class Scene {
  readonly gl: GL
  readonly plain: WebGLVertexArrayObject
  private readonly programs
  private readonly shadows
  private colors: Record<string, Color> = {}
  private strength = 0.3
  private act: Act | null = null
  private width = 0
  private height = 0
  private ratio = 1
  private frame = 0
  private last = 0
  /** How long the frame before took, in seconds. */
  private gap = 0
  private time = 40
  private visible = false
  private calm = false
  private skipped = false
  private quiet = 0
  /** Finest picture this device keeps up with; lowered when frames come late. */
  private sharpest = 2
  private late = 0
  private readonly cleanup: (() => void)[] = []

  readonly canvas = document.createElement('canvas')

  constructor(host: HTMLElement, onLost: () => void) {
    const { canvas } = this
    host.append(canvas)
    const gl = canvas.getContext('webgl2', { antialias: true, powerPreference: 'high-performance' })
    if (!gl) throw new Error('no WebGL 2')
    this.gl = gl
    this.programs = {
      blur: program(gl, fullscreen, blurShader),
      compose: program(gl, fullscreen, composeShader),
    }
    this.shadows = [target(gl), target(gl), target(gl)]
    // The full-screen passes read no attributes; acts bind their own array and return to this one.
    this.plain = gl.createVertexArray()
    gl.bindVertexArray(this.plain)

    const reduced = matchMedia('(prefers-reduced-motion: reduce)')
    this.calm = reduced.matches
    this.listen(reduced, 'change', () => { this.calm = reduced.matches; this.wake() })
    this.listen(document, 'visibilitychange', () => this.wake())
    const seen = new IntersectionObserver(([entry]) => { this.visible = entry.isIntersecting; this.wake() })
    seen.observe(canvas)
    const theme = new MutationObserver(() => { this.recolor(); this.wake() })
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
    this.cleanup.push(() => seen.disconnect(), () => theme.disconnect())
    // A phone may take the graphics context away in the background; the owner builds a new scene when it returns.
    this.listen(canvas, 'webglcontextlost', (event) => { event.preventDefault(); this.act = null; canvas.hidden = true })
    this.listen(canvas, 'webglcontextrestored', onLost)
    this.recolor()
  }

  private listen(source: EventTarget, type: string, handler: (event: Event) => void) {
    source.addEventListener(type, handler)
    this.cleanup.push(() => source.removeEventListener(type, handler))
  }

  color(name: string) {
    return this.colors[name]
  }

  setAct(act: Act) {
    this.act = act
    if (this.width) act.resize(this.width, this.height, this.ratio)
    this.wake()
  }

  resize() {
    const box = this.canvas.getBoundingClientRect()
    this.ratio = Math.min(devicePixelRatio || 1, this.sharpest)
    this.width = box.width
    this.height = box.height
    this.canvas.width = Math.round(box.width * this.ratio)
    this.canvas.height = Math.round(box.height * this.ratio)
    for (const shadow of this.shadows) shadow.resize(box.width / 3, box.height / 3)
    this.act?.resize(this.width, this.height, this.ratio)
    this.wake()
  }

  private recolor() {
    for (const name of ['shadow', 'paper']) this.colors[name] = readColor(this.canvas, `--bill-${name}`)
    this.strength = Number(getComputedStyle(this.canvas).getPropertyValue('--bill-shadow-strength')) || 0.3
    this.act?.recolor()
  }

  /** Starts the loop if it should run. The loop stops itself off screen, in a hidden tab, and when the object has come to rest. */
  wake() {
    this.quiet = 0
    if (this.frame || !this.act || !this.visible || document.hidden || !this.width) return
    this.last = this.gap = 0
    this.frame = requestAnimationFrame(this.tick)
  }

  private readonly tick = (now: number) => {
    this.frame = 0
    if (!this.visible || document.hidden || !this.act) return
    const gap = this.last ? (now - this.last) / 1000 : 1 / 60
    // One late frame must not make the object jump. Where every frame is late it still moves at its real speed, in several small steps.
    const passed = Math.min(gap, Math.max(longestStep, this.gap), 0.3)
    const steps = Math.ceil(passed / longestStep)
    const dt = passed / steps
    let moving = false
    for (let i = 0; i < steps; i++) {
      moving = this.act.step(dt, this.time)
      if (!this.calm) this.time += dt
    }
    this.pace(gap)
    this.gap = gap
    this.last = now
    this.quiet = moving ? 0 : this.quiet + passed
    // A breath is slow: half the frames are enough and save battery.
    this.skipped = !moving && !this.skipped
    if (!this.skipped || this.calm) this.draw()
    if (moving || (!this.calm && this.quiet < patience)) this.frame = requestAnimationFrame(this.tick)
  }

  private pace(gap: number) {
    if (gap > 0.024) this.late++
    else if (this.late > 0) this.late -= 0.5
    if (this.late < 8 || this.ratio <= 1) return
    this.late = 0
    this.sharpest = Math.max(1, this.ratio - 0.5)
    this.resize()
  }

  private draw() {
    const { gl, programs, act } = this
    if (!act || gl.isContextLost()) return
    act.prepare()
    gl.disable(gl.BLEND)

    // The object's outline, blurred twice: a close shadow and a far one.
    const [near, far, spare] = this.shadows
    near.bind()
    gl.clearColor(0, 0, 0, 1)
    gl.clear(gl.COLOR_BUFFER_BIT)
    act.drawShadow(Math.round(this.height / 3), 1 / 3)
    gl.disable(gl.BLEND)
    this.blur(near, spare, near, 1.1)
    this.blur(near, spare, far, 3.4)

    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    gl.viewport(0, 0, this.canvas.width, this.canvas.height)
    gl.clearColor(0, 0, 0, 0)
    gl.clear(gl.COLOR_BUFFER_BIT)
    programs.compose.use()
    ;[near, far].forEach(({ texture }, unit) => {
      gl.activeTexture(gl.TEXTURE0 + unit)
      gl.bindTexture(gl.TEXTURE_2D, texture)
    })
    gl.uniform1i(programs.compose.uniform('near'), 0)
    gl.uniform1i(programs.compose.uniform('far'), 1)
    gl.uniform3fv(programs.compose.uniform('shade'), this.colors.shadow)
    gl.uniform1f(programs.compose.uniform('strength'), this.strength)
    gl.uniform2f(programs.compose.uniform('size'), this.width, this.height)
    gl.drawArrays(gl.TRIANGLES, 0, 3)

    act.draw(this.canvas.height, this.ratio)
  }

  private blur(from: ReturnType<typeof target>, spare: ReturnType<typeof target>, to: ReturnType<typeof target>, radius: number) {
    const { gl } = this
    const { blur } = this.programs
    blur.use()
    gl.uniform1i(blur.uniform('image'), 0)
    gl.activeTexture(gl.TEXTURE0)
    const step = (3 * radius) / 2
    for (const [source, goal, x, y] of [[from, spare, step / this.width, 0], [spare, to, 0, step / this.height]] as const) {
      goal.bind()
      gl.bindTexture(gl.TEXTURE_2D, source.texture)
      gl.uniform2f(blur.uniform('stride'), x, y)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    }
  }

  dispose() {
    cancelAnimationFrame(this.frame)
    this.cleanup.forEach((run) => run())
    this.act = null
    this.canvas.remove()
    this.gl.getExtension('WEBGL_lose_context')?.loseContext()
  }
}
