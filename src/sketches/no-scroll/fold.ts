/**
 * One sheet of paper, folded like a fan and always exactly as tall as the screen.
 * Opening one pleat has to be paid for by closing the others, so nothing ever scrolls.
 */
export const apps = ['spliteasy', 'mindshift', 'lexidash', 'buszozas'] as const
export type AppId = (typeof apps)[number]
/** Pleats from the top: the statement, the apps, the weeks to come (one with words, three still folded), the foot. */
const pleats = apps.length + 6
const foot = pleats - 1, next = apps.length + 1

/** Shares of the sheet's height in the three states. `open` is the app that is open in the middle one. */
function shares(state: 0 | 1 | 2, open: number): number[] {
  const sheet = new Array<number>(pleats).fill(0.012)
  const app = (i: number) => i + 1
  if (state === 0) {
    ;[0.17, 0.115, 0.075, 0.05].forEach((share, i) => { sheet[app(i)] = share })
    sheet[next] = 0.03; sheet[foot] = 0.016
  } else if (state === 1) {
    sheet[0] = 0.085
    apps.forEach((_, i) => { sheet[app(i)] = 0.062 })
    sheet[next] = 0.03; sheet[foot] = 0.016
    sheet[app(open)] = 0
  } else {
    sheet[0] = 0.1; sheet[next] = 0.115; sheet[foot] = 0.095
  }
  const rest = 1 - sheet.reduce((a, b) => a + b, 0)
  if (state === 0) sheet[0] += rest
  else if (state === 1) sheet[app(open)] += rest
  else apps.forEach((_, i) => { sheet[app(i)] = (rest + 0.012 * apps.length) / apps.length })
  return sheet
}

const smooth = (from: number, to: number, x: number) => { const k = Math.min(1, Math.max(0, (x - from) / (to - from))); return k * k * (3 - 2 * k) }
const mix = (a: number, b: number, k: number) => a + (b - a) * k

interface Box { x: number; top: number; width: number; height: number }
interface Line { element: HTMLElement; box: Box }
interface Pleat { surface: HTMLElement; shade: HTMLElement; lines: Line[]; job: HTMLElement | null; detail: HTMLElement | null; foot: HTMLElement | null }

export type State = 0 | 1 | 2
export interface Fold { step(by: number): void; to(state: number, open?: number): void; dispose(): void }

export function createFold(root: HTMLElement, sheet: HTMLElement, first: { state: number; open: number }, settled: (state: number, open: number) => void): Fold {
  const calm = matchMedia('(prefers-reduced-motion: reduce)')
  const parts: Pleat[] = [...sheet.children].map((section) => ({
    surface: section.querySelector('.ns-surface')!,
    shade: section.querySelector('.ns-shade')!,
    lines: [...section.querySelectorAll<HTMLElement>('[data-line]')].map((element) => ({ element, box: { x: 0, top: 0, width: 1, height: 1 } })),
    job: section.querySelector('.ns-job'), detail: section.querySelector('.ns-detail'), foot: section.querySelector('.ns-foot'),
  }))
  let width = 1, height = 1, pad = 14, jobHeight = 28, natural = 1
  const names: number[] = []
  let tables: { home: number[]; app: number[][]; all: number[] } = { home: [], app: [], all: [] }
  let at: number = calm.matches || first.state !== 0 ? first.state : 1.75, goal = first.state, speed = 0, open = first.open
  const weights: number[] = apps.map((_, i) => (i === open ? 1 : 0))
  let frame = 0, last = 0, told = ''

  const measure = () => {
    const box = sheet.getBoundingClientRect()
    width = sheet.clientWidth
    height = box.height
    pad = Math.min(16, height * 0.022)
    const scale = (state: State, k = 0) => shares(state, k).map((share) => share * height)
    tables = { home: scale(0), app: apps.map((_, k) => scale(1, k)), all: scale(2) }
    natural = tables.app[0][1]
    const context = document.createElement('canvas').getContext('2d')!
    for (const { lines, job } of parts) {
      for (const line of lines) {
        const style = getComputedStyle(line.element), size = parseFloat(style.fontSize)
        context.font = `${style.fontWeight} ${size}px ${style.fontFamily}`
        const words = line.element.textContent!, spaced = 'letterSpacing' in context
        if (spaced) context.letterSpacing = `${-0.05 * size}px`
        const ink = context.measureText(words), left = -ink.actualBoundingBoxLeft
        const right = ink.actualBoundingBoxRight - (spaced ? 0 : (words.length - 1) * 0.05 * size)
        const base = (size - ink.fontBoundingBoxAscent - ink.fontBoundingBoxDescent) / 2 + ink.fontBoundingBoxAscent
        line.box = { x: left, top: base - ink.actualBoundingBoxAscent, width: right - left, height: ink.actualBoundingBoxAscent + ink.actualBoundingBoxDescent }
      }
      if (job) jobHeight = Math.max(20, job.offsetHeight)
    }
    // The name is elastic, the small text is not: whatever the text needs, at any text size, the name gives up.
    parts.forEach(({ detail }, i) => {
      if (!detail) return
      detail.style.height = 'auto'
      const free = natural - jobHeight - pad * 3.6 - detail.scrollHeight
      names[i] = Math.max(natural * 0.09, Math.min(natural * 0.34, width * 0.4, free))
      detail.style.height = `${natural - names[i] - jobHeight - pad * 3.6}px`
    })
    draw()
  }

  /** Lays a flat piece of the page onto a stretch of a folded pleat: narrower at its far edge, squeezed between two heights. */
  const lay = (element: HTMLElement, from: Box, y0: number, y1: number, half0: number, half1: number) => {
    const a = half0 / (from.width / 2), b = half1 / (from.width / 2), middle = width / 2
    const g = (a / b - 1) / from.height
    const c = (y1 * (1 + g * from.height) - y0) / from.height
    const ex = from.x + from.width / 2, ey = from.top
    element.style.transform = `matrix3d(${a},0,0,0,${middle * g},${c},0,${g},0,0,1,0,${-a * ex + middle - middle * g * ey},${y0 - c * ey},0,${1 - g * ey})`
  }

  const heights = () => {
    const k = Math.min(2.04, Math.max(-0.04, at))
    const middle = tables.home.map((_, i) => weights.reduce((sum, weight, app) => sum + weight * tables.app[app][i], 0))
    const low = k < 1, from = low ? tables.home : middle, to = low ? middle : tables.all, t = low ? k : k - 1
    return from.map((h, i) => Math.max(1, mix(h, to[i], t)))
  }

  const draw = () => {
    const tall = heights()
    const folded = tall.map((h) => 1 - Math.min(1, h / (natural * 0.62)))
    // Every second crease lies further back, and so a little narrower.
    const deep = (i: number) => (i % 2 && i > 0 && i < tall.length ? Math.min(17, width * 0.045) * Math.min(folded[i - 1], folded[i]) : 0)
    let y = 0
    tall.forEach((h, i) => {
      const part = parts[i], in0 = deep(i), in1 = deep(i + 1), top = y
      const half = (v: number, margin = 0) => (width / 2 - margin) * (1 - (2 * mix(in0, in1, v / h)) / width)
      // The surfaces overlap by a hair, so the ground never shines through a crease.
      lay(part.surface, { x: 0, top: 0, width, height: 100 }, top, top + h + 0.6, half(0), half(h))
      part.shade.style.opacity = (folded[i] * (i % 2 ? 1 : 0.12)).toFixed(3)
      const edge = Math.min(pad, h * 0.16)
      if (part.job && part.detail) {
        const opened = smooth(tables.all[1] * 1.05, natural * 0.94, h), named = smooth(tables.all[1] * 0.74, tables.all[1] * 0.98, h)
        const name = mix(h - edge * 2 - (jobHeight + 7) * named, names[i], opened)
        lay(part.lines[0].element, part.lines[0].box, top + edge, top + edge + name, half(edge, pad), half(edge + name, pad))
        part.job.style.opacity = named.toFixed(3)
        part.job.style.transform = `translate(${pad + mix(in0, in1, 0.7)}px, ${(top + edge + name + 5 + opened * pad * 0.6).toFixed(2)}px)`
        const from = edge + name + jobHeight + pad * 1.6
        part.detail.style.opacity = opened.toFixed(3)
        part.detail.style.visibility = opened < 0.02 ? 'hidden' : 'visible'
        part.detail.style.setProperty('--done', smooth(0.45, 1, opened).toFixed(3))
        const size = natural - names[i] - jobHeight - pad * 3.6
        if (opened >= 0.02) lay(part.detail, { x: 0, top: 0, width: width - 2 * pad, height: size }, top + from, top + Math.max(from + 1, h - pad), half(from, pad), half(h, pad))
      } else {
        const { length } = part.lines, gap = edge * 0.8, each = (h - edge * 2 - gap * (length - 1)) / length
        part.lines.forEach(({ element, box }, n) => {
          const start = edge + n * (each + gap)
          lay(element, box, top + start, top + start + each, half(start, pad), half(start + each, pad))
        })
        if (part.foot) { part.foot.style.opacity = smooth(tables.all[foot] * 0.7, tables.all[foot] * 0.98, h).toFixed(3); part.foot.style.transform = `translate(0, ${(top + h / 2).toFixed(2)}px) translateY(-50%)` }
      }
      y += h
    })
  }

  const tick = (now: number) => {
    frame = 0
    const dt = last ? Math.min(0.034, (now - last) / 1000) : 1 / 60
    last = now
    let busy = false
    if (!hand?.moved) {
      for (let n = 0; n < 2; n++) { speed += ((goal - at) * 150 - speed * 19) * dt / 2; at += (speed * dt) / 2 }
      if (Math.abs(goal - at) < 0.0004 && Math.abs(speed) < 0.004) { at = goal; speed = 0 } else busy = true
    }
    weights.forEach((weight, i) => {
      const to = i === open ? 1 : 0
      const near = weight + (to - weight) * (1 - Math.exp(-dt * 13))
      weights[i] = Math.abs(to - near) < 0.0008 ? to : (busy = true, near)
    })
    draw()
    if (busy) frame = requestAnimationFrame(tick)
    else tell()
  }
  const wake = () => { if (!frame) { last = 0; frame = requestAnimationFrame(tick) } }
  const tell = () => { const now = `${goal} ${open}`; if (now !== told) { told = now; settled(goal, open) } }

  const to = (state: number, app = open) => {
    // An app that is still folded away simply takes the place; only an open one hands over.
    if (app !== open && (at < 0.02 || at > 1.98)) weights.forEach((_, i) => { weights[i] = i === app ? 1 : 0 })
    open = app
    goal = Math.min(2, Math.max(0, state))
    if (calm.matches) { at = goal; speed = 0; weights.forEach((_, i) => { weights[i] = i === open ? 1 : 0 }) }
    tell()
    wake()
  }

  let hand: null | { id: number; y: number; x: number; at: number; app: number; moved: boolean; trail: { t: number; at: number }[] } = null
  let dragged = false
  const down = (event: PointerEvent) => {
    if (event.button !== 0 || hand) return
    dragged = false
    const app = Number((event.target as Element).closest<HTMLElement>('[data-app]')?.dataset.app ?? -1)
    hand = { id: event.pointerId, x: event.clientX, y: event.clientY, at, app, moved: false, trail: [] }
  }
  const move = (event: PointerEvent) => {
    if (!hand || hand.id !== event.pointerId) return
    if (!hand.moved) {
      if (Math.abs(event.clientY - hand.y) < 6) return
      hand.moved = true
      dragged = true
      root.setPointerCapture(event.pointerId)
      if (hand.app >= 0 && (at < 0.02 || at > 1.98)) { open = hand.app; weights.forEach((_, i) => { weights[i] = i === open ? 1 : 0 }) }
      hand.y = event.clientY
      hand.at = at
      speed = 0
    }
    // The big crease stays under the thumb: one for one, whichever stretch the hand is on.
    const lower = tables.home[0] - tables.app[open][0], upper = natural - tables.all[1]
    const pixels = (u: number) => (u < 1 ? u * lower : lower + (u - 1) * upper)
    const want = pixels(hand.at) - (event.clientY - hand.y)
    let u = want < lower ? want / lower : 1 + (want - lower) / upper
    if (u < 0) u = -0.04 * (1 - Math.exp(u * 6))
    if (u > 2) u = 2 + 0.04 * (1 - Math.exp((2 - u) * 6))
    at = u
    hand.trail.push({ t: event.timeStamp, at })
    if (hand.trail.length > 5) hand.trail.shift()
    wake()
  }
  const up = (event: PointerEvent) => {
    if (!hand || hand.id !== event.pointerId) return
    const { moved, trail, at: began } = hand
    hand = null
    setTimeout(() => { dragged = false })
    if (!moved) return
    const [a, b] = [trail[0], trail.at(-1)!]
    speed = a && b.t > a.t && event.timeStamp - b.t < 60 ? ((b.at - a.at) / (b.t - a.t)) * 1000 : 0
    const start = Math.round(began), pushed = at + speed * 0.16 - start
    to(start + (Math.abs(pushed) > 1.35 ? Math.sign(pushed) * 2 : Math.abs(pushed) > 0.24 ? Math.sign(pushed) : 0))
  }
  let turned = 0, quietUntil = 0
  const wheel = (event: WheelEvent) => {
    event.preventDefault()
    if (event.timeStamp < quietUntil) return
    turned = Math.sign(turned) === Math.sign(event.deltaY) ? turned + event.deltaY : event.deltaY
    if (Math.abs(turned) < 40) return
    quietUntil = event.timeStamp + 550
    to(goal + Math.sign(turned))
    turned = 0
  }
  const click = (event: MouseEvent) => { if (dragged) { event.preventDefault(); event.stopPropagation() } }
  root.addEventListener('pointerdown', down)
  root.addEventListener('pointermove', move)
  root.addEventListener('pointerup', up)
  root.addEventListener('pointercancel', up)
  root.addEventListener('wheel', wheel, { passive: false })
  root.addEventListener('click', click, true)
  const sizes = new ResizeObserver(measure)
  sizes.observe(sheet)
  measure()
  tell()
  wake()

  return {
    to, step: (by) => to(goal + by),
    dispose() {
      cancelAnimationFrame(frame)
      sizes.disconnect()
      root.removeEventListener('pointerdown', down)
      root.removeEventListener('pointermove', move)
      root.removeEventListener('pointerup', up)
      root.removeEventListener('pointercancel', up)
      root.removeEventListener('wheel', wheel)
      root.removeEventListener('click', click, true)
    },
  }
}
