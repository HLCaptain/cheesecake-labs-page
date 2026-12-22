import type { Scene } from '../../stage/Scene'
import { program, readColor, type Color } from '../../stage/gl'
import { atlas, columns, letters, rows } from './glyphs'
import type { Mark } from './rules'

/** A heavy two sided block. It stands on the middle of its foot: x, y on screen, z towards you. */
export interface Slab {
  letter: string
  x: number; y: number; z: number
  /** Height of the floor under it, for its shadow. */
  floor: number
  /** Laid back, turned, tilted sideways, in radians. */
  back: number; turn: number; tilt: number
  sides: [Mark, Mark]
}

export interface Size { w: number; h: number; d: number }

const place = `
uniform vec2 size, eye; uniform float depth;
vec4 project(vec3 p) {
  float w = (depth - p.z) / depth;
  vec2 s = (eye * w + p.xy - eye) / size * 2. - w;
  return vec4(s.x, -s.y, 1.08 * w - .42, w);
}
uniform vec3 at, turn;
vec3 spin(vec3 v) {
  float c = cos(turn.y), s = sin(turn.y);
  v = vec3(v.x * c + v.z * s, v.y, v.z * c - v.x * s);
  c = cos(turn.x); s = sin(turn.x);
  v = vec3(v.x, v.y * c - v.z * s, v.z * c + v.y * s);
  c = cos(turn.z); s = sin(turn.z);
  return vec3(v.x * c - v.y * s, v.x * s + v.y * c, v.z);
}`

const vertexShader = `
layout(location = 0) in vec3 place; layout(location = 1) in vec3 normal;
${place}
out vec3 local, flatly, facing;
void main() {
  local = place; flatly = normal; facing = spin(normal);
  gl_Position = project(at + spin(place));
}`

const slabShader = `
in vec3 local, flatly, facing; out vec4 color;
uniform sampler2D print; uniform vec3 box; uniform vec2 cell, cells;
uniform vec3 front, frontInk, back, backInk;
float ink(vec2 f) { return texture(print, (cell + clamp(f, .01, .99)) / cells).r; }
void main() {
  bool near = local.z > 0.;
  vec2 f = vec2(local.x / box.x + .5, local.y / box.y + 1.);
  if (!near) f.x = 1. - f.x;
  vec3 body = near ? front : back;
  float face = smoothstep(.75, .95, abs(flatly.z));
  vec2 e = vec2(1.3 / box.x, 1.6 / box.y);
  float on = ink(f) * face;
  // Cut into the block: the edge towards the light lies in shade, the far edge catches it.
  float cut = (ink(f + e) - ink(f - e)) * face;
  vec3 n = normalize(facing), light = normalize(vec3(-.42, -.74, .62));
  float lit = max(dot(n, light), 0.);
  vec3 base = mix(body, near ? frontInk : backInk, on);
  base *= 1. - .16 * smoothstep(1.6, .3, abs(local.z)) * (1. - face);
  float shine = pow(max(dot(reflect(-light, n), normalize(vec3(0., -.25, 1.))), 0.), 22.);
  color = vec4(base * (.64 + .56 * lit) + shine * .16 * (1. - on) + cut * .13, 1.);
}`

// The shadow each block throws back over the floor it stands on.
const shadowVertex = `
layout(location = 0) in vec3 place; layout(location = 1) in vec3 normal;
${place}
uniform float ground;
void main() {
  vec3 p = at + spin(place);
  float up = max(0., ground - p.y);
  gl_Position = project(vec3(p.x + up * .3, ground, p.z - up * .55));
}`

// The empty place in the word: a slab's outline pressed into the ground.
const slotShader = `
in vec2 road; out vec4 color; uniform vec2 box; uniform vec3 lane; uniform float open;
float outline(vec2 p) { vec2 q = abs(p) - box * .5 + 9.; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - 9.; }
void main() {
  float inside = clamp(.5 - outline(road), 0., 1.);
  float rim = smoothstep(16., 0., -outline(road - vec2(3., 7.)));
  color = vec4(lane, 1.) * inside * (.13 + .3 * rim) * open;
}`

const trackVertex = `
layout(location = 0) in vec4 place;
uniform vec2 size; out vec2 road;
void main() { road = place.zw; gl_Position = vec4(place.xy / size * vec2(2., -2.) + vec2(-1., 1.), 0., 1.); }`

const trackShader = `
in vec2 road; out vec4 color;
uniform float wide, total, you, rival, tag, rivalTag, won; uniform vec3 lane, mine, theirs, tagMine, tagTheirs, light;
float bar(float from, float to) {
  vec2 q = abs(vec2(road.x - (from + to) * .5, road.y)) - vec2(max(0., (to - from) * .5 - wide * .5), 0.);
  return clamp(.5 + wide * .5 - length(max(q, 0.)), 0., 1.);
}
void main() {
  float edge = clamp(.5 + wide * .5 - abs(road.y), 0., 1.);
  color = vec4(lane, .2 * edge);
  float end = total - road.x;
  if (end < wide * 1.5) {
    vec2 q = floor(vec2(end, road.y + wide * .5) / (wide * .5));
    color = vec4(mix(lane, light, mod(q.x + q.y, 2.)), edge);
  }
  float a = bar(-wide, you);
  color = mix(color, vec4(mine, 1.), a);
  a = bar(-wide, rival);
  color = mix(color, vec4(theirs, 1.), a);
  a = won > 0. ? bar(-wide, you * won) : 0.;
  color = mix(color, vec4(mine, 1.), a);
  a = bar(you - tag, you);
  color = mix(color, vec4(tagMine, 1.), a);
  a = bar(rival - rivalTag, rival);
  color = mix(color, vec4(tagTheirs, 1.), a);
  color.a *= edge;
  color.rgb *= color.a;
}`

const names = ['open', 'open-ink', 'correct', 'correct-ink', 'present', 'present-ink', 'absent', 'absent-ink', 'lane', 'mine', 'mine-tag', 'theirs', 'theirs-tag', 'finish'] as const

export interface Road { wide: number; won: number; you: number; rival: number; tag: number; rivalTag: number }

/** Draws the blocks and the track; knows nothing of the race. */
export class Slabs {
  private readonly programs
  private readonly block: WebGLVertexArrayObject
  private readonly points: WebGLBuffer
  private readonly road: WebGLVertexArrayObject
  private readonly roadPoints: WebGLBuffer
  private readonly texture: WebGLTexture
  private readonly hole: WebGLVertexArrayObject
  private readonly holePoints: WebGLBuffer
  private count = 0
  private steps = 0
  private long = 1
  private size: Size = { w: 1, h: 1, d: 1 }
  private colors = {} as Record<(typeof names)[number], Color>
  eye = { x: 0, y: 0, depth: 800 }

  constructor(private readonly scene: Scene) {
    const { gl } = scene
    this.programs = { slab: program(gl, vertexShader, slabShader), shadow: program(gl, shadowVertex, 'out vec4 color; void main() { color = vec4(1.); }'), track: program(gl, trackVertex, trackShader), slot: program(gl, trackVertex, slotShader) }
    this.block = gl.createVertexArray()
    this.points = gl.createBuffer()
    this.road = gl.createVertexArray()
    this.roadPoints = gl.createBuffer()
    this.texture = gl.createTexture()
    this.hole = gl.createVertexArray()
    this.holePoints = gl.createBuffer()
    gl.bindVertexArray(this.block)
    gl.bindBuffer(gl.ARRAY_BUFFER, this.points)
    for (const i of [0, 1]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 24, i * 12) }
    for (const [array, buffer] of [[this.road, this.roadPoints], [this.hole, this.holePoints]]) {
      gl.bindVertexArray(array)
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
      gl.enableVertexAttribArray(0)
      gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 16, 0)
    }
    gl.bindVertexArray(scene.plain)
    this.recolor()
  }

  recolor() {
    for (const name of names) this.colors[name] = readColor(this.scene.canvas, `--${name}`)
  }

  /** A box with every edge rounded, and the letters cut to its proportions. */
  shape(size: Size, ratio: number) {
    const { w, h, d } = size
    if (w === this.size.w && h === this.size.h) return
    this.size = size
    const { gl } = this.scene
    const round = Math.min(w * 0.15, d * 0.3)
    const line = (half: number) => {
      const out: number[] = []
      for (let i = 0; i <= 5; i++) out.push(-half + round * (1 - Math.cos((i / 5) * Math.PI / 2)))
      return [...out, ...out.map((v) => -v).reverse()]
    }
    const half = [w / 2, h / 2, d / 2]
    const lines = half.map(line)
    const data: number[] = []
    const point = (p: number[]) => {
      const inner = p.map((v, i) => Math.max(round - half[i], Math.min(half[i] - round, v)))
      const out = p.map((v, i) => v - inner[i])
      const length = Math.hypot(...out)
      const n = out.map((v) => v / length)
      data.push(inner[0] + n[0] * round, inner[1] + n[1] * round - h / 2, inner[2] + n[2] * round, ...n)
    }
    for (let axis = 0; axis < 3; axis++) for (const side of [-1, 1]) {
      const [u, v] = [(axis + 1) % 3, (axis + 2) % 3]
      const at = (i: number, j: number) => { const p = [0, 0, 0]; p[axis] = side * half[axis]; p[u] = lines[u][i]; p[v] = lines[v][j]; return p }
      for (let i = 0; i < 11; i++) for (let j = 0; j < 11; j++)
        for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) point(at(i + a, j + b))
    }
    this.count = data.length / 6
    gl.bindBuffer(gl.ARRAY_BUFFER, this.points)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW)
    const cell = Math.min(200, Math.round(w * ratio * 1.2))
    gl.bindTexture(gl.TEXTURE_2D, this.texture)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, atlas(cell, Math.round((cell * h) / w)))
    gl.generateMipmap(gl.TEXTURE_2D)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  }

  track(at: (s: number) => { x: number; y: number; angle: number }, long: number, wide: number) {
    const { gl } = this.scene
    this.steps = 180
    this.long = long
    const data: number[] = []
    for (let i = 0; i <= this.steps; i++) {
      const s = (i / this.steps) * long
      const { x, y, angle } = at(s)
      for (const side of [-1, 1]) {
        const out = side * (wide / 2 + 1)
        data.push(x - Math.sin(angle) * out, y + Math.cos(angle) * out, s, out)
      }
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, this.roadPoints)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW)
  }

  slot(x: number, foot: number) {
    const { gl } = this.scene
    const { w, h } = this.size
    const data = [[-1, -1], [1, -1], [-1, 1], [1, 1]].flatMap(([a, b]) => [x + (a * w) / 2, foot - h / 2 + (b * h) / 2, (a * w) / 2, (b * h) / 2])
    gl.bindBuffer(gl.ARRAY_BUFFER, this.holePoints)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW)
  }

  private each(which: 'slab' | 'shadow', slabs: Slab[], width: number, height: number) {
    const { gl } = this.scene
    const shader = this.programs[which]
    shader.use()
    gl.uniform2f(shader.uniform('size'), width, height)
    gl.uniform2f(shader.uniform('eye'), this.eye.x, this.eye.y)
    gl.uniform1f(shader.uniform('depth'), this.eye.depth)
    gl.bindVertexArray(this.block)
    const { w, h, d } = this.size
    if (which === 'slab') {
      gl.activeTexture(gl.TEXTURE0)
      gl.bindTexture(gl.TEXTURE_2D, this.texture)
      gl.uniform1i(shader.uniform('print'), 0)
      gl.uniform3f(shader.uniform('box'), w, h, d)
      gl.uniform2f(shader.uniform('cells'), columns, rows)
    }
    for (const slab of slabs) {
      // Lying down it rests on its back, not on its middle.
      gl.uniform3f(shader.uniform('at'), slab.x, slab.y - (d / 2) * Math.abs(Math.sin(slab.back)), slab.z)
      gl.uniform3f(shader.uniform('turn'), slab.back, slab.turn, slab.tilt)
      if (which === 'shadow') gl.uniform1f(shader.uniform('ground'), slab.floor)
      else {
        const i = letters.indexOf(slab.letter)
        gl.uniform2f(shader.uniform('cell'), i % columns, Math.floor(i / columns))
        for (const [name, side] of [['front', 0], ['back', 1]] as const) {
          gl.uniform3fv(shader.uniform(name), this.colors[slab.sides[side]])
          gl.uniform3fv(shader.uniform(`${name}Ink`), this.colors[`${slab.sides[side]}-ink`])
        }
      }
      gl.drawArrays(gl.TRIANGLES, 0, this.count)
    }
    gl.bindVertexArray(this.scene.plain)
  }

  shadows(slabs: Slab[], width: number, height: number) {
    this.each('shadow', slabs, width, height)
  }

  draw(slabs: Slab[], road: Road, open: number, width: number, height: number) {
    const { gl } = this.scene
    const { track } = this.programs
    track.use()
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
    gl.uniform2f(track.uniform('size'), width, height)
    gl.uniform1f(track.uniform('total'), this.long)
    for (const name of ['wide', 'won', 'you', 'rival', 'tag', 'rivalTag'] as const) gl.uniform1f(track.uniform(name), road[name])
    for (const [name, color] of [['lane', 'lane'], ['mine', 'mine'], ['theirs', 'theirs'], ['tagMine', 'mine-tag'], ['tagTheirs', 'theirs-tag'], ['light', 'finish']] as const)
      gl.uniform3fv(track.uniform(name), this.colors[color])
    gl.bindVertexArray(this.road)
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, (this.steps + 1) * 2)
    if (open > 0) {
      const { slot } = this.programs
      slot.use()
      gl.uniform2f(slot.uniform('size'), width, height)
      gl.uniform2f(slot.uniform('box'), this.size.w, this.size.h)
      gl.uniform1f(slot.uniform('open'), open)
      gl.uniform3fv(slot.uniform('lane'), this.colors.lane)
      gl.bindVertexArray(this.hole)
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
    }
    gl.disable(gl.BLEND)
    gl.enable(gl.DEPTH_TEST)
    gl.clear(gl.DEPTH_BUFFER_BIT)
    this.each('slab', slabs, width, height)
    gl.disable(gl.DEPTH_TEST)
  }
}
