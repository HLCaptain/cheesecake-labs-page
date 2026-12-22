import { Sky, type Front } from './Sky'
import type { Memory } from './records'

interface Letter { char: string; x: number; y: number; size: number; weight: number; width: number; slant: number; climb: number }
interface Box { x: number; y: number; w: number; h: number; turn: number }
interface Word { element: HTMLElement; x: number; y: number }
interface Setting { letters: Letter[]; pieces: Box[]; words: Word[] }

interface Parts {
  root: HTMLElement
  sky: HTMLElement
  ink: HTMLCanvasElement
  band: HTMLInputElement
  /** Bottom of the header and top of the app's line: the title and the object share what is between. */
  line: HTMLElement
  memories: Memory[]
  arrived(index: number): void
}

const mix = (a: number, b: number, k: number) => a + (b - a) * k
const clamp = (v: number, low = 0, high = 1) => Math.min(high, Math.max(low, v))
const smooth = (k: number) => k * k * (3 - 2 * k)
const margin = 190
const family = "'Lexend Deca Variable', system-ui, sans-serif"

export function createPage({ root, sky: host, ink, band, line, memories, arrived }: Parts) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const pen = ink.getContext('2d')!
  const last = memories.length - 1
  const faces = memories.map(({ id }) => [...root.querySelectorAll<HTMLElement>(`[data-pieces='${id}'] > *`)])
  const lines = memories.map(({ id }) => root.querySelector<HTMLElement>(`[data-line='${id}']`)!)
  let sky: Sky | null = null
  try { sky = new Sky(host, memories) } catch (error) { console.error(error) /* The plain gradient of the page stays. */ }

  let width = 1, height = 1, ratio = 1
  let settings: Setting[] = []
  let type = '#000'
  /** Where the page is between its memories: 1.4 is 40 percent of the way from the second to the third. */
  let p = last
  let goal = last
  let speed = 0
  let resting = -1
  let bend = 0, bendSpeed = 0, heldY = 300, push = 0
  let hand: { x: number; from: number; low: number; pull: number } | null = null
  let banded = false
  let give = 0
  let frame = 0, before = 0, time = 60, odd = false
  let shown = true
  let script: { p: number; hold: number }[] = []
  let wait = 0

  const span = () => width + 2 * margin
  const frontOf = (f: number) => width + margin - f * span()

  /** Sets the title in an app's manner, as large as its place allows. */
  function set({ title }: Memory, x: number, y: number, w: number, h: number): { letters: Letter[]; bottom: number; top: number } {
    pen.setTransform(1, 0, 0, 1, 0, 0)
    pen.font = `${title.weight} 100px ${family}`
    pen.letterSpacing = '-5px'
    pen.textAlign = 'left'
    const widths = title.lines.map((text) => pen.measureText(text).width * title.width)
    const lean = Math.tan((title.slant * Math.PI) / 180), rise = Math.sin((-title.climb * Math.PI) / 180)
    const leading = 0.94
    const longest = Math.max(...widths)
    const size = Math.min(w / (longest + Math.abs(lean) * 72), h / (title.lines.length * leading * 100 + Math.abs(rise) * longest)) * 100
    const scale = size / 100
    const letters: Letter[] = []
    const total = size * leading * title.lines.length
    title.lines.forEach((text, i) => {
      const room = w - Math.abs(lean) * 72 * scale - widths[i] * scale
      const start = x + (lean < 0 ? -lean * 72 * scale : 0) + room * title.side[i]
      const base = y + rise * longest * scale + size * leading * (i + 0.8)
      ;[...text].forEach((char, j) => {
        if (char === ' ') return
        const from = pen.measureText(text.slice(0, j)).width, own = pen.measureText(char).width
        const at = (from + own / 2) * title.width * scale
        letters.push({ char, x: start + at, y: base - rise * at, size, weight: title.weight, width: title.width, slant: lean, climb: (title.climb * Math.PI) / 180 })
      })
    })
    return { letters, top: y, bottom: y + total + rise * longest * scale }
  }

  function measure() {
    const box = root.getBoundingClientRect()
    width = box.width
    height = box.height
    ratio = Math.min(devicePixelRatio || 1, 2)
    ink.width = Math.round(width * ratio)
    ink.height = Math.round(height * ratio)
    const gutter = width * 0.05128
    const top = 60, foot = line.getBoundingClientRect().top - box.top - 14
    const wide = width / height > 1.25
    settings = memories.map((memory, m) => {
      const first = memory.title.place === 'top'
      const room = foot - top
      let letters: Letter[], area: Box
      if (wide) {
        const half = (width - gutter * 3) / 2
        const x = first ? gutter : gutter * 2 + half
        const trial = set(memory, x, top, half, room)
        const slack = room - (trial.bottom - trial.top)
        letters = trial.letters.map((letter) => ({ ...letter, y: letter.y + (first ? slack * 0.12 : slack * 0.8) }))
        area = { x: first ? gutter * 2 + half : gutter, y: top + 20, w: half, h: room - 40, turn: 0 }
      } else {
        const trial = set(memory, gutter, top, width - gutter * 2, room * 0.52)
        const tall = trial.bottom - trial.top
        letters = first ? trial.letters : trial.letters.map((letter) => ({ ...letter, y: letter.y + room - tall }))
        area = { x: gutter, y: first ? trial.bottom + 14 : top + 6, w: width - gutter * 2, h: room - tall - 24, turn: 0 }
      }
      const w = Math.min(area.w, area.h * memory.shape, 520), h = w / memory.shape
      const left = area.x + (area.w - w) / 2, up = area.y + (area.h - h) / 2
      const pieces = memory.pieces.map(({ at: [x, y, pw, ph, turn = 0] }, i) => {
        const element = faces[m][i]
        element.style.width = `${pw * w}px`
        element.style.height = `${ph * h}px`
        element.style.fontSize = `${Math.min(w / 21, 24)}px`
        return { x: left + (x + pw / 2) * w, y: up + (y + ph / 2) * h, w: pw * w, h: ph * h, turn }
      })
      const words = [...lines[m].querySelectorAll<HTMLElement>('i')].map((element) => {
        element.style.transform = ''
        const place = element.getBoundingClientRect()
        return { element, x: place.left - box.left + place.width / 2, y: place.top - box.top }
      })
      return { letters, pieces, words }
    })
    sky?.resize(width, height, ratio)
    resting = -1
    wake()
  }

  function recolor() {
    type = getComputedStyle(root).color
    sky?.recolor(memories)
    resting = -1
    wake()
  }

  const front: Front = { x: 0, tilt: 0, bend: 0, held: 0, push: 0 }
  /** How far something at (x, y) has been turned: 0 before the front, 1 behind it. */
  const passed = (x: number, y: number, soft: number) => {
    const v = (y - heldY) / height
    return clamp((x - (front.x + front.tilt * (y / height - 0.5) + bend * v * v * 2)) / soft / 2 + 0.5)
  }

  function letters(a: Setting, b: Setting) {
    pen.setTransform(1, 0, 0, 1, 0, 0)
    pen.clearRect(0, 0, ink.width, ink.height)
    pen.fillStyle = type
    pen.textAlign = 'center'
    pen.letterSpacing = '0px'
    a.letters.forEach((one, i) => {
      const two = b.letters[i]
      const raw = passed((one.x + two.x) / 2, (one.y + two.y) / 2, 95)
      const k = smooth(raw), lift = 4 * k * (1 - k)
      const size = (mix(one.size, two.size, k) / 100) * ratio
      const turn = mix(one.climb, two.climb, k) + push * lift * 0.22
      const wide = mix(one.width, two.width, k), lean = mix(one.slant, two.slant, k) - push * lift * 0.35
      const c = Math.cos(turn) * size, s = Math.sin(turn) * size
      pen.setTransform(c * wide, s * wide, -c * lean - s, -s * lean + c, (mix(one.x, two.x, k) + give) * ratio, mix(one.y, two.y, k) * ratio)
      pen.font = `${Math.round(mix(one.weight, two.weight, k) / 10) * 10} 100px ${family}`
      // Leaning letters turn about their waist, not their feet.
      pen.fillText(one.char, lean * 36, 0)
    })
  }

  function pieces(left: number, right: number) {
    const a = settings[left].pieces, b = settings[right].pieces
    a.forEach((one, i) => {
      const two = b[i]
      const k = left === right ? 0 : smooth(passed((one.x + two.x) / 2, (one.y + two.y) / 2, 120))
      const h = mix(one.h, two.h, k)
      const lift = 4 * k * (1 - k)
      // The faces swap edge on, where only their heights have to agree; no word is ever squeezed.
      const spin = k < 0.5 ? 90 * (1 - (1 - 2 * k) ** 1.4) : 180 - 90 * (1 - (2 * k - 1) ** 1.4)
      const place = `translate(${(mix(one.x, two.x, k) + give).toFixed(2)}px, ${(mix(one.y, two.y, k) - lift * 18).toFixed(2)}px) rotate(${(mix(one.turn, two.turn, k) + lift * push * 6).toFixed(2)}deg)`
      for (const [face, own, angle, seen] of [[faces[left][i], one, spin, k < 0.5], [faces[right][i], two, spin - 180, k >= 0.5]] as const) {
        if (left === right && angle) continue
        face.style.opacity = seen ? '1' : '0'
        face.style.transform = `${place} perspective(900px) rotateY(${(-angle).toFixed(2)}deg) scale(${(h / own.h).toFixed(4)}) translate(-50%, -50%)`
      }
    })
  }

  function words(left: number, right: number) {
    for (const [m, leaving] of [[left, true], [right, false]] as const) {
      if (left === right && !leaving) continue
      for (const { element, x, y } of settings[m].words) {
        const k = left === right ? 0 : passed(x, y, 60)
        const off = leaving ? clamp(k * 2) : clamp(2 - k * 2)
        element.style.opacity = (1 - off).toFixed(3)
        element.style.transform = `translate(${(give + off * (leaving ? 14 : -14)).toFixed(2)}px, ${(off * off * 9).toFixed(2)}px)`
      }
    }
  }

  function draw(moving: boolean) {
    const left = Math.min(Math.floor(p + 1e-6), last)
    const f = p - left
    const right = f < 1e-4 ? left : left + 1
    front.x = right === left ? width + 2000 : frontOf(f)
    front.tilt = Math.min(width * 0.3, 160)
    front.bend = bend
    front.held = heldY
    front.push = push
    if (moving || resting !== left) {
      faces.forEach((set, m) => set.forEach((face) => { if (m !== left && m !== right) face.style.opacity = '0' }))
      settings.forEach(({ words }, m) => { if (m !== left && m !== right) for (const { element } of words) element.style.opacity = '0' })
      letters(settings[left], settings[right])
      pieces(left, right)
      words(left, right)
      if (!banded) band.value = String(p)
      root.style.setProperty('--p', String(p / last))
    }
    sky?.draw(left, right, front, time)
    if (right === left && !moving && resting !== left) {
      resting = left
      arrived(left)
    } else if (moving) resting = -1
  }

  function step(dt: number) {
    const from = p
    let moving = true
    if (hand) {
      // The front starts at the edge of the page and is under the thumb within a few steps.
      const { x, from: start, low, pull } = hand
      const travelled = x - start
      if (Number.isNaN(low)) {
        // Held, not moved yet.
      } else if (low < 0 || low >= last) {
        const goalGive = Math.sign(travelled) * 34 * (1 - Math.exp(-Math.abs(travelled) / 120))
        give += (goalGive - give) * Math.min(1, dt * 30)
        p = low < 0 ? 0 : last
      } else {
        const at = x + pull * Math.exp(-Math.abs(travelled) / 60)
        const want = low + clamp((width + margin - at) / span())
        p += (want - p) * (reduced.matches ? 1 : Math.min(1, dt * 34))
      }
    } else if (banded) {
      p += (goal - p) * Math.min(1, dt * 24)
    } else if (Math.abs(goal - p) > 0.002 || Math.abs(speed) > 0.03) {
      const far = Math.max(1, Math.abs(goal - p))
      speed += ((goal - p) * 42 - speed * 12.4 / Math.sqrt(far)) * dt
      p = clamp(p + speed * dt, 0, last)
    } else {
      p = goal
      speed = 0
      if (script.length && (wait -= dt) <= 0) { const next = script.shift()!; goal = next.p; wait = next.hold }
      moving = false
    }
    if (!hand && give) { give *= Math.exp(-dt * 11); if (Math.abs(give) < 0.1) give = 0; moving = true }
    const rate = ((p - from) * -span()) / Math.max(dt, 0.004)
    push += (clamp(rate / 900, -1, 1) - push) * Math.min(1, dt * 12)
    bendSpeed += ((clamp(-rate * 0.16, -260, 260) - bend) * 130 - bendSpeed * 13) * dt
    bend += bendSpeed * dt
    if (p === Math.round(p) && !hand) { bend *= 0.9; push *= 0.9 }
    return moving
  }

  function tick(now: number) {
    frame = 0
    if (!shown || document.hidden || !settings.length) return
    const dt = before ? Math.min((now - before) / 1000, 0.04) : 1 / 60
    before = now
    const moving = step(dt)
    if (!reduced.matches) time += dt
    odd = !odd
    if (moving || resting < 0 || odd) draw(moving)
    // With still air there is nothing left to draw once the page has settled.
    if (reduced.matches && !moving && resting >= 0) return
    frame = requestAnimationFrame(tick)
  }

  function wake() {
    if (frame || !shown || document.hidden) return
    before = 0
    frame = requestAnimationFrame(tick)
  }

  function go(to: number) {
    script = []
    goal = clamp(Math.round(to), 0, last)
    if (reduced.matches) p = goal
    resting = -1
    wake()
  }

  let track: { t: number; x: number }[] = []
  const press = (x: number, y: number) => {
    script = []
    speed = 0
    const low = Math.floor(p), f = p - low
    const flying = f > 0.001 && f < 0.999
    if (!flying) p = Math.round(p)
    hand = { x, from: x, low: flying ? low : NaN, pull: flying ? frontOf(f) - x : 0 }
    heldY = y
    track = [{ t: performance.now(), x }]
    wake()
  }
  const drag = (x: number, y: number) => {
    if (!hand) return
    if (Number.isNaN(hand.low)) {
      if (Math.abs(x - hand.from) < 1) return
      // From rest the direction decides which edge the front comes in from.
      const back = x > hand.from
      hand.low = back ? p - 1 : p
      hand.pull = back ? -margin - hand.from : width + margin - hand.from
    }
    hand.x = x
    heldY += (y - heldY) * 0.3
    track.push({ t: performance.now(), x })
    if (track.length > 6) track.shift()
    resting = -1
    wake()
  }
  const release = () => {
    if (!hand) return
    const { low } = hand
    hand = null
    const first = track[0], end = track[track.length - 1]
    const pace = performance.now() - end.t > 90 ? 0 : (end.x - first.x) / Math.max(8, end.t - first.t)
    if (Number.isNaN(low) || low < 0 || low >= last) goal = Math.round(p)
    else goal = Math.abs(pace) > 0.25 ? (pace < 0 ? low + 1 : low) : Math.round(p)
    speed = clamp((-pace * 1000) / span(), -5, 5)
    if (reduced.matches) { p = goal; speed = 0 }
    wake()
  }

  const sizes = new ResizeObserver(measure)
  sizes.observe(root)
  const theme = new MutationObserver(recolor)
  theme.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
  const seen = new IntersectionObserver(([entry]) => { shown = entry.isIntersecting; wake() })
  seen.observe(root)
  document.addEventListener('visibilitychange', wake)
  recolor()

  // Untouched, the page looks back once, a third of the way, and returns.
  if (!reduced.matches) { script = [{ p: last - 0.5, hold: 0.25 }, { p: last, hold: 0 }]; wait = 1.4 }

  return {
    press, drag, release, go,
    here: () => Math.round(goal),
    slide(value: number) { script = []; banded = true; goal = value; resting = -1; wake() },
    letGo() { if (banded) { banded = false; go(goal) } },
    dispose() {
      cancelAnimationFrame(frame)
      sizes.disconnect(); theme.disconnect(); seen.disconnect()
      document.removeEventListener('visibilitychange', wake)
      sky?.dispose()
    },
  }
}
