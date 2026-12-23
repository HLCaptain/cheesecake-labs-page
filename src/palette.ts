import { apps } from './apps/apps'

/**
 * The apps' colours, as tokens: lightness and chroma per theme here, one hue per app in
 * src/apps/apps.ts. Everything is mixed in OKLab, so a half-way colour is a real half-way.
 * The studio's own tint and the colours that belong to no app are in src/tokens.css.
 */
export type Theme = 'light' | 'dark'
export type Lab = [number, number, number]

/** OKLab to linear sRGB (Ottosson). The fields call this and `mix` for every pixel, so both can write into a colour that is there already. */
export const linear = (color: Lab, into: Lab = [0, 0, 0]): Lab => {
  const L = color[0]
  const a = color[1]
  const b = color[2]
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3
  into[0] = 4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s
  into[1] = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s
  into[2] = -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s
  return into
}

const gamma = Uint8ClampedArray.from({ length: 4097 }, (_, i) => {
  const v = i / 4096
  return Math.round(255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055))
})
/** One linear channel as an 8-bit sRGB value. */
export const toByte = (v: number) => gamma[(Math.min(Math.max(v, 0), 1) * 4096 + 0.5) | 0]

const hex = (color: Lab) => '#' + linear(color).map((v) => toByte(v).toString(16).padStart(2, '0')).join('')

/** OKLCH to OKLab, chroma eased back until sRGB can show it. */
function lch(L: number, C: number, hue: number): Lab {
  const h = (hue * Math.PI) / 180
  for (;;) {
    const color: Lab = [L, C * Math.cos(h), C * Math.sin(h)]
    if (C < 0.004 || linear(color).every((v) => v >= -0.001 && v <= 1.001)) return color
    C *= 0.96
  }
}

/**
 * Two themes from the same hues, each made for its own light, not inverted. Pairs are [L, C].
 * Of the four lights the third value turns the hue; 'next' leans it toward the next app's.
 */
const themes = {
  light: {
    base: [0.95, 0.045], ink: [0.21, 0.06], acc: [0.5, 0.16], paper: [0.975, 0.012], dot: [0.68, 0.17], glow: [0.93, 0.13],
    lights: [[0.82, 0.19, 0], [0.89, 0.13, 'next'], [0.6, 0.22, -24], [0.985, 0.02, 0]],
  },
  dark: {
    base: [0.235, 0.062], ink: [0.965, 0.016], acc: [0.8, 0.13], paper: [0.15, 0.012], dot: [0.74, 0.15], glow: [0.58, 0.17],
    lights: [[0.54, 0.16, 0], [0.37, 0.12, 0], [0.62, 0.15, 18], [0.17, 0.03, 0]],
  },
} as const

/** The lightness of the line where two apps' colours meet, and the strength of the field's grain. */
export const seamLight = { light: 0.985, dark: 0.74 }
export const grainAlpha = { light: [2, 3], dark: [3, 4] }

/** One soft light of a field: its home on the first screen (0 to 1), radius and weight, and where it has drifted to. */
export interface Light {
  color: Lab
  homeX: number
  homeY: number
  radius: number
  weight: number
  phase: number
  speed: number
  x: number
  y: number
  r: number
}

export interface Palette {
  base: Lab
  ink: Lab
  acc: Lab
  paper: Lab
  glow: Lab
  dot: Lab
  lights: Light[]
}

function palette(theme: Theme, index: number, hue: number, next: number, grey = false): Palette {
  const tones = themes[theme]
  const [s, c] = [Math.sin(index * 1.9), Math.cos(index * 2.6)] // each app's own arrangement
  const lean = (((next - hue + 540) % 360) - 180) * 0.6
  const tone = (L: number, C: number, h: number) => lch(L, grey ? 0 : C, h)
  // In the dark a yellow or yellow green turns olive: the field draws that range toward gold.
  const clean = (h: number) => (theme === 'dark' && h > 84 && h < 128 ? 84 + (h - 84) * 0.3 : h)
  const side = theme === 'dark' && hue > 55 && hue < 130 ? -1 : 1
  const homes = [
    [0.72 + 0.06 * s, 0.14 + 0.06 * c, 0.5, 1.6],
    [0.08 - 0.05 * c, 0.02 + 0.05 * s, 0.44, 1.1],
    [1.02 + 0.03 * c, 0.56 - 0.06 * s, 0.36, 1.8],
    [0.22 + 0.05 * s, 0.68 + 0.04 * c, 0.44, 1.5],
  ]
  const plain = (key: 'ink' | 'acc' | 'paper' | 'glow' | 'dot') => tone(tones[key][0], tones[key][1], hue)
  return {
    base: tone(tones.base[0], tones.base[1], clean(hue)),
    ink: plain('ink'),
    acc: plain('acc'),
    paper: plain('paper'),
    glow: plain('glow'),
    dot: plain('dot'),
    lights: tones.lights.map(([L, C, turn], j) => {
      const [homeX, homeY, radius, weight] = homes[j]
      const h = hue + (turn === 'next' ? lean : turn === 18 ? turn * side : turn)
      return { color: tone(L, C, clean((h + 360) % 360)), homeX, homeY, radius, weight, phase: index * 1.3 + j * 2.1, speed: 0.16 + 0.03 * j, x: homeX, y: homeY, r: radius }
    }),
  }
}

/** The hue of the week in development: the studio's green. */
const presentHue = 150
const stops = (theme: Theme) => [
  ...apps.map(({ hue }, i) => palette(theme, i, hue, apps[i + 1]?.hue ?? hue - 40)),
  palette(theme, apps.length, presentHue, presentHue - 40),
]

/** One palette per stop of the dial: the apps, then the week in development. */
export const palettes = { light: stops('light'), dark: stops('dark') }
/** The same field with no colour at all, for an address that does not exist. */
export const greys = { light: palette('light', 0, apps[0].hue, apps[0].hue, true), dark: palette('dark', 0, apps[0].hue, apps[0].hue, true) }

export type Tone = 'base' | 'ink' | 'acc' | 'paper'

export const smooth = (x: number) => {
  const t = Math.min(Math.max(x, 0), 1)
  return t * t * (3 - 2 * t)
}

export const mix = (a: Lab, b: Lab, t: number, into: Lab = [0, 0, 0]): Lab => {
  into[0] = a[0] + (b[0] - a[0]) * t
  into[1] = a[1] + (b[1] - a[1]) * t
  into[2] = a[2] + (b[2] - a[2]) * t
  return into
}

/** A palette colour at a position of the dial, between two stops. */
export function toneAt(theme: Theme, tone: Tone, position: number) {
  const stop = Math.min(Math.floor(position), palettes[theme].length - 2)
  return hex(mix(palettes[theme][stop][tone], palettes[theme][stop + 1][tone], smooth(position - stop)))
}

const both = (stop: number, tone: Tone | 'dot') => `light-dark(${hex(palettes.light[stop][tone])}, ${hex(palettes.dark[stop][tone])})`

/** The colour that stands for an app in lists, for either theme. */
export const dotOf = (stop: number) => both(stop, 'dot')
/** The page's colours in an app's tint, for either theme. */
export const tintOf = (stop: number) => ({ '--ink': both(stop, 'ink'), '--acc': both(stop, 'acc'), '--paper': both(stop, 'paper'), '--lamp': both(stop, 'dot') })
