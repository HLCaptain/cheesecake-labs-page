import type { Color } from '../../stage/gl'

/** Thirty bars of light. What an app does is where they stand before the hold, and where after it. */
export const count = 30
export const stride = 20
export type JobId = 'split' | 'quiet' | 'word' | 'card'

export interface Bench {
  width: number
  /** Middle of the band and half its height, in CSS pixels. */
  middle: number
  half: number
  time: number
  /** Seconds since the hold was full; 0 before that. */
  since: number
  color(name: string): Color
}

const seeded = (n: number) => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x) }
const mix = (a: number, b: number, k: number) => a + (b - a) * k
export const soft = (k: number) => k * k * (3 - 2 * k)
const blend = (a: Color, b: Color, k: number): Color => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)]

// Whose bar it is, fifteen each, thoroughly mixed.
const owner = [0, 1, 1, 0, 1, 0, 0, 1, 0, 1, 1, 1, 0, 0, 1, 0, 1, 0, 0, 1, 1, 0, 1, 0, 1, 1, 0, 0, 1, 0]
const rank = owner.map((who, i) => owner.slice(0, i).filter((other) => other === who).length)
// Where the five pieces lie before they are a word: x and y as shares of the band, and the angle.
const lying = [[0.62, -0.62, 0.5], [0.13, 0.5, -0.7], [0.88, 0.42, 0.9], [0.3, -0.5, -0.35], [0.5, 0.56, 0.25]]

/** How far bar `i` has come when the hold is at `h`: the light nearest the thumb answers first. */
export function progress(job: JobId, i: number, h: number, press: number) {
  if (job === 'card') return h
  const at = job === 'word' ? (Math.floor(i / 6) + 0.5) / 5 : (i + 0.5) / count
  const spread = job === 'word' ? 0.68 : 0.5
  const late = job === 'word' ? Math.floor(i / 6) / 4 : Math.min(1, Math.abs(at - press) / Math.max(press, 1 - press))
  return Math.max(0, Math.min(1, (h - late * spread) / (1 - spread)))
}

export function place(job: JobId, i: number, p: number, bench: Bench, out: Float32Array) {
  const { width, middle, half, time, since, color } = bench
  const slot = width / count
  let x = 0, y = middle, offset = 0, angle = 0, turn = 0, w = 0, h = 0, own = 0, corner = 0, card = 0, at = 0, whole = 0
  let top: Color, foot: Color
  const k = soft(p)
  if (job === 'split') {
    const who = owner[i], gap = Math.max(16, width * 0.05), edge = width * 0.05128
    const share = Math.min((width - gap) / 2 - edge, half * 2.3)
    const to = width / 2 + (who ? gap / 2 + (rank[i] + 0.5) * share / 15 : -gap / 2 - (14.5 - rank[i]) * share / 15)
    x = mix((i + 0.5) * slot, to, k)
    y += Math.sin(p * Math.PI) * half * 0.34 * (who ? 1 : -1)
    w = mix(slot / 2 - 1.5, share / 30 + 0.6, k)
    h = half * mix(0.5 + 0.2 * Math.sin(i * 1.7), 0.72, k) * (1 - 0.35 * Math.sin(p * Math.PI))
    const joined = soft(Math.max(0, p * 3 - 2))
    own = mix(w, 0, joined)
    // Until they meet, the shape they will fuse into is far too wide to cut them.
    at = (rank[i] - 7) * share / 15
    whole = share / 2 + (1 - joined) * width; corner = Math.min(26, share / 4)
    top = color(who ? 'two-top' : 'one-top'); foot = color(who ? 'two' : 'one')
  } else if (job === 'quiet') {
    const loud = Math.abs(Math.sin(time * (7 + seeded(i) * 9) + i * 2.3)) * 0.7 + 0.3 * seeded(i + Math.floor(time * 11))
    x = (i + 0.5) * slot
    y += Math.sin(time * 0.7 + i * 0.21) * half * 0.05 * k
    angle = Math.atan(Math.cos(time * 0.7 + i * 0.21) * 0.21 * half * 0.05 / slot) * soft(Math.max(0, p * 4 - 3))
    // Its neighbours close the line where the one light has left it.
    if (i === 20 || i === 22) x += (i === 20 ? 0.25 : -0.25) * slot * k
    w = mix(slot / 2 - 1.5, slot / 2 + (i === 20 || i === 22 ? slot * 0.25 + 2 : 2.5), k)
    h = mix(half * (0.16 + 0.84 * loud), 4, k)
    // One light is left over: the one good thing to do instead.
    if (i === 21) {
      const rise = soft(Math.max(0, Math.min(1, p * 2 - 1))), r = Math.min(half * 0.36, 44)
      angle = 0; w = mix(w, r, rise); h = mix(h, r, rise); y -= (r + 10) * rise
    }
    own = mix(Math.min(w, h), i === 21 ? Math.min(w, h) : 1, soft(Math.max(0, p * 4 - 3))); whole = 400
    const hue = soft(Math.max(0, p * 2.2 - 1.2))
    const hot = ['noise-1', 'noise-2', 'noise-3', 'noise-4'][Math.floor(seeded(i + 40) * 4)]
    const rest = i === 21 ? 'habit' : 'calm'
    top = blend(color(hot + '-top'), color(rest + '-top'), hue); foot = blend(color(hot), color(rest), hue)
  } else if (job === 'word') {
    const tile = Math.floor(i / 6), part = i % 6
    const edge = width * 0.05128, gap = 8, side = Math.min((width - 2 * edge - 4 * gap) / 5, half * 0.95)
    const [fx, fy, turned] = lying[tile]
    // A piece jumps the last bit into its place, as a magnet does.
    const jump = p < 0.7 ? soft(p / 0.7) * 0.8 : 0.8 + 0.2 * (1 - (1 - (p - 0.7) / 0.3) ** 3)
    const drift = 1 - jump
    x = mix(fx * width, width / 2 + (tile - 2) * (side + gap), jump)
    y = middle + fy * half * drift + Math.sin(time * 1.1 + tile * 2) * 5 * drift
    // The finished word is read once, piece by piece.
    const beat = since * 2.6 - tile * 0.28
    if (beat > 0 && beat < 1) y -= Math.sin(beat * Math.PI) * half * 0.26
    angle = (turned + Math.sin(time * 0.8 + tile) * 0.08) * drift
    offset = (part - 2.5) * side / 6
    w = side / 12 + 0.6; h = side / 2
    at = offset; whole = side / 2; corner = 15
    const placed = soft(Math.max(0, p * 5 - 4))
    top = blend(color('found-top'), color('placed-top'), placed); foot = blend(color('found'), color('placed'), placed)
  } else {
    const which = Math.floor(i / 10), part = i % 10
    const tall = half * 0.86, wide = tall * 0.7
    x = width / 2 + (which - 1) * (wide * 2 + 22)
    offset = (part - 4.5) * wide / 5
    w = wide / 10 + 0.6; h = tall
    at = offset; whole = wide; corner = 22
    if (which === 1) { turn = Math.PI * soft(p); card = 1; y -= Math.sin(p * Math.PI) * 14 }
    top = color(part % 2 ? 'back-top' : 'back-2-top'); foot = color(part % 2 ? 'back' : 'back-2')
  }
  out.set([x, y, offset, angle, w, h, own, corner, ...top, turn, ...foot, card, at, whole, 0, 0], i * stride)
}
