import { program, readColor, type Color, type GL } from '../../stage/gl'

export const most = 16

const full = `
void main() { gl_Position = vec4(vec2((gl_VertexID << 1) & 2, gl_VertexID & 2) * 2. - 1., 0., 1.); }`

/** One lamp over the page. Everything lying on it throws a real shadow, long and soft away from the lamp. */
const shader = `
out vec4 color;
uniform vec2 size; uniform float scale, time, at, step_;
uniform vec3 lamp;
uniform int count; uniform vec4 box[${most}]; uniform vec3 more[${most}]; // cos, sin, radius
uniform vec3 deep[4], hue[4], pale[4], shade, ground, lamplight;
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float things(vec2 p) {
  float best = 1e4;
  for (int i = 0; i < count; i++) {
    vec2 q = p - box[i].xy; vec3 m = more[i];
    q = vec2(q.x * m.x + q.y * m.y, q.y * m.x - q.x * m.y);
    vec2 d = abs(q) - box[i].zw + 3. + m.z;
    best = min(best, length(max(d, 0.)) + min(max(d.x, d.y), 0.) - m.z);
  }
  return best;
}
vec3 pick(vec3 c[4], float k) {
  k = clamp(k, 0., 3.); int i = int(min(floor(k), 2.)); float f = smoothstep(.2, .8, k - float(i));
  return sqrt(mix(c[i] * c[i], c[i + 1] * c[i + 1], f));
}
void main() {
  vec2 p = vec2(gl_FragCoord.x, size.y * scale - gl_FragCoord.y) / scale;
  float sway = sin(p.y / 170. + time * .2) * .18 + sin(p.y / 90. - time * .13 + p.x / 260.) * .1;
  float k = at + (p.x - size.x * .5) / step_ + sway;
  vec3 d = pick(deep, k), h = pick(hue, k), l = pick(pale, k);
  vec2 to = lamp.xy - p;
  float far = length(to) / (length(size) * .56);
  float glow = exp(-far * far * 2.6);
  vec3 page = mix(d, h, smoothstep(0., .45, glow));
  page = mix(page, l, smoothstep(.3, 1., glow));
  float dark = 0., grain = hash(gl_FragCoord.xy);
  for (int i = 0; i < 20; i++) {
    float t = (float(i) + grain * .7) / 20. * .5;
    float soft = 1.5 + t * 62.;
    dark = max(dark, smoothstep(soft, -soft, things(p + to * t)) * (1. - t * 1.3));
  }
  page = mix(page, d * shade, dark * .82);
  // The lamp itself: the one white place.
  page = mix(page, lamplight, smoothstep(120., 0., length(to)) * .9);
  page = mix(page, ground, smoothstep(.86, 1., p.y / size.y));
  color = vec4(page + (hash(gl_FragCoord.xy + 7.) - .5) / 128., 1.);
}`

export class Light {
  readonly canvas = document.createElement('canvas')
  private readonly gl: GL
  private shader
  private width = 1
  private height = 1
  private scale = 1
  private palette: Record<string, Color[]> = {}

  constructor(host: HTMLElement) {
    this.canvas.setAttribute('aria-hidden', 'true')
    host.prepend(this.canvas)
    const gl = this.canvas.getContext('webgl2', { alpha: false, antialias: false })
    if (!gl) throw new Error('no WebGL 2')
    this.gl = gl
    const make = () => { gl.bindVertexArray(gl.createVertexArray()); return program(gl, full, shader) }
    this.shader = make()
    this.canvas.addEventListener('webglcontextlost', (event) => { event.preventDefault(); this.canvas.style.visibility = 'hidden' })
    this.canvas.addEventListener('webglcontextrestored', () => { this.shader = make(); this.canvas.style.visibility = '' })
    this.recolor()
  }

  recolor() {
    for (const name of ['deep', 'hue', 'pale']) this.palette[name] = [0, 1, 2, 3].map((i) => readColor(this.canvas, `--tl-${name}-${i}`))
    this.palette.shade = [readColor(this.canvas, '--tl-shade')]
    this.palette.lamplight = [readColor(this.canvas, '--tl-lamp')]
    this.palette.ground = [readColor(this.canvas, '--ground')]
  }

  resize(width: number, height: number) {
    this.width = width
    this.height = height
    // Light and shadow are soft: half the page's own pixels are enough on any screen.
    this.scale = Math.min(0.6, 900 / width)
    this.canvas.width = Math.round(width * this.scale)
    this.canvas.height = Math.round(height * this.scale)
  }

  draw(time: number, at: number, step: number, lamp: [number, number], boxes: number[], more: number[]) {
    const { gl, shader: s } = this
    if (gl.isContextLost()) return
    gl.viewport(0, 0, this.canvas.width, this.canvas.height)
    s.use()
    gl.uniform2f(s.uniform('size'), this.width, this.height)
    gl.uniform1f(s.uniform('scale'), this.scale)
    gl.uniform1f(s.uniform('time'), time)
    gl.uniform1f(s.uniform('at'), at)
    gl.uniform1f(s.uniform('step_'), step)
    gl.uniform3f(s.uniform('lamp'), lamp[0], lamp[1], 0)
    gl.uniform1i(s.uniform('count'), boxes.length / 4)
    if (boxes.length) {
      gl.uniform4fv(s.uniform('box'), boxes)
      gl.uniform3fv(s.uniform('more'), more)
    }
    for (const name of ['deep', 'hue', 'pale', 'shade', 'ground', 'lamplight']) gl.uniform3fv(s.uniform(name), this.palette[name].flat())
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }

  dispose() {
    this.canvas.remove()
    this.gl.getExtension('WEBGL_lose_context')?.loseContext()
  }
}
