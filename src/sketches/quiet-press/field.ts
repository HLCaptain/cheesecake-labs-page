import { program, target, type Color, type GL } from '../../stage/gl'

/** The edge between quiet and noise: a circle that shivers. The same formula runs in the shader below. */
export interface Front {
  x: number
  y: number
  radius: number
  /** How much the noise bends the edge, 0..0.1 of the radius. */
  bend: number
  turn: number
}

export const reach = ({ radius, bend, turn }: Front, angle: number) =>
  radius * (1 + bend * (Math.sin(angle * 3 + turn) * 0.5 + Math.sin(angle * 5 - turn * 1.7) * 0.32 + Math.sin(angle * 9 + turn * 2.6) * 0.18))

export interface Air {
  noise: [Color, Color, Color]
  dusk: [Color, Color, Color]
  front: Front
  time: number
  /** The day's last light: 1 at the horizon when the feed has just stopped, 0 below it before that and after the day is over. */
  light: number
}

const fullscreen = `
out vec2 uv;
void main() {
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  uv = p;
  gl_Position = vec4(p * 2. - 1., 0., 1.);
}`

const stirShader = `
in vec2 uv; out vec4 color;
uniform vec2 size; uniform float time;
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
void main() {
  vec2 p = vec2(uv.x, 1. - uv.y) * size / (360. + size.x * .14);
  float t = time * .16;
  vec2 q = vec2(noise(p + vec2(t, 0.)), noise(p + vec2(5.2, 1.3 - t)));
  vec2 r = vec2(noise(p + 2.2 * q + vec2(1.7, 9.2 + t)), noise(p + 2.2 * q + vec2(8.3 - t, 2.8)));
  color = vec4(r, noise(p * .8 + 2. * r), 1.);
}`

const airShader = `
in vec2 uv; out vec4 color;
uniform sampler2D stir; uniform vec2 size, origin; uniform float radius, bend, turn, light;
uniform vec3 noise0, noise1, noise2, dusk0, dusk1, dusk2;
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
vec3 blend(vec3 a, vec3 b, float k) { return sqrt(mix(a * a, b * b, k)); }
void main() {
  vec2 px = vec2(uv.x, 1. - uv.y) * size;
  vec3 s = texture(stir, uv).rgb;
  vec3 loud = blend(noise0, noise1, smoothstep(.36, .6, s.x));
  loud = blend(loud, noise2, smoothstep(.5, .7, s.y));
  float down = px.y / size.y + (s.z - .5) * .16;
  vec3 calm = blend(dusk0, dusk1, smoothstep(.0, .62, down));
  calm = blend(calm, dusk2, smoothstep(.5, .8, down - (1. - light) * .7));
  vec2 d = px - origin; float a = atan(d.y, d.x);
  float edge = radius * (1. + bend * (sin(a * 3. + turn) * .5 + sin(a * 5. - turn * 1.7) * .32 + sin(a * 9. + turn * 2.6) * .18));
  float inside = 1. - smoothstep(-.6, .6, length(d) - edge);
  color = vec4(mix(loud, calm, inside) + (hash(gl_FragCoord.xy) - .5) / 90., 1.);
}`

/** The page's air: the feed's colours leaking everywhere, and dusk inside the front. */
export class Field {
  readonly canvas = document.createElement('canvas')
  private readonly gl: GL
  private readonly programs
  private readonly stir
  private width = 1
  private height = 1

  constructor(host: HTMLElement) {
    host.append(this.canvas)
    const gl = this.canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance' })
    if (!gl) throw new Error('no WebGL 2')
    this.gl = gl
    this.programs = { stir: program(gl, fullscreen, stirShader), air: program(gl, fullscreen, airShader) }
    this.stir = target(gl)
    gl.bindVertexArray(gl.createVertexArray())
  }

  resize(width: number, height: number, ratio: number) {
    this.width = width
    this.height = height
    this.canvas.width = Math.round(width * ratio)
    this.canvas.height = Math.round(height * ratio)
    this.stir.resize(width / 6, height / 6)
  }

  draw({ noise, dusk, front, time, light }: Air) {
    const { gl, programs: { stir, air } } = this
    if (gl.isContextLost()) return
    this.stir.bind()
    stir.use()
    gl.uniform2f(stir.uniform('size'), this.width, this.height)
    gl.uniform1f(stir.uniform('time'), time)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    gl.viewport(0, 0, this.canvas.width, this.canvas.height)
    air.use()
    gl.bindTexture(gl.TEXTURE_2D, this.stir.texture)
    gl.uniform2f(air.uniform('size'), this.width, this.height)
    gl.uniform2f(air.uniform('origin'), front.x, front.y)
    gl.uniform1f(air.uniform('radius'), front.radius)
    gl.uniform1f(air.uniform('bend'), front.bend)
    gl.uniform1f(air.uniform('turn'), front.turn)
    gl.uniform1f(air.uniform('light'), light)
    noise.forEach((value, i) => gl.uniform3fv(air.uniform(`noise${i}`), value))
    dusk.forEach((value, i) => gl.uniform3fv(air.uniform(`dusk${i}`), value))
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }

  dispose() {
    this.canvas.remove()
    this.gl.getExtension('WEBGL_lose_context')?.loseContext()
  }
}
