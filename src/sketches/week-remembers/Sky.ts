import { program, readColor, target, type Color, type GL } from '../../stage/gl'
import type { Memory } from './records'

const fullscreen = `
out vec2 uv;
void main() { vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); uv = p; gl_Position = vec4(p * 2. - 1., 0., 1.); }`

const skyShader = `
in vec2 uv; out vec4 color;
uniform vec2 size; uniform float time, front, tilt, bend, held, push, crest;
uniform float dialsA[6], dialsB[6]; uniform vec3 A[3], B[3]; uniform vec3 ground;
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
// One weather from six dials; the same dials always give the same air. Colours are mixed as light (squared), so none turns grey.
vec3 weather(vec2 px, float d[6], vec3 c[3]) {
  float turn = d[0] * .62832, seed = d[0] * 13.1 + d[3] * 5.7 + d[5];
  vec2 wind = vec2(cos(turn), sin(turn));
  vec2 p = vec2(dot(px, wind), dot(px, vec2(-wind.y, wind.x))) / (60. + d[2] * 62.);
  float go = time * (.012 + d[5] * d[5] * .013), reach = 1. + d[1] * d[1] * .13;
  p.x = p.x / reach - go / sqrt(reach);
  vec2 q = vec2(noise(p * .8 + seed + time * .03), noise(p * .8 + seed + 9.3 - time * .025)) - .5;
  vec2 r = vec2(noise(p * .9 + q * d[3] * .5 + seed + 4.1), noise(p * .9 + q * d[3] * .5 + seed + 17.7)) - .5;
  p += r * d[3] * .5;
  float n = noise(p + seed), m = noise(p * .55 + seed + 31.);
  // Layered air: each sheet begins with an edge and fades towards the next.
  float s = n * (d[4] * .9 + 1.), f = fract(s);
  float cut = smoothstep(0., .1, f) * (1. - smoothstep(.1, 1., f));
  n = mix(smoothstep(.27, .73, n), cut, smoothstep(1., 5., d[4]));
  return mix(mix(c[0] * c[0], c[1] * c[1], n), c[2] * c[2], smoothstep(.45, .66, m) * (.95 - .5 * n));
}
void main() {
  vec2 px = vec2(uv.x, 1. - uv.y) * size;
  float y = (px.y - held) / size.y;
  float line = front + tilt * (px.y / size.y - .5) + bend * y * y * 2.;
  line += (noise(vec2(px.y / 110., time * .25)) - .5) * 70. + (noise(vec2(px.y / 38., time * .4 + 5.)) - .5) * 22.;
  float d = px.x - line;
  // The front shoves the air it meets: patches bunch up before it and are drawn out behind it.
  float near = exp(-d * d / 9000.);
  px.x += push * 70. * near;
  float side = smoothstep(-26., 26., d);
  vec3 a = side < 1. ? weather(px, dialsA, A) : vec3(0.);
  vec3 b = side > 0. ? weather(px, dialsB, B) : vec3(0.);
  vec3 light = sqrt(mix(a, b, side));
  // Where the two airs meet the sky opens a little.
  light = 1. - (1. - light) * (1. - vec3(crest * exp(-d * d / 640.)));
  color = vec4(mix(light, ground, smoothstep(.86, 1., 1. - uv.y)), 1.);
}`

const showShader = `
in vec2 uv; out vec4 color; uniform sampler2D sky;
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
void main() { color = vec4(texture(sky, uv).rgb + (hash(gl_FragCoord.xy) - .5) / 128., 1.); }`

export interface Front { x: number; tilt: number; bend: number; held: number; push: number }

/** The living field: at most two weathers, and the front between them. */
export class Sky {
  readonly canvas = document.createElement('canvas')
  private readonly gl: GL
  private readonly sky
  private readonly show
  private readonly small
  private colors: Color[][] = []
  private ground: Color = [1, 1, 1]
  private readonly dials: number[][]
  private width = 1
  private height = 1

  constructor(host: HTMLElement, memories: Memory[]) {
    const gl = this.canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance' })
    if (!gl) throw new Error('no WebGL 2')
    this.gl = gl
    this.sky = program(gl, fullscreen, skyShader)
    this.show = program(gl, fullscreen, showShader)
    this.small = target(gl)
    gl.bindVertexArray(gl.createVertexArray())
    this.dials = memories.map(({ weather }) => [...String(weather).padStart(6, '0')].map(Number))
    host.append(this.canvas)
  }

  recolor(memories: Memory[]) {
    this.colors = memories.map(({ id }) => [1, 2, 3].map((n) => readColor(this.canvas, `--${id}-${n}`)))
    this.ground = readColor(this.canvas, '--ground')
  }

  resize(width: number, height: number, ratio: number) {
    this.width = width
    this.height = height
    this.canvas.width = Math.round(width * ratio)
    this.canvas.height = Math.round(height * ratio)
    const shrink = width > 700 ? 3 : 2.2
    this.small.resize(width / shrink, height / shrink)
  }

  draw(left: number, right: number, front: Front, time: number) {
    const { gl, sky, show } = this
    if (gl.isContextLost()) return
    this.small.bind()
    sky.use()
    gl.uniform2f(sky.uniform('size'), this.width, this.height)
    for (const [name, value] of Object.entries({ time, front: front.x, tilt: front.tilt, bend: front.bend, held: front.held, push: front.push, crest: this.ground[1] > 0.5 ? 0.6 : 0.2 })) gl.uniform1f(sky.uniform(name), value)
    gl.uniform1fv(sky.uniform('dialsA'), this.dials[left])
    gl.uniform1fv(sky.uniform('dialsB'), this.dials[right])
    gl.uniform3fv(sky.uniform('A'), this.colors[left].flat())
    gl.uniform3fv(sky.uniform('B'), this.colors[right].flat())
    gl.uniform3fv(sky.uniform('ground'), this.ground)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    gl.viewport(0, 0, this.canvas.width, this.canvas.height)
    show.use()
    gl.bindTexture(gl.TEXTURE_2D, this.small.texture)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }

  dispose() {
    this.canvas.remove()
    this.gl.getExtension('WEBGL_lose_context')?.loseContext()
  }
}
