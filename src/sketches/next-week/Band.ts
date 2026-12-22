import { program, readColor, type Color, type GL } from '../../stage/gl'

const full = `
void main() { gl_Position = vec4(vec2((gl_VertexID << 1) & 2, gl_VertexID & 2) * 2. - 1., 0., 1.); }`

/** The band: three stretches of paint, and one of something soft that takes a thumb and takes words. */
const shader = `
out vec4 color;
uniform vec2 size; uniform float scale, time;
uniform vec3 band;   // left edge of the blank stretch, top, bottom
uniform vec2 bend;   // how far the paint is pushed ahead, and at what height
uniform vec4 thumb;  // x, y, depth, radius
uniform vec4 words;  // where the note lies
uniform float ink, sunk, bloom, strip;
uniform sampler2D note;
uniform vec3 a, b, c, d, e, f, blank, light, dark, letter, warm, cool, shade;

float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float wave(vec2 p) { return sin(p.x * 1.3 + sin(p.y * 1.7 + time * .21) * 1.4) * .5 + sin(p.y * 1.1 - time * .17 + sin(p.x * 2.1) * 1.2) * .5; }
float edge(float y) { float k = (y - bend.y) / 130.; return band.x + bend.x * exp(-k * k) + sin(y * .012 + time * .3) * 3.; }
vec3 read(vec2 p) {
  vec2 q = (p - words.xy) / words.zw;
  if (q.x < 0. || q.y < 0. || q.x > 1. || q.y > 1.) return vec3(0.);
  return texture(note, q).rgb;
}
float least(float a, float b) { float k = max(34. - abs(a - b), 0.) / 34.; return min(a, b) - k * k * 8.5; }
float height(vec2 p) {
  float inside = least(p.x - edge(p.y), min(p.y - band.y, band.z - p.y));
  float k = clamp(inside / 30., 0., 1.);
  float h = 19. * sqrt(1. - (1. - k) * (1. - k));
  vec2 t = (p - thumb.xy) / thumb.w;
  float r = dot(t, t);
  h -= thumb.z * (exp(-r * 1.6) - .22 * exp(-(r - 1.9) * (r - 1.9) * 1.4));
  vec3 n = read(p);
  return h - sunk * (n.r * 1.4 + n.g * 5.2 - n.b * 4.);
}
void main() {
  vec2 p = vec2(gl_FragCoord.x, size.y * scale - gl_FragCoord.y) / scale;
  float cover = smoothstep(-.6, .6, p.y - band.y) * smoothstep(-.6, .6, band.z - p.y);
  if (cover <= 0.) {
    // What the band throws on the page.
    float under = p.y - band.z;
    color = vec4(shade, 1.) * (under > 0. ? .3 * exp(-under / 7.) : 0.);
    return;
  }
  float x = edge(p.y);
  // Paint: every stretch has two hues, and neighbours melt into each other.
  vec2 w = p / 210.;
  float at = (p.x - x) / strip + wave(vec2(w.x, w.y * 1.6)) * .22;
  float m = smoothstep(-.5, .9, wave(vec2(p.x / 170., p.y / 95.) + 3.));
  vec3 one = mix(a, b, m), two = mix(c, d, m), three = mix(e, f, m);
  vec3 paint = sqrt(mix(mix(one * one, two * two, smoothstep(-2.4, -1.6, at)), three * three, smoothstep(-1.4, -.6, at)));
  paint *= 1. - .16 * smoothstep(-26., 0., p.x - x);
  // The soft stretch.
  float o = 1.;
  float h = height(p);
  vec3 n = normalize(vec3(height(p - vec2(o, 0.)) - height(p + vec2(o, 0.)), height(p - vec2(0., o)) - height(p + vec2(0., o)), 2.6 * o));
  float lit = dot(n, normalize(vec3(-.5, -.75, 1.05)));
  float flatLit = .755;
  vec3 stuff = blank;
  vec2 mid = words.xy + words.zw * vec2(.3, .4);
  float grown = bloom * 1.5 * max(size.x, size.y);
  float reach = smoothstep(0., 170., grown - length((p - mid) * vec2(.8, 1.)) + wave(w * 1.6) * 60.);
  stuff = mix(stuff, mix(warm, cool, smoothstep(-.6, .7, wave(w * .9 + 1.) + (p.x - x) / size.x - .4)), reach * step(.001, bloom));
  stuff = mix(stuff, dark, clamp((flatLit - lit) * .95, 0., .7));
  stuff = mix(stuff, light, clamp((lit - flatLit) * 2.2, 0., .85));
  vec3 mark = read(p);
  stuff = mix(stuff, letter, mark.r * ink);
  vec3 all = mix(paint, stuff, smoothstep(-.6, .6, p.x - x));
  color = vec4(all + (hash(gl_FragCoord.xy) - .5) / 128., 1.) * cover;
}`

const colors = ['a', 'b', 'c', 'd', 'e', 'f', 'blank', 'light', 'dark', 'letter', 'warm', 'cool', 'shade'] as const

/** Free space round the note in its picture, so the swelling round the letters is not cut off. */
export const room = 16

export interface Look {
  time: number
  edge: number; top: number; bottom: number; strip: number
  bend: number; bendAt: number
  thumb: [number, number, number, number]
  words: [number, number, number, number]
  ink: number; sunk: number; bloom: number
}

export class Band {
  private readonly gl: GL
  private shader
  private texture: WebGLTexture
  private sheet: HTMLCanvasElement | null = null
  private palette: Record<string, Color> = {}
  private width = 1
  private height = 1
  private scale = 1

  private readonly canvas = document.createElement('canvas')

  constructor(root: HTMLElement) {
    const { canvas } = this
    canvas.setAttribute('aria-hidden', 'true')
    root.prepend(canvas)
    const gl = canvas.getContext('webgl2', { alpha: true, antialias: false, powerPreference: 'high-performance' })
    if (!gl) throw new Error('no WebGL 2')
    this.gl = gl
    this.shader = program(gl, full, shader)
    this.texture = gl.createTexture()
    gl.bindVertexArray(gl.createVertexArray())
    this.write(null, 1, 1)
    // A phone may take the graphics context away in the background; everything is made again when it returns.
    canvas.addEventListener('webglcontextlost', (event) => { event.preventDefault(); canvas.style.visibility = 'hidden' })
    canvas.addEventListener('webglcontextrestored', () => {
      this.shader = program(gl, full, shader)
      this.texture = gl.createTexture()
      gl.bindVertexArray(gl.createVertexArray())
      this.upload()
      canvas.style.visibility = ''
    })
    this.recolor()
  }

  recolor() {
    for (const name of colors) this.palette[name] = readColor(this.canvas, `--nw-${name}`)
  }

  resize(width: number, height: number) {
    this.width = width
    this.height = height
    this.scale = Math.min(devicePixelRatio || 1, 2)
    this.canvas.width = Math.round(width * this.scale)
    this.canvas.height = Math.round(height * this.scale)
  }

  /** Takes over the note exactly as the page has set it: the same lines at the same places. */
  write(page: HTMLElement | null, width: number, height: number) {
    const fine = 2
    if (page) { width += 2 * room; height += 2 * room }
    const make = (by: number) => {
      const sheet = document.createElement('canvas')
      sheet.width = Math.max(1, Math.round(width * by))
      sheet.height = Math.max(1, Math.round(height * by))
      return sheet
    }
    const sheet = make(fine)
    const pen = sheet.getContext('2d')!
    pen.fillStyle = '#000'
    pen.fillRect(0, 0, sheet.width, sheet.height)
    const text = page?.firstChild
    if (page && text?.textContent) {
      const style = getComputedStyle(page)
      const box = page.getBoundingClientRect()
      const sharp = make(fine)
      const quill = sharp.getContext('2d')!
      quill.scale(fine, fine)
      quill.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`
      quill.fillStyle = '#fff'
      const rise = quill.measureText('H').fontBoundingBoxAscent
      const range = document.createRange()
      for (const word of text.textContent.matchAll(/\S+/g)) {
        // A word longer than the line is broken by the page, so ask for each piece.
        let from = word.index
        const end = from + word[0].length
        while (from < end) {
          range.setStart(text, from)
          range.setEnd(text, from + 1)
          const first = range.getBoundingClientRect()
          let to = from + 1
          while (to < end) {
            range.setStart(text, to)
            range.setEnd(text, to + 1)
            if (range.getBoundingClientRect().top > first.top + 4) break
            to++
          }
          quill.fillText(text.textContent.slice(from, to), first.left - box.left + room, first.top - box.top + rise + room)
          from = to
        }
      }
      // Red: the letters. Green and blue: the same, ever softer, for the walls of the dent and the swelling round it.
      const layer = (source: HTMLCanvasElement, tint: string) => {
        const copy = make(fine)
        const brush = copy.getContext('2d')!
        brush.imageSmoothingQuality = 'high'
        brush.drawImage(source, 0, 0, copy.width, copy.height)
        brush.globalCompositeOperation = 'source-in'
        brush.fillStyle = tint
        brush.fillRect(0, 0, copy.width, copy.height)
        pen.globalCompositeOperation = 'lighter'
        pen.drawImage(copy, 0, 0)
      }
      const soften = (by: number) => {
        const small = make(by)
        const brush = small.getContext('2d')!
        brush.imageSmoothingQuality = 'high'
        brush.drawImage(sharp, 0, 0, small.width, small.height)
        return small
      }
      layer(sharp, '#f00')
      layer(soften(0.5), '#0f0')
      layer(soften(0.14), '#00f')
    }
    this.sheet = sheet
    this.upload()
  }

  private upload() {
    const { gl } = this
    gl.bindTexture(gl.TEXTURE_2D, this.texture)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.sheet!)
    for (const [name, value] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, name, value)
  }

  draw(look: Look) {
    const { gl, shader: s } = this
    if (gl.isContextLost()) return
    gl.viewport(0, 0, this.canvas.width, this.canvas.height)
    s.use()
    gl.uniform2f(s.uniform('size'), this.width, this.height)
    gl.uniform1f(s.uniform('scale'), this.scale)
    gl.uniform3f(s.uniform('band'), look.edge, look.top, look.bottom)
    gl.uniform2f(s.uniform('bend'), look.bend, look.bendAt)
    gl.uniform4f(s.uniform('thumb'), ...look.thumb)
    gl.uniform4f(s.uniform('words'), ...look.words)
    for (const name of ['time', 'ink', 'sunk', 'bloom', 'strip'] as const) gl.uniform1f(s.uniform(name), look[name])
    for (const name of colors) gl.uniform3fv(s.uniform(name), this.palette[name])
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }

  dispose() {
    this.canvas.remove()
    this.gl.getExtension('WEBGL_lose_context')?.loseContext()
  }
}
