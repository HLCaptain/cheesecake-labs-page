import { Light, most } from './Light'
import { things } from './things'

const last = things.length - 1
const clamp = (v: number, low: number, high: number) => Math.min(high, Math.max(low, v))

/** The light rolls; the page follows it. Tilting and dragging both only lean the page. */
export function createTilt(root: HTMLElement, stage: HTMLElement, groups: HTMLElement[], titles: HTMLElement[], changed: (index: number) => void) {
  const light = new Light(root)
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const shades = groups.map((group) => [...group.querySelectorAll<HTMLElement>('.tl-shade')])
  let width = 0, height = 0, step = 1, size = 1, middle = 0
  let index = 0
  /** Where the page is, and where the light is, both counted in apps. */
  let at = 0, atSpeed = 0, lamp = -1.1, lampSpeed = 0, rise = 0, riseSpeed = 0
  let leanX = 0, leanY = 0
  let drag: number | null = null
  let tilt: { x: number; y: number } | null = null
  let armed = true, waited = 0
  let frame = 0, before = 0, time = 10

  const measure = () => {
    const box = root.getBoundingClientRect(), place = stage.getBoundingClientRect()
    width = box.width
    height = box.height
    step = Math.min(width * 0.86, 560)
    size = Math.min(place.width / 350, place.height / 320, 1.5)
    middle = place.top - box.top + place.height / 2
    light.resize(width, height)
    wake()
  }

  const go = (next: number) => {
    next = clamp(next, 0, last)
    if (next === index) return
    index = next
    changed(index)
    wake()
  }

  const draw = () => {
    const x = (i: number) => width / 2 + (i - at) * step
    const lampAt: [number, number] = [width / 2 + (lamp - at) * step - width * 0.3, middle - 160 * size + rise * 260]
    const boxes: number[] = [], more: number[] = []
    groups.forEach((group, i) => {
      const cx = x(i)
      const seen = Math.abs(cx - width / 2) < width / 2 + 210 * size
      group.style.visibility = seen ? '' : 'hidden'
      if (!seen) return
      const near = Math.exp(-(((lampAt[0] + width * 0.3 - cx) / (step * 0.62)) ** 2))
      const turn = clamp((lampAt[0] - cx) / width, -1, 1) * 9
      group.style.transform = `translate3d(${cx.toFixed(1)}px, ${middle.toFixed(1)}px, 0) scale(${size.toFixed(3)}) perspective(700px) rotateY(${turn.toFixed(2)}deg) rotateX(${(-rise * 8).toFixed(2)}deg)`
      const shade = ((1 - near) * 0.42).toFixed(3)
      for (const element of shades[i]) element.style.opacity = shade
      for (const p of things[i].pieces) {
        if (boxes.length >= most * 4) break
        const r = (p.turn * Math.PI) / 180
        boxes.push(cx + p.x * size, middle + p.y * size, (p.w / 2) * size, (p.h / 2) * size)
        more.push(Math.cos(r), Math.sin(r), p.round * size)
      }
    })
    titles.forEach((title, i) => {
      const off = i - at
      title.style.opacity = clamp(1 - Math.abs(off) * 2.2, 0, 1).toFixed(3)
      title.style.transform = `translateX(${(off * width * 0.3).toFixed(1)}px)`
    })
    light.draw(time, at, step, lampAt, boxes, more)
  }

  const tick = (now: number) => {
    frame = 0
    if (document.hidden) return
    const dt = before ? Math.min((now - before) / 1000, 0.034) : 1 / 60
    before = now
    if (reduced.matches) {
      at = lamp = index
      rise = 0
      draw()
      return
    }
    time += dt
    if (tilt && drag === null) {
      leanX += (clamp(tilt.x / 26, -1, 1) - leanX) * Math.min(1, dt * 12)
      leanY += (clamp(tilt.y / 26, -1, 1) - leanY) * Math.min(1, dt * 12)
      // Tip it far enough and the light runs over to the next app; level it, or keep it tipped a while, for one more.
      waited += dt
      const far = Math.abs(leanX)
      if (far < 0.32) armed = true
      if (far > 0.58 && (armed || waited > 1.1)) { armed = false; waited = 0; go(index + Math.sign(leanX)) }
    } else if (drag !== null) leanX = clamp(-drag / (width * 0.5), -1, 1)
    else { leanX += -leanX * Math.min(1, dt * 14); leanY += -leanY * Math.min(1, dt * 14) }
    const edge = (index === 0 && leanX < 0) || (index === last && leanX > 0) ? 0.4 : 1
    const lampGoal = index + leanX * 0.95 * edge + Math.sin(time * 0.5) * 0.02
    const atGoal = index + leanX * (drag === null ? 0.24 : 0.42) * edge
    lampSpeed += ((lampGoal - lamp) * 60 - lampSpeed * 11) * dt
    lamp += lampSpeed * dt
    atSpeed += ((atGoal - at) * 95 - atSpeed * 17) * dt
    at += atSpeed * dt
    riseSpeed += ((leanY - rise) * 60 - riseSpeed * 11) * dt
    rise += riseSpeed * dt
    draw()
    frame = requestAnimationFrame(tick)
  }
  const wake = () => { if (!frame) { before = 0; frame = requestAnimationFrame(tick) } }

  const sizes = new ResizeObserver(measure)
  sizes.observe(root)
  const theme = new MutationObserver(() => { light.recolor(); wake() })
  theme.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
  document.addEventListener('visibilitychange', wake)

  /** However the phone is held when tilt is switched on counts as level. */
  let level: { x: number; y: number } | null = null
  let heard: (() => void) | null = null
  const turned = (event: DeviceOrientationEvent) => {
    if (event.gamma === null || event.beta === null) return
    level ??= { x: event.gamma, y: event.beta }
    tilt = { x: event.gamma - level.x, y: event.beta - level.y }
    heard?.()
  }

  return {
    go: (by: number) => go(index + by),
    drag(by: number) { drag = by; wake() },
    drop() {
      if (drag === null) return
      const by = drag
      drag = null
      if (Math.abs(by) > width * 0.16) go(index - Math.sign(by))
    },
    async tilt(on: boolean) {
      removeEventListener('deviceorientation', turned)
      tilt = level = null
      if (!on) return true
      const ask = (window.DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> } | undefined)?.requestPermission
      if (ask && (await ask().catch(() => 'denied')) !== 'granted') return false
      addEventListener('deviceorientation', turned)
      return new Promise<boolean>((done) => {
        const late = setTimeout(() => { removeEventListener('deviceorientation', turned); done(false) }, 900)
        heard = () => { clearTimeout(late); heard = null; done(true) }
      })
    },
    dispose() {
      cancelAnimationFrame(frame)
      removeEventListener('deviceorientation', turned)
      sizes.disconnect()
      theme.disconnect()
      document.removeEventListener('visibilitychange', wake)
      light.dispose()
    },
  }
}
