import { program, readColor, type GL } from '../../stage/gl'

/** What the page tells the block about itself, in CSS pixels of the whole page. */
export interface Plan {
  width: number
  height: number
  /** Where each layer after the first begins. */
  joins: number[]
  /** The things buried in the block: middle, size. */
  buried: [x: number, y: number, size: number][]
}

export const layers = 7

const vertex = `
out vec2 uv;
void main() { vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); uv = p; gl_Position = vec4(p * 2. - 1., 0., 1.); }`

const noise = `
float hash(vec2 p) {
  uvec2 q = uvec2(ivec2(floor(p)) + 32768);
  uint h = q.x * 1597334677u ^ q.y * 3812015801u;
  h = (h ^ (h >> 16)) * 2246822519u; h ^= h >> 13;
  return float(h & 65535u) / 65535.;
}
float noise(vec2 p) {
  vec2 i = floor(p), f = p - i; f = f * f * f * (f * (f * 6. - 15.) + 10.);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}`

const faceShader = `
in vec2 uv; out vec4 color;
uniform vec2 size; uniform float joins[${layers - 1}]; uniform vec3 buried[4];
uniform vec3 one[${layers}], two[${layers}], shell[4], core[4];
${noise}
float box(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
mat2 turn(float a) { return mat2(cos(a), -sin(a), sin(a), cos(a)); }
// Each buried thing as a distance: below zero is inside it.
float thing(int i, vec2 p, float r, out float inner) {
  if (i == 0) { // a coin in two fair halves, slipped along the cut
    p = turn(-.42) * p; float side = p.x < 0. ? -1. : 1.;
    vec2 q = p - vec2(side * r * .09, side * r * .11);
    float d = max(length(q) - r * .84, -side * q.x); inner = d; return d;
  }
  if (i == 1) { // loud at the rim, still in the middle
    float a = atan(p.y, p.x), l = length(p) / r;
    float loud = smoothstep(.3, .95, l);
    float jag = ((noise(vec2(cos(a), sin(a)) * 5.5 + 20.) - .5) * .62 + (noise(vec2(cos(a), sin(a)) * 13. + 60.) - .5) * .3) * loud;
    inner = (l - .82 + jag) * r; return inner * .7;
  }
  if (i == 2) { // two letters and the hole where the third belongs
    float d = 1e3; float w = r * .31;
    for (int k = -1; k <= 1; k += 2) d = min(d, box(turn(float(k) * .07) * (p - vec2(float(k) * r * .68, float(k) * r * .05)), vec2(w), w * .36));
    inner = d; return d;
  }
  p = turn(.2) * p; // a card with another behind it
  float d = box(p, vec2(r * .56, r * .8), r * .15); inner = d; return d;
}
void main() {
  vec2 p = vec2(uv.x, 1. - uv.y) * size;
  float reach = min(100., 24. + size.x * .058);
  // The layers were soft when they were laid: they lean, and close around whatever fell in.
  float push = 0.;
  for (int i = 0; i < 4; i++) {
    vec2 d = p - buried[i].xy; float r = buried[i].z;
    push += d.y * .42 * exp(-dot(d, d) / (r * r * 1.5));
  }
  vec2 g = p / vec2(210. + size.x * .16, 190.);
  float bend = (noise(g + 3.) - .5) * 2. + (noise(g * 2.3 + 9.) - .5) * .7;
  float y = p.y - push;
  float before = -260., after = size.y + 200.; int at = 0; float edge = 1e4; float sinceEdge = 1e4;
  for (int i = 0; i < ${layers - 1}; i++) {
    float lean = (i % 2 == 0 ? 1. : -1.) * (uv.x - .5) * 1.5;
    float b = joins[i] + reach * (lean + bend);
    if (y > b) { before = b; at = i + 1; sinceEdge = y - b; } else { after = b; edge = b - y; break; }
  }
  float u = (y - before) / (after - before);
  float cloud = smoothstep(.25, .75, noise(p / (150. + size.x * .12) + float(at) * 4.7) * .6 + u * .4);
  vec3 c = mix(one[at], two[at], cloud);
  // The join is a thick film of its own: the two layers met while wet.
  float soft = 38.;
  if (at < ${layers - 1}) c = sqrt(mix(c * c, pow(mix(one[at + 1], two[at + 1], .2), vec3(2.)), .5 * smoothstep(soft, 0., edge)));
  if (at > 0) c = sqrt(mix(c * c, pow(mix(one[at - 1], two[at - 1], .8), vec3(2.)), .5 * smoothstep(soft, 0., sinceEdge)));
  // Where they mix, the colour gets fuller, never grey or white.
  float met = max(at < 6 ? smoothstep(soft, 0., edge) : 0., at > 0 ? smoothstep(soft * 1.6, 0., sinceEdge) : 0.);
  float grey = dot(c, vec3(.3, .6, .1));
  c = clamp(grey + (c - grey) * (1. + .6 * met), 0., 1.);
  c *= 1. - .2 * exp(-sinceEdge / 34.) * smoothstep(-2., 10., sinceEdge);
  // Fine beds inside every layer; the dark one is made of nothing else.
  float fine = noise(vec2(u * (at == 5 ? 46. : 13.), float(at) * 7. + p.x * .0016));
  c *= 1. + (fine - .5) * (at == 5 ? .5 : .085);
  for (int i = 0; i < 4; i++) {
    vec2 q = p - buried[i].xy; float r = buried[i].z; if (dot(q, q) > r * r * 2.6) continue;
    float inner; float d = thing(i, q, r, inner);
    float halo = exp(-max(d, 0.) / (r * .13));
    c = mix(c, c * mix(shell[i], vec3(1.), .35), halo * .55);
    if (i == 3) { float b = box(turn(-.12) * (q - vec2(r * .2, r * .03)), vec2(r * .56, r * .8), r * .15); vec3 back = mix(shell[i], core[i], .25); c = mix(c, back, smoothstep(.7, -.7, b)); c *= 1. - .25 * exp(-max(d, 0.) / 9.) * step(b, 0.); }
    if (i == 2) { float hole = box(q, vec2(r * .31), r * .11); float deep = smoothstep(.7, -.7, hole); c = mix(c, shell[i] * (.5 + .4 * smoothstep(-r * .3, r * .3, q.y)), deep); }
    float inside = smoothstep(.7, -.7, d);
    float ring = -inner / r;
    vec3 body = mix(shell[i], core[i], smoothstep(.03, .1, ring));
    if (i < 2) { float bands = .5 + .5 * sin(ring * (i == 0 ? 52. : 44.)); body = mix(body, mix(shell[i], core[i], .6), bands * .55 * smoothstep(.06, .12, ring) * smoothstep(.7, .3, ring)); }
    if (i == 1) { float l = length(q) - r * .36; body = mix(body, shell[i], smoothstep(1.6, .4, abs(l))); body = mix(body, core[i], smoothstep(-.4, -1.6, l)); }
    if (i == 3) { vec2 m = turn(.2) * q; float pip = abs(m.x) * 1.25 + abs(m.y) - r * .3; body = mix(body, shell[i], smoothstep(.8, -.8, pip)); }
    body *= 1. + .1 * dot(q / r, normalize(vec2(-.5, -.8)));
    c = mix(c, body, inside);
  }
  c += (hash(p * 2.) - .5) * .018;
  color = vec4(c, 1.);
}`

const rollShader = `
in vec2 uv; out vec4 color;
uniform sampler2D face; uniform vec2 size, page; uniform float scroll, wire, radius, lean, bow, dark, below; uniform vec3 skin, shade;
${noise}
vec3 at(vec2 p) { return texture(face, p / page).rgb; }
void main() {
  vec2 p = vec2(uv.x, 1. - uv.y) * size; p.y += below;
  float across = p.x / size.x * 2. - 1.;
  vec2 normal = vec2(-sin(lean), cos(lean));
  float r = radius * (1. + .05 * (noise(vec2(p.x / 130., 3.)) - .5) - .05 * across);
  float v = dot(p - vec2(size.x * .5, wire + bow * (1. - across * across)), normal);
  vec2 foot = p - v * normal;
  float k = v / r;
  float body = smoothstep(r + .6, r - .6, abs(v));
  // Under the roll and just above it the light is blocked.
  float gap = max(-v - r, 0.);
  float dim = .42 * exp(-gap / (r * .32));
  vec4 over = vec4(shade * dim, dim) * step(v, 0.);
  if (v > 0.) {
    // Still closed: a matte skin, and what lies under it only as a colour.
    vec2 q = p + vec2(0., scroll); vec3 deep = vec3(0.);
    for (int i = 0; i < 8; i++) { float a = float(i) * 2.4; deep += textureLod(face, clamp((q + vec2(cos(a), sin(a)) * (16. + 13. * float(i))) / page, .002, .998), 5.).rgb; }
    deep /= 8.; float grey = dot(deep, vec3(.3, .6, .1));
    vec3 c = mix(clamp(grey + (deep - grey) * 1.7, 0., 1.), skin, .62);
    float away = v - r;
    c *= 1. + .07 * exp(-pow((away - r * .75) / (r * .3), 2.));
    c = mix(c, c * mix(shade, vec3(1.), .3), .62 * exp(-max(away, 0.) / (r * .34)));
    c += (hash(q) - .5) * .02;
    over = vec4(c, 1.);
  }
  if (body > 0.) {
    float bend = 3.14159 + asin(clamp(k, -.9995, .9995));
    vec2 from = foot - normal * bend * r + vec2(0., scroll);
    vec3 c = at(clamp(from, vec2(0.), page));
    float front = sqrt(max(1. - k * k, 0.));
    float light = dot(normalize(vec3(-.12, k, front)), normalize(vec3(-.3, -.72, .62)));
    c *= .6 + .52 * smoothstep(-.75, .95, light);
    c = mix(c, c * mix(shade, vec3(1.), .4), .55 * smoothstep(.35, 1., k));
    c += (1. - c) * .3 * exp(-pow((k + .56) / .22, 2.)) * (1. - dark * .6);
    over = mix(over, vec4(c, 1.), body);
  }
  color = over;
}`

const colorOf = (host: Element, name: string) => readColor(host, `--${name}`)

/** Paints the whole cut face once. It then scrolls as an ordinary part of the page and costs nothing per frame. */
export function paintFace(source: HTMLCanvasElement, canvas: HTMLCanvasElement, plan: Plan) {
  const { width, height } = plan
  const scale = Math.min(devicePixelRatio || 1, 2, 4096 / height, 4096 / width)
  for (const c of [source, canvas]) { c.width = Math.round(width * scale); c.height = Math.round(height * scale) }
  const gl = source.getContext('webgl2', { alpha: false, antialias: false, preserveDrawingBuffer: true })
  if (!gl || gl.isContextLost()) return null
  const face = program(gl, vertex, faceShader)
  face.use()
  gl.viewport(0, 0, source.width, source.height)
  gl.uniform2f(face.uniform('size'), width, height)
  gl.uniform1fv(face.uniform('joins'), plan.joins)
  gl.uniform3fv(face.uniform('buried'), plan.buried.flat())
  const set = (name: string, count: number, key: (i: number) => string) =>
    gl.uniform3fv(face.uniform(name), Array.from({ length: count }, (_, i) => colorOf(canvas, key(i))).flat())
  set('one', layers, (i) => `l${i}`)
  set('two', layers, (i) => `m${i}`)
  set('shell', 4, (i) => `shell${i}`)
  set('core', 4, (i) => `core${i}`)
  gl.drawArrays(gl.TRIANGLES, 0, 3)
  canvas.getContext('2d')!.drawImage(source, 0, 0)
  return scale
}

/** The face again, with its words on it: what the roll carries away. */
export function withWords(face: HTMLCanvasElement, root: HTMLElement, scale: number) {
  const copy = document.createElement('canvas')
  copy.width = face.width; copy.height = face.height
  const pen = copy.getContext('2d')!
  pen.drawImage(face, 0, 0)
  pen.scale(scale, scale)
  const home = root.getBoundingClientRect()
  const range = document.createRange()
  const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  while (walk.nextNode()) {
    const node = walk.currentNode as Text
    const style = getComputedStyle(node.parentElement!)
    pen.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`
    pen.letterSpacing = style.letterSpacing === 'normal' ? '0px' : style.letterSpacing
    pen.fillStyle = style.color
    for (const word of node.data.matchAll(/\S+/g)) {
      range.setStart(node, word.index); range.setEnd(node, word.index + word[0].length)
      const box = range.getBoundingClientRect()
      const { fontBoundingBoxAscent: up, fontBoundingBoxDescent: down } = pen.measureText(word[0])
      pen.fillText(word[0], box.left - home.left, box.top - home.top + (box.height - up - down) / 2 + up)
    }
  }
  return copy
}

/** The roll that the wire pushes ahead of itself, and the closed skin below it. Stands still while the page does. */
export class Roll {
  private readonly gl: GL
  private readonly shader
  private texture: WebGLTexture | null = null
  private frame = 0
  private last = 0
  private was = scrollY
  private drag = 0
  private speed = 0
  private plan: Plan | null = null
  private readonly wake = () => { if (!this.frame) { this.last = 0; this.frame = requestAnimationFrame(this.tick) } }

  constructor(private readonly canvas: HTMLCanvasElement, private readonly cover: HTMLElement) {
    const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false })
    if (!gl) throw new Error('no WebGL 2')
    this.gl = gl
    this.shader = program(gl, vertex, rollShader)
    addEventListener('scroll', this.wake, { passive: true })
    addEventListener('resize', this.wake)
  }

  load(plan: Plan, picture: HTMLCanvasElement) {
    const { gl } = this
    this.plan = plan
    if (this.texture) gl.deleteTexture(this.texture)
    this.texture = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, this.texture)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture)
    gl.generateMipmap(gl.TEXTURE_2D)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    this.wake()
  }

  private readonly tick = (now: number) => {
    this.frame = 0
    const { gl, canvas, plan, shader } = this
    if (!plan || gl.isContextLost()) return
    const dt = this.last ? Math.min((now - this.last) / 1000, 0.04) : 1 / 60
    const width = canvas.clientWidth, tall = canvas.clientHeight, height = innerHeight
    const ratio = Math.min(devicePixelRatio || 1, 1.5)
    if (canvas.width !== Math.round(width * ratio) || canvas.height !== Math.round(tall * ratio)) {
      canvas.width = Math.round(width * ratio); canvas.height = Math.round(tall * ratio)
    }
    const scroll = scrollY, end = plan.height - height
    // The block is sticky: moving fast, the roll is carried along a little, then it catches up.
    const pull = Math.max(-1, Math.min(1, (scroll - this.was) / dt / 2600)) * 30
    this.speed += ((pull - this.drag) * 260 - this.speed * 19) * dt
    this.drag += this.speed * dt
    const still = this.last > 0 && scroll === this.was && Math.abs(this.drag) < 0.05 && Math.abs(this.speed) < 0.5
    if (still) this.drag = this.speed = 0
    this.was = scroll
    this.last = now
    const rest = height * 0.71
    const radius = Math.max(0.8, Math.min(1.25, height / 660)) * Math.sqrt(46 ** 2 + (scroll / Math.max(end, 1)) * (82 ** 2 - 46 ** 2))
    const off = Math.max(0, Math.min(1, 1 - (end - scroll) / (height * 0.5)))
    const lean = -0.07 * Math.min(1, 520 / width)
    const wire = rest + off * off * (3 - 2 * off) * (height - rest + radius + 90) - this.drag
    this.cover.style.transform = `translateY(${wire - radius}px)`
    gl.viewport(0, 0, canvas.width, canvas.height)
    shader.use()
    const color = (name: string) => colorOf(canvas, name)
    gl.uniform2f(shader.uniform('size'), width, tall)
    gl.uniform2f(shader.uniform('page'), plan.width, plan.height)
    for (const [name, value] of Object.entries({ scroll, wire, radius, lean, bow: -this.drag * 0.8, below: height - tall })) gl.uniform1f(shader.uniform(name), value)
    if (this.colors === null) this.colors = { skin: color('skin'), shade: color('shadow'), dark: document.documentElement.dataset.theme === 'dark' ? 1 : 0 }
    gl.uniform3fv(shader.uniform('skin'), this.colors.skin)
    gl.uniform3fv(shader.uniform('shade'), this.colors.shade)
    gl.uniform1f(shader.uniform('dark'), this.colors.dark)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    if (!still) this.frame = requestAnimationFrame(this.tick)
  }

  colors: { skin: [number, number, number]; shade: [number, number, number]; dark: number } | null = null

  dispose() {
    cancelAnimationFrame(this.frame)
    removeEventListener('scroll', this.wake)
    removeEventListener('resize', this.wake)
  }
}
