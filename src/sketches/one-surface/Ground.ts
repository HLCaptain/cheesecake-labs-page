import { program, readColor } from '../../stage/gl'

/** The light lies on the plane, not on the screen: it moves and grows with the camera. */
export interface Pose { x: number; y: number; s: number }

const vertex = `
void main() { vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(p * 2. - 1., 0., 1.); }`

const fragment = `
out vec4 color;
uniform vec2 size, middle; uniform vec3 pose; uniform vec2 spread; uniform float time;
uniform vec3 a, aGlow, b, bGlow, c, cGlow, d, dGlow, ground;
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float cell(vec2 p) {
  uvec2 q = uvec2(ivec2(p) + 32768);
  uint h = q.x * 1597334677u ^ q.y * 3812015801u;
  h = (h ^ (h >> 16)) * 2246822519u; h ^= h >> 13;
  return float(h & 65535u) / 65535.;
}
float noise(vec2 p) {
  vec2 i = floor(p), f = p - i; f = f * f * f * (f * (f * 6. - 15.) + 10.);
  return mix(mix(cell(i), cell(i + vec2(1, 0)), f.x), mix(cell(i + vec2(0, 1)), cell(i + vec2(1, 1)), f.x), f.y);
}
float soft(vec2 p) { return noise(p) * .82 + noise(p * 1.7 + 7.) * .18; }
void main() {
  vec2 px = vec2(gl_FragCoord.x, size.y - gl_FragCoord.y) * 2.;
  vec2 at = (pose.xy + (px - middle) / pose.z) / spread;
  float t = time * .05;
  vec2 warp = vec2(soft(at * .8 + t), soft(at * .8 + vec2(9.2, 3.1 - t))) - .5;
  vec2 w = at + warp * .62;
  vec2 k = smoothstep(-.9, .9, w);
  float glow = smoothstep(.2, .8, soft(at * 1.15 + warp * .3 + 20. - t));
  vec3 top = mix(mix(a, aGlow, glow), mix(b, bGlow, glow), k.x);
  vec3 low = mix(mix(c, cGlow, glow), mix(d, dGlow, glow), k.x);
  vec3 light = sqrt(mix(top * top, low * low, k.y));
  float far = smoothstep(1.5, 2.9, length(at));
  color = vec4(mix(light, ground, far) + (hash(gl_FragCoord.xy) - .5) / 200., 1.);
}`

const names = ['a', 'aGlow', 'b', 'bGlow', 'c', 'cGlow', 'd', 'dGlow', 'ground']

export class Ground {
  private readonly gl: WebGL2RenderingContext
  private readonly shader
  private size = [1, 1]
  private middle = [0, 0]
  private spread = [1, 1]
  constructor(private readonly canvas: HTMLCanvasElement) {
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: false })
    if (!gl) throw new Error('no WebGL 2')
    this.gl = gl
    this.shader = program(gl, vertex, fragment)
    this.shader.use()
    this.recolor()
  }
  recolor() {
    for (const name of names) this.gl.uniform3fv(this.shader.uniform(name), readColor(this.canvas, `--os-${name.replace('Glow', '-glow')}`))
  }
  resize(width: number, height: number, middle: [number, number], spread: [number, number]) {
    this.size = [Math.ceil(width / 2), Math.ceil(height / 2)]
    ;[this.canvas.width, this.canvas.height] = this.size
    this.middle = middle
    this.spread = spread
  }
  draw({ x, y, s }: Pose, time: number) {
    const { gl, shader } = this
    gl.viewport(0, 0, this.size[0], this.size[1])
    gl.uniform2f(shader.uniform('size'), this.size[0], this.size[1])
    gl.uniform2f(shader.uniform('middle'), this.middle[0], this.middle[1])
    gl.uniform2f(shader.uniform('spread'), this.spread[0], this.spread[1])
    gl.uniform3f(shader.uniform('pose'), x, y, s)
    gl.uniform1f(shader.uniform('time'), time)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }
  dispose() { this.gl.getExtension('WEBGL_lose_context')?.loseContext() }
}
