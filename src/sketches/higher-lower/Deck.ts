import { program, type GL } from '../../stage/gl'

/**
 * Cards that bend. A card turns from the edge the thumb pushes: that edge leads,
 * the rest of the card follows it over, so the picture comes up a strip at a time.
 */
const rows = 44
const floats = 7
const lag = 0.34

export interface Pose {
  x: number
  y: number
  width: number
  height: number
  /** On the table, in radians. */
  spin: number
  /** 0 face down, 1 face up. */
  turn: number
  /** 1: the lower edge goes up and over. -1: the upper edge comes down. */
  way: 1 | -1
  /** Off the table, in pixels. */
  lift: number
  face: WebGLTexture
}

const vertex = `
layout(location = 0) in vec3 place; layout(location = 1) in vec2 card; layout(location = 2) in vec2 bend;
uniform vec2 size; out vec2 at; out vec2 facing;
void main() {
  at = card; facing = bend;
  // The depth is real, so the picture on a leaning card is not cut into wedges.
  float w = 1. - place.z / 1100.;
  gl_Position = vec4(vec2(place.x / size.x * 2. - 1., 1. - place.y / size.y * 2.) * w, 0., w);
}`

const shape = `
float box(vec2 p, vec2 half_, float r) { vec2 d = abs(p) - half_ + r; return length(max(d, 0.)) + min(max(d.x, d.y), 0.) - r; }`

const paint = `
in vec2 at; in vec2 facing; out vec4 color;
uniform sampler2D front, back; uniform vec2 card; uniform float corner, pixel;
${shape}
void main() {
  float d = box((at - .5) * card, card * .5, corner);
  float alpha = clamp(.5 - d / pixel, 0., 1.);
  if (alpha < .01) discard;
  bool shown = facing.y < 0.;
  vec3 ink = shown ? texture(front, vec2(at.x, 1. - at.y)).rgb : texture(back, at).rgb;
  // Lit from above: a surface leaning back is brighter, one leaning over is darker.
  float up = shown ? facing.x : -facing.x;
  float light = 1. + up * .16 - (1. - abs(facing.y)) * .2;
  color = vec4(ink * light, 1.) * alpha;
}`

const shade = `
in vec2 at; in vec2 facing; out vec4 color;
uniform vec2 card; uniform float corner, soft, strength; uniform vec3 tint;
${shape}
void main() {
  float d = box(at, card * .5, corner);
  float a = (1. - smoothstep(-soft, soft, d)) * strength;
  color = vec4(tint * a, a);
}`

export class Deck {
  readonly gl: GL
  private readonly programs
  private readonly mesh = new Float32Array((rows + 1) * 2 * floats)
  private readonly indices: Record<1 | -1, WebGLBuffer>
  private width = 1
  private height = 1
  private ratio = 1
  back: WebGLTexture
  tint: number[] = [0, 0, 0]
  strength = 0.3

  constructor(readonly canvas: HTMLCanvasElement) {
    const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true })
    if (!gl) throw new Error('no WebGL 2')
    this.gl = gl
    this.programs = { paint: program(gl, vertex, paint), shade: program(gl, vertex, shade) }
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER, this.mesh.byteLength, gl.DYNAMIC_DRAW)
    for (const [location, size, offset] of [[0, 3, 0], [1, 2, 3], [2, 2, 5]]) {
      gl.enableVertexAttribArray(location)
      gl.vertexAttribPointer(location, size, gl.FLOAT, false, floats * 4, offset * 4)
    }
    // Painted from the resting edge to the leading one, which is always on top.
    const order = (list: number[]) => {
      const buffer = gl.createBuffer()
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buffer)
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(list.flatMap((i) => [i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2])), gl.STATIC_DRAW)
      return buffer
    }
    const down = Array.from({ length: rows }, (_, i) => i)
    this.indices = { 1: order(down), [-1]: order([...down].reverse()) } as Record<1 | -1, WebGLBuffer>
    this.back = gl.createTexture()
  }

  texture(picture: HTMLCanvasElement, into = this.gl.createTexture()) {
    const { gl } = this
    gl.bindTexture(gl.TEXTURE_2D, into)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture)
    gl.generateMipmap(gl.TEXTURE_2D)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    return into
  }

  resize() {
    this.ratio = Math.min(devicePixelRatio || 1, 2)
    this.width = this.canvas.clientWidth
    this.height = this.canvas.clientHeight
    this.canvas.width = Math.round(this.width * this.ratio)
    this.canvas.height = Math.round(this.height * this.ratio)
  }

  draw(cards: Pose[]) {
    const { gl } = this
    gl.viewport(0, 0, this.canvas.width, this.canvas.height)
    gl.clearColor(0, 0, 0, 0)
    gl.clear(gl.COLOR_BUFFER_BIT)
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
    for (const card of cards) this.one(card)
  }

  private one(card: Pose) {
    const { gl, mesh } = this
    const { width, height, way } = card
    const ys: number[] = [0]
    const zs: number[] = [0]
    const bends: number[] = []
    let sum = 0
    for (let i = 0; i <= rows; i++) {
      const along = 1 - i / rows
      const k = Math.min(1, Math.max(0, card.turn * (1 + lag) - along * lag))
      const angle = Math.PI * k * k * (3 - 2 * k)
      bends.push(angle)
      if (i) {
        const mean = (angle + bends[i - 1]) / 2
        ys.push(ys[i - 1] + (Math.cos(mean) * height) / rows)
        zs.push(zs[i - 1] + (Math.sin(mean) * height) / rows)
      }
      sum += ys[i]
    }
    const middle = sum / (rows + 1)
    const cos = Math.cos(card.spin)
    const sin = Math.sin(card.spin)
    let top = Infinity
    let bottom = -Infinity
    let high = 0
    for (let row = 0; row <= rows; row++) {
      // Rows of the mesh always run from the card's upper edge to its lower one.
      const i = way === 1 ? row : rows - row
      const y = (ys[i] - middle) * way
      const z = zs[i] + card.lift
      top = Math.min(top, y)
      bottom = Math.max(bottom, y)
      high = Math.max(high, z)
      const near = 1 / (1 - z / 1100)
      for (const side of [0, 1]) {
        const x = (side - 0.5) * width
        const at = (row * 2 + side) * floats
        mesh[at] = card.x + (x * cos - y * sin) * near
        mesh[at + 1] = card.y + (x * sin + y * cos) * near - z * 0.16
        mesh[at + 2] = z
        mesh[at + 3] = side
        mesh[at + 4] = row / rows
        mesh[at + 5] = Math.sin(bends[i]) * way
        mesh[at + 6] = Math.cos(bends[i])
      }
    }
    // One soft shadow under whatever the card covers now.
    const quad = new Float32Array(4 * floats)
    const soft = 5 + high * 0.2
    const tall = bottom - top
    for (let i = 0; i < 4; i++) {
      const x = ((i & 1) - 0.5) * (width + soft * 3)
      const y = ((i >> 1) - 0.5) * (tall + soft * 3)
      quad.set([card.x + x * cos - (y + (top + bottom) / 2) * sin + high * 0.05, card.y + x * sin + (y + (top + bottom) / 2) * cos + 4 + high * 0.22, 0, x, y, 0, 1], i * floats)
    }
    const { shade, paint } = this.programs
    shade.use()
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, quad)
    gl.uniform2f(shade.uniform('size'), this.width, this.height)
    gl.uniform2f(shade.uniform('card'), width, tall)
    gl.uniform1f(shade.uniform('corner'), Math.min(width * 0.09, tall / 2))
    gl.uniform1f(shade.uniform('soft'), soft)
    gl.uniform1f(shade.uniform('strength'), this.strength * (1 - Math.min(0.45, high / 500)))
    gl.uniform3fv(shade.uniform('tint'), this.tint)
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)

    paint.use()
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, mesh)
    gl.uniform2f(paint.uniform('size'), this.width, this.height)
    gl.uniform2f(paint.uniform('card'), width, height)
    gl.uniform1f(paint.uniform('corner'), width * 0.09)
    gl.uniform1f(paint.uniform('pixel'), 1 / this.ratio)
    gl.activeTexture(gl.TEXTURE1)
    gl.bindTexture(gl.TEXTURE_2D, this.back)
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, card.face)
    gl.uniform1i(paint.uniform('front'), 0)
    gl.uniform1i(paint.uniform('back'), 1)
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.indices[way])
    gl.drawElements(gl.TRIANGLES, rows * 6, gl.UNSIGNED_SHORT, 0)
  }
}
