import type { Act, Scene } from '../../stage/Scene'
import { program } from '../../stage/gl'
import { bill, shareAt, totals, type Share, type Totals } from './bill'
import { layout, Paper } from './Paper'
import { floats, indices, Tear, vertices } from './Tear'

const vertexShader = `
layout(location = 0) in vec3 place; layout(location = 1) in vec4 paper; layout(location = 2) in vec3 normal;
uniform vec2 size;
out vec4 at; out vec3 facing;
void main() {
  at = paper; facing = normal;
  gl_Position = vec4(place.x / size.x * 2. - 1., 1. - place.y / size.y * 2., 0., 1.);
}`

// The torn edge: a ragged cut, then a band of white fibre where the printed top layer came off.
const edge = `
uniform vec2 sheet;
float hash(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
float rough(float v, float seed) {
  float i = floor(v), f = fract(v); f = f * f * (3. - 2. * f);
  return mix(hash(i + seed), hash(i + 1. + seed), f);
}
float cover(vec4 at, out float bare) {
  float seed = at.z < 0. ? 3. : 57.;
  float ragged = rough(at.y * .8, seed) * 1.8 + rough(at.y * .19, seed + 9.) * 2.6;
  float cut = at.z + ragged - 3.;
  bare = at.w * smoothstep(-2.6 - rough(at.y * .45, seed + 21.) * 4., -.4, cut);
  float torn = mix(1., 1. - smoothstep(-.6, .6, cut), step(.01, at.w));
  float teeth = abs(fract(at.x / 9.) - .5) * 7.;
  float lower = smoothstep(-.6, .6, sheet.y - teeth - at.y);
  float sides = smoothstep(0., 1.1, at.x) * smoothstep(0., 1.1, sheet.x - at.x);
  return torn * lower * sides;
}`

const paperShader = `
in vec4 at; in vec3 facing; out vec4 color;
uniform sampler2D print; uniform vec3 white;
${edge}
void main() {
  float bare;
  float alpha = cover(at, bare);
  vec3 ink = texture(print, at.xy / sheet).rgb;
  vec3 base = mix(ink, white * 1.02, bare);
  float light = dot(normalize(facing), normalize(vec3(-.42, -.5, 1.)));
  float shade = clamp(1. + (light - .837) * 1.15, .66, 1.05);
  color = vec4(base * mix(vec3(.86, .93, .97), vec3(1.), smoothstep(.7, 1., shade)) * shade, 1.) * alpha;
}`

const shadowShader = `
in vec4 at; in vec3 facing; out vec4 color;
${edge}
void main() { float bare; color = vec4(cover(at, bare)); }`

export interface Snapshot extends Totals {
  split: number
  done: boolean
}

export interface Hooks {
  /** A dish changed hands, or the act ended or began again. */
  changed(state: Snapshot): void
  /** Every frame: where the grip belongs, how hard the paper is being pulled, and where. */
  moved(grip: { x: number; y: number; shown: boolean }, tension: number, seam: number, dt: number): void
  /** The paper came off the title. */
  parted(): void
}

type Motion = (dt: number) => boolean

/** The grip sits this far below the tip, so the thumb never covers the dish being split. */
export const gripBelow = 47

export class ReceiptAct implements Act {
  readonly paper = new Paper()
  readonly tear = new Tear()
  private readonly programs
  private readonly array: WebGLVertexArrayObject
  private readonly buffer: WebGLBuffer
  private readonly texture: WebGLTexture
  private place = layout(300, 360)
  private left = 0
  private top = 0
  private width = 1
  private height = 1
  private motion: Motion | null = null
  private hand: { v: number; x: number } | null = null
  /** The thumb is gone, but the paper has not reached the place where it let go. */
  private leaving = false
  private done = false
  private progress = 0
  private tension = 0
  private showGrip = true
  /** 0: still inside the title. 1: printed all the way out. */
  private fed = 1
  calm = false

  constructor(private readonly scene: Scene, private readonly slot: HTMLElement, private readonly hooks: Hooks) {
    const { gl } = scene
    this.programs = { paper: program(gl, vertexShader, paperShader), shadow: program(gl, vertexShader, shadowShader) }
    this.array = gl.createVertexArray()
    this.buffer = gl.createBuffer()
    this.texture = gl.createTexture()
    gl.bindVertexArray(this.array)
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer)
    gl.bufferData(gl.ARRAY_BUFFER, vertices * floats * 4, gl.DYNAMIC_DRAW)
    for (const [location, size, offset] of [[0, 3, 0], [1, 4, 3], [2, 3, 7]]) {
      gl.enableVertexAttribArray(location)
      gl.vertexAttribPointer(location, size, gl.FLOAT, false, floats * 4, offset * 4)
    }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer())
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, Tear.indexData(), gl.STATIC_DRAW)
    gl.bindVertexArray(this.scene.plain)
    this.recolor()
  }

  resize(width: number, height: number, ratio: number) {
    this.width = width
    this.height = height
    const stage = this.scene.canvas.getBoundingClientRect()
    const slot = this.slot.getBoundingClientRect()
    const sheet = Math.min(slot.width * 0.86, 400)
    this.left = slot.left - stage.left + (slot.width - sheet) / 2
    this.top = slot.top - stage.top
    const place = layout(sheet, slot.height)
    // The act begins with the sums and half of the last dish already torn.
    const start = place.first + place.line * (bill.dishes.length - 0.5) - 12
    this.tear.resize(sheet, slot.height, start, Math.min(this.left, width - this.left - sheet))
    this.paper.resize(place, Math.min(3, ratio * 1.25))
    this.place = place
    this.follow()
  }

  recolor() {
    this.paper.recolor(this.scene.canvas)
  }

  field() {
    return { parted: Math.min(1, this.progress * 6), seam: this.left + this.tear.at(this.tear.height * 0.5), tip: this.top + this.tear.tip }
  }

  get lines() {
    return bill.dishes.map((_, i) => this.place.first + this.place.line * (i + 0.5))
  }

  /** Splits or mends the dishes the tip has passed. */
  private follow() {
    let changed = false
    this.lines.forEach((v, i) => {
      const share: Share | null = this.tear.tip <= v ? shareAt(this.tear.at(v) / this.tear.width) : null
      if (share === this.paper.shares[i]) return
      this.paper.split(i, share)
      changed = true
    })
    if (changed) this.tell()
  }

  private tell() {
    const { shares } = this.paper
    this.hooks.changed({ ...totals(bill.dishes, shares), split: shares.filter(Boolean).length, done: this.done })
  }

  private to(v: number, x: number, dt: number) {
    this.tear.move(v, x, dt)
    this.follow()
    if (this.tear.tip <= this.place.first + this.place.line * 0.18 && !this.done) this.finish()
  }

  /** The last bit gives way by itself. */
  private finish() {
    this.done = true
    this.hand = null
    this.motion = (dt) => {
      const x = this.tear.tipX
      this.tear.move(this.tear.tip - Math.max(500 * dt, this.tear.tip * 0.25), x, dt)
      this.follow()
      if (this.tear.tip > 0.5) return true
      this.tear.move(0, x, dt)
      this.tear.part()
      this.hooks.parted()
      return false
    }
    this.tell()
    this.scene.wake()
  }

  /** Puts the two halves back together. */
  mend(then?: () => void) {
    this.hand = null
    this.tear.join()
    this.motion = (dt) => {
      if (this.tear.apart && !this.calm) return true
      const { tip, start } = this.tear
      const next = this.calm ? start : tip + Math.max(60 * dt, (start - tip) * Math.min(1, dt * 7))
      this.tear.move(next, this.tear.tipX, dt)
      this.follow()
      if (this.tear.tip < start - 0.5) return true
      this.done = false
      this.tell()
      then?.()
      return false
    }
    this.scene.wake()
  }

  /** Tears along a course: for each moment 0..1, how far up and how far across. */
  play(seconds: number, course: (k: number) => number, after?: () => void) {
    this.hand = null
    const from = this.tear.tip
    let k = 0
    const end = this.place.first
    this.motion = (dt) => {
      k = Math.min(1, k + dt / seconds)
      const eased = k * k * (3 - 2 * k)
      const v = from + (end - from) * eased
      this.to(v, course(1 - v / this.tear.start) * this.tear.width, dt)
      if (this.done) {
        const last = this.motion!
        this.motion = (more) => last(more) || (after?.(), false)
      }
      return true
    }
    this.scene.wake()
  }

  /** Prints the receipt out of the title, line by line. */
  feed(seconds: number, then: () => void) {
    this.fed = 0
    let k = 0
    const pieces = bill.dishes.length + 2
    this.motion = (dt) => {
      k = Math.min(1, k + dt / seconds)
      const piece = Math.floor(k * pieces)
      const within = Math.min(1, (k * pieces - piece) * 1.5)
      this.fed = Math.min(1, (piece + within * within * (3 - 2 * within)) / pieces)
      if (k < 1) return true
      this.fed = 1
      then()
      return true
    }
    this.scene.wake()
  }

  /** The finished act without any movement. */
  still() {
    this.tear.move(0, this.tear.width / 2, 1)
    this.follow()
    this.done = true
    this.tear.part()
    this.tear.settle()
    this.tell()
    this.scene.wake()
  }

  /** Walks the tip to a height, for the keyboard. */
  reach(v: number, lean: number) {
    if (this.done) return
    this.hand = null
    this.motion = (dt) => {
      const { tip, start, width } = this.tear
      const goal = Math.min(start, v)
      const next = this.calm ? goal : tip + Math.sign(goal - tip) * Math.min(Math.abs(goal - tip), 260 * dt)
      this.to(next, lean * width, dt)
      return !this.done && Math.abs(next - goal) > 0.5
    }
    this.scene.wake()
  }

  pause(seconds: number, then: () => void) {
    this.motion = (dt) => {
      seconds -= dt
      if (seconds > 0) return true
      then()
      return this.motion !== null
    }
    this.scene.wake()
  }

  halt() {
    this.fed = 1
    this.motion = null
  }

  get finished() {
    return this.done
  }

  /** The thumb, in stage pixels, already corrected for where it took hold of the grip. */
  hold(x: number, y: number) {
    if (this.done) return
    this.motion = null
    this.leaving = false
    this.hand = { x: x - this.left, v: y - this.top - gripBelow }
    this.scene.wake()
  }

  release() {
    this.leaving = true
    this.scene.wake()
  }

  grip(shown: boolean) {
    this.showGrip = shown
  }

  step(dt: number, time: number) {
    const before = this.tear.tip
    let acting = false
    if (this.hand) {
      acting = true
      const near = Math.min(1, dt * 38)
      const { v, x } = this.hand
      this.to(before + (v - before) * near, x, dt)
      if (this.leaving && (Math.abs(this.tear.tip - v) < 1 || Math.abs(this.tear.tip - before) < 0.05)) this.hand = null
    } else if (this.motion) {
      acting = true
      const current = this.motion
      if (!current(dt) && this.motion === current) this.motion = null
    }
    const speed = Math.abs(this.tear.tip - before) / Math.max(dt, 0.001)
    this.tension += (Math.min(1, speed / 700) * (this.done ? 0 : 1) - this.tension) * Math.min(1, dt * 10)
    const goal = this.done && this.tear.loose ? 1 : Math.min(0.75, 0.05 + (1 - this.tear.tip / this.tear.start) * 0.75)
    const change = (goal - this.progress) * (this.calm ? 1 : Math.min(1, dt * 3.2))
    this.progress += change
    const swinging = this.tear.step(dt, time, this.calm)
    const printing = this.paper.step(dt, this.calm)
    const tipX = this.tear.tipX
    this.hooks.moved(
      { x: this.left + tipX, y: this.top + this.tear.tip + gripBelow, shown: this.showGrip && this.fed === 1 && !this.done },
      this.tension,
      this.left + tipX,
      dt,
    )
    return acting || swinging || printing || Math.abs(change) > 0.0008
  }

  prepare() {
    const { gl } = this.scene
    this.tear.shape(this.left, this.top - (1 - this.fed) * (this.tear.height + 20))
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer)
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.tear.mesh)
    if (!this.paper.dirty) return
    this.paper.print((v) => this.tear.at(v))
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, this.texture)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.paper.canvas)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  }

  private elements(which: 'paper' | 'shadow', height: number, scale: number) {
    const { gl } = this.scene
    if (this.fed < 1) {
      gl.enable(gl.SCISSOR_TEST)
      gl.scissor(0, 0, this.scene.canvas.width, Math.max(0, height - Math.round((this.top + 6) * scale)))
    }
    const shader = this.programs[which]
    shader.use()
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
    gl.uniform2f(shader.uniform('size'), this.width, this.height)
    gl.uniform2f(shader.uniform('sheet'), this.tear.width, this.tear.height)
    if (which === 'paper') {
      gl.activeTexture(gl.TEXTURE0)
      gl.bindTexture(gl.TEXTURE_2D, this.texture)
      gl.uniform1i(shader.uniform('print'), 0)
      gl.uniform3fv(shader.uniform('white'), this.scene.color('paper'))
    }
    gl.bindVertexArray(this.array)
    gl.drawElements(gl.TRIANGLES, indices, gl.UNSIGNED_SHORT, 0)
    gl.bindVertexArray(this.scene.plain)
    gl.disable(gl.SCISSOR_TEST)
  }

  drawShadow(height: number, scale: number) {
    this.elements('shadow', height, scale)
  }

  draw(height: number, scale: number) {
    this.elements('paper', height, scale)
  }
}
