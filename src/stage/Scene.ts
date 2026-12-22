import { program, readColor, target, type Color, type GL } from './gl'

/**
 * The stage behind the page: one canvas with the living field of colour, the
 * shadow of whatever object stands on it, and the object itself. An act supplies
 * the object; the scene knows nothing about receipts.
 */
export interface FieldState {
  /** 0: the two colours are stirred together. 1: each has its own side. */
  parted: number
  /** Where the two sides meet, in CSS pixels from the left. */
  seam: number
  /** Down to here the colours are still stirred, in CSS pixels from the top; below it they part. Everywhere when left out. */
  tip?: number
}

export interface Act {
  resize(width: number, height: number, ratio: number): void
  /** Advances by `dt` seconds. Returns false when nothing but the field is moving. */
  step(dt: number, time: number): boolean
  field(): FieldState
  /** Uploads this frame's shape once; both draw calls below use it. */
  prepare(): void
  drawShadow(height: number, scale: number): void
  /** `height` is the picture's height in its own pixels, `scale` how many of those make a CSS pixel. */
  draw(height: number, scale: number): void
  recolor(): void
}

const fullscreen = `
out vec2 uv;
void main() {
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  uv = p;
  gl_Position = vec4(p * 2. - 1., 0., 1.);
}`

const fieldShader = `
in vec2 uv; out vec4 color;
uniform vec2 size; uniform float time, parted, seam, tip;
uniform vec3 you, youLight, youGlow, ben, benLight, benGlow, ground;
vec2 grid(vec2 p) {
  uvec2 q = uvec2(ivec2(p) + 32768);
  uint h = q.x * 1597334677u ^ q.y * 3812015801u;
  h = (h ^ (h >> 16)) * 2246822519u; h ^= h >> 13;
  float a = float(h & 65535u) / 65535. * 6.28318;
  return vec2(cos(a), sin(a));
}
float noise(vec2 p) {
  vec2 i = floor(p), f = p - i, w = f * f * f * (f * (f * 6. - 15.) + 10.);
  float a = dot(grid(i), f), b = dot(grid(i + vec2(1, 0)), f - vec2(1, 0));
  float c = dot(grid(i + vec2(0, 1)), f - vec2(0, 1)), d = dot(grid(i + vec2(1, 1)), f - vec2(1, 1));
  return .5 + .7 * mix(mix(a, b, w.x), mix(c, d, w.x), w.y);
}
float fbm(vec2 p) { return noise(p) * .68 + noise(p * 1.9 + 7.1) * .32; }
void main() {
  vec2 px = vec2(uv.x, 1. - uv.y) * size;
  float down = px.y / size.y;
  vec2 p = px / (500. + size.x * .34);
  float t = time * .045;
  vec2 q = vec2(fbm(p + vec2(t, 0.)), fbm(p + vec2(5.2, 1.3 - t)));
  vec2 r = vec2(fbm(p + 2.4 * q + vec2(1.7, 9.2 + t)), fbm(p + 2.4 * q + vec2(8.3 - t, 2.8)));
  float swirl = fbm(p * .7 + 2.2 * r);
  float stirred = (swirl - .5) * 5.5;
  // The join comes into focus from the foot of the page upwards: sharp where the hand works, soft under the title.
  float blurred = mix(max(size.x * .09, 34.), size.x * .55, smoothstep(.95, .1, down));
  float sides = (px.x - seam) / blurred + (swirl - .5) * 1.5;
  float reach = parted * smoothstep(tip - size.y * .28, tip + size.y * .04, px.y);
  float side = smoothstep(-1., 1., mix(stirred, sides, reach));
  vec3 left = mix(mix(you, youLight, smoothstep(.3, .68, r.x)), youGlow, smoothstep(.5, .72, q.y));
  vec3 right = mix(mix(ben, benLight, smoothstep(.3, .68, r.y)), benGlow, smoothstep(.5, .72, q.x));
  // Mixed as light, not as paint: the join between two bright colours must not turn grey.
  vec3 light = sqrt(mix(left * left, right * right, side));
  color = vec4(mix(light, ground, smoothstep(.8, 1., down)), 1.);
}`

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

const composeShader = `
in vec2 uv; out vec4 color;
uniform sampler2D field, near, far; uniform vec3 shade; uniform float strength; uniform vec2 size;
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
void main() {
  vec3 base = texture(field, uv).rgb;
  float s = texture(near, uv + vec2(-5., 9.) / size).r * .45 + texture(far, uv + vec2(-16., 34.) / size).r * .8;
  base = mix(base, base * mix(shade, vec3(1.), .25), min(s * strength, .8));
  color = vec4(base + (hash(gl_FragCoord.xy) - .5) / 128., 1.);
}`

export class Scene {
  readonly gl: GL
  readonly plain: WebGLVertexArrayObject
  private readonly programs
  private readonly field
  private readonly shadows
  private colors: Record<string, Color> = {}
  private goal: Record<string, Color> = {}
  private strength = 0.3
  private act: Act | null = null
  private width = 0
  private height = 0
  private ratio = 1
  private frame = 0
  private last = 0
  private time = 40
  private visible = false
  private calm = false
  private skipped = false
  /** Finest picture this device keeps up with; lowered when frames come late. */
  private sharpest = 2
  private late = 0
  private readonly cleanup: (() => void)[] = []

  readonly canvas = document.createElement('canvas')

  constructor(host: HTMLElement, onLost: () => void) {
    const { canvas } = this
    host.append(canvas)
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: true, powerPreference: 'high-performance' })
    if (!gl) throw new Error('no WebGL 2')
    this.gl = gl
    this.programs = {
      field: program(gl, fullscreen, fieldShader),
      blur: program(gl, fullscreen, blurShader),
      compose: program(gl, fullscreen, composeShader),
    }
    this.field = target(gl)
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
    this.colors = { ...this.goal }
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
    this.field.resize(box.width / 5, box.height / 5)
    for (const shadow of this.shadows) shadow.resize(box.width / 3, box.height / 3)
    this.act?.resize(this.width, this.height, this.ratio)
    this.wake()
  }

  private recolor() {
    for (const name of ['you', 'you-light', 'you-glow', 'ben', 'ben-light', 'ben-glow', 'ground', 'shadow', 'paper']) this.goal[name] = readColor(this.canvas, `--bill-${name}`)
    this.strength = Number(getComputedStyle(this.canvas).getPropertyValue('--bill-shadow-strength')) || 0.3
    this.act?.recolor()
  }

  /** Starts the loop if it should run. The loop stops itself off screen, in a hidden tab, and when a calm page has settled. */
  wake() {
    if (this.frame || !this.act || !this.visible || document.hidden || !this.width) return
    this.last = 0
    this.frame = requestAnimationFrame(this.tick)
  }

  private readonly tick = (now: number) => {
    this.frame = 0
    if (!this.visible || document.hidden || !this.act) return
    const dt = this.last ? Math.min((now - this.last) / 1000, 0.05) : 1 / 60
    // The field alone drifts slowly: half the frames are enough and save battery.
    const moving = this.act.step(dt, this.time)
    let blending = false
    for (const name in this.goal) {
      this.colors[name] = this.colors[name].map((value, i) => {
        const next = this.goal[name][i]
        if (Math.abs(next - value) < 0.002) return next
        blending = true
        return value + (next - value) * Math.min(1, dt * 7)
      }) as Color
    }
    this.pace(this.last ? now - this.last : 0)
    if (!this.calm) this.time += dt
    this.last = now
    this.skipped = !moving && !blending && !this.skipped
    if (!this.skipped || this.calm) this.draw()
    if (this.calm && !moving && !blending) return
    this.frame = requestAnimationFrame(this.tick)
  }

  private pace(gap: number) {
    if (gap > 24 && gap < 400) this.late++
    else if (this.late > 0) this.late -= 0.5
    if (this.late < 8 || this.ratio <= 1) return
    this.late = 0
    this.sharpest = Math.max(1, this.ratio - 0.5)
    this.resize()
  }

  private draw() {
    const { gl, programs, act } = this
    if (!act || gl.isContextLost()) return
    const { parted, seam, tip = -this.height } = act.field()
    act.prepare()
    gl.disable(gl.BLEND)

    this.field.bind()
    programs.field.use()
    gl.uniform2f(programs.field.uniform('size'), this.width, this.height)
    gl.uniform1f(programs.field.uniform('time'), this.time)
    gl.uniform1f(programs.field.uniform('parted'), parted)
    gl.uniform1f(programs.field.uniform('seam'), seam)
    gl.uniform1f(programs.field.uniform('tip'), tip)
    for (const [name, token] of [['you', 'you'], ['youLight', 'you-light'], ['youGlow', 'you-glow'], ['ben', 'ben'], ['benLight', 'ben-light'], ['benGlow', 'ben-glow'], ['ground', 'ground']])
      gl.uniform3fv(programs.field.uniform(name), this.colors[token])
    gl.drawArrays(gl.TRIANGLES, 0, 3)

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
    programs.compose.use()
    ;[this.field, near, far].forEach(({ texture }, unit) => {
      gl.activeTexture(gl.TEXTURE0 + unit)
      gl.bindTexture(gl.TEXTURE_2D, texture)
    })
    gl.uniform1i(programs.compose.uniform('field'), 0)
    gl.uniform1i(programs.compose.uniform('near'), 1)
    gl.uniform1i(programs.compose.uniform('far'), 2)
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
