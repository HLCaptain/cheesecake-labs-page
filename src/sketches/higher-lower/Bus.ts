import { drawBody, drawHead, people, type Mood, type Pen } from './people'

/**
 * The back row of a night bus: the town going past, and four friends who feel every
 * start and stop. Everything is a picture that only moves or turns; a head is drawn
 * again only when its face changes.
 */
interface Friend {
  lean: number; swing: number; nod: number; tilt: number; blink: number; late: number
  whole: HTMLElement; body: HTMLCanvasElement; head: HTMLCanvasElement; face: string
}

const townWidth = 900
/** The part of a person's drawing that is kept, in its own units. */
const box = { left: -120, top: -108, width: 240, height: 350 }
const fine = (v: number, steps: number) => Math.round(v * steps) / steps

const add = <K extends keyof HTMLElementTagNameMap>(parent: HTMLElement, tag: K, name: string) => {
  const element = document.createElement(tag)
  element.className = name
  parent.append(element)
  return element
}

export interface Look { far: string; near: string; lit: string }

export class Bus {
  private readonly glass: HTMLElement
  private readonly dawnSky: HTMLElement
  private readonly towns: HTMLCanvasElement[]
  private readonly straps: { angle: number; speed: number; element: HTMLElement }[]
  private readonly friends: Friend[]
  private width = 1
  private height = 1
  private ratio = 1
  private size = 1
  private seat = 1
  private way = 0
  private clock = 0
  speed = 1
  goal = 1
  /** 0 night, 1 the sky at the last stop. */
  dawn = 0
  dawnGoal = 0
  awe = 0
  laugh = 0
  laughGoal = 0

  constructor(private readonly host: HTMLElement, private look: Look) {
    host.replaceChildren()
    this.glass = add(host, 'div', 'hl-glass')
    this.dawnSky = add(this.glass, 'div', 'hl-dawn')
    this.towns = [0, 1].map(() => add(this.glass, 'canvas', 'hl-moving'))
    this.straps = Array.from({ length: 5 }, () => ({ angle: 0, speed: 0, element: add(host, 'i', 'hl-strap hl-moving') }))
    this.friends = people.map((_, i) => {
      const whole = add(host, 'div', 'hl-friend hl-moving')
      return { lean: 0, swing: 0, nod: 0, tilt: 0, blink: 0, late: 1 + i * 0.9, whole, body: add(whole, 'canvas', ''), head: add(whole, 'canvas', 'hl-moving'), face: '' }
    })
  }

  resize(look: Look, tableTop: number) {
    this.look = look
    this.ratio = Math.min(devicePixelRatio || 1, 2)
    this.width = this.host.clientWidth
    this.height = this.host.clientHeight
    const inner = this.width - 52
    this.towns.forEach((canvas, i) => this.town(canvas, [look.far, look.near][i], [0.62, 0.4][i], [5, 11][i]))
    const spread = Math.min(inner - 8, 860)
    const size = (this.size = Math.min(spread / 4 / 116, tableTop / 222))
    this.seat = tableTop + 40 * size
    this.friends.forEach((f, i) => {
      f.face = ''
      f.whole.style.left = `${this.width / 2 + (i - 1.5) * (spread / 4)}px`
      for (const canvas of [f.body, f.head]) {
        canvas.style.cssText = `left:${box.left * size}px;top:${box.top * size}px;width:${box.width * size}px;height:${box.height * size}px;transform-origin:${-box.left * size}px ${(74 - box.top) * size}px`
        canvas.width = Math.ceil(box.width * size * this.ratio)
        canvas.height = Math.ceil(box.height * size * this.ratio)
      }
      drawBody(this.pen(f.body), people[i])
    })
    this.straps.forEach(({ element }, i) => {
      element.style.left = `${this.width / 2 + (i - 2) * Math.min((inner - 16) / 4.4, 215)}px`
      element.style.height = `${Math.min(this.height * 0.3, 74) + 12}px`
    })
  }

  private pen(canvas: HTMLCanvasElement): Pen {
    const c = canvas.getContext('2d')!
    const scale = this.size * this.ratio
    c.setTransform(1, 0, 0, 1, 0, 0)
    c.clearRect(0, 0, canvas.width, canvas.height)
    c.setTransform(scale, 0, 0, scale, -box.left * scale, -box.top * scale)
    return c
  }

  /** One stretch of houses, and enough of it again to fill the window while it repeats. */
  private town(canvas: HTMLCanvasElement, color: string, tall: number, seed: number) {
    const wide = townWidth + this.width
    canvas.style.width = `${wide}px`
    canvas.width = wide * this.ratio
    canvas.height = this.height * this.ratio
    const c = canvas.getContext('2d')!
    c.scale(this.ratio, this.ratio)
    for (let start = 0; start < wide; start += townWidth) {
      let n = seed
      const random = () => (n = (n * 16807) % 2147483647) / 2147483647
      for (let i = 0; i < 8; i++) random()
      for (let x = 0; x < townWidth - 30;) {
        const w = Math.min(townWidth - x, 54 + random() * 70)
        const top = this.height - this.height * (tall * (0.55 + random() * 0.6))
        const left = start + x
        c.fillStyle = color
        c.beginPath(); c.roundRect(left, top, w - 6, this.height, random() > 0.6 ? [w / 2, w / 2, 0, 0] : [7, 7, 0, 0]); c.fill()
        c.fillStyle = this.look.lit
        for (let wy = top + 18 + w / 5; wy < this.height - 8; wy += 21)
          for (let wx = left + 10; wx < left + w - 20; wx += 17) if (random() > 0.6) { c.beginPath(); c.roundRect(wx, wy, 8, 11, 2); c.fill() }
        x += w
      }
    }
  }

  step(dt: number) {
    const before = this.speed
    this.speed += (this.goal - this.speed) * Math.min(1, dt * (this.goal < this.speed ? (this.dawnGoal > 0 ? 2.2 : 13) : 3.2))
    const push = (this.speed - before) / Math.max(dt, 0.004)
    this.way += this.speed * 150 * dt
    this.clock += dt
    this.dawn += (this.dawnGoal - this.dawn) * Math.min(1, dt * 2.4)
    this.laugh += (this.laughGoal - this.laugh) * Math.min(1, dt * 7)
    this.friends.forEach((f, i) => {
      // Thrown forward when it brakes, pressed back when it pulls away; each of them a little differently.
      const weight = [1, 0.72, 1.12, 1.3][i]
      const want = Math.max(-0.4, Math.min(0.62, -push * 0.075 * weight)) + Math.sin(this.clock * 1.3 + i * 1.9) * 0.018 * this.speed
      f.swing += ((want - f.lean) * 52 - f.swing * 6) * dt
      f.lean += f.swing * dt
      f.tilt += ((f.lean * 0.9 - f.nod) * 130 - f.tilt * 8) * dt
      f.nod += f.tilt * dt
      f.late -= dt
      if (f.late < 0) f.late = 2.4 + ((i * 7.3 + this.clock * 3.1) % 2.8)
      f.blink = f.late < 0.13 ? 1 : 0
    })
    this.straps.forEach((strap, i) => {
      strap.speed += ((-push * 0.05 + Math.sin(this.clock * 1.7 + i) * 0.03 * this.speed - strap.angle) * (62 + i * 5) - strap.speed * 3.6) * dt
      strap.angle += strap.speed * dt
    })
  }

  still() {
    this.dawn = this.dawnGoal
    this.laugh = this.laughGoal
    for (const f of this.friends) Object.assign(f, { lean: 0, nod: 0, swing: 0, tilt: 0, blink: 0 })
  }

  draw() {
    const { size } = this
    this.dawnSky.style.opacity = this.dawn.toFixed(3)
    this.towns.forEach((town, i) => { town.style.transform = `translate3d(${-((this.way * [0.5, 1.35][i]) % townWidth).toFixed(2)}px, 0, 0)` })
    for (const { element, angle } of this.straps) element.style.transform = `rotate(${-Math.max(-1.1, Math.min(1.1, angle)).toFixed(4)}rad)`
    this.friends.forEach((f, i) => {
      const y = (-148 + [0, -10, 6, -16][i] - this.awe * 5) * size + Math.sin(this.clock * 7 + i) * 0.5 * Math.min(1, this.speed)
      f.whole.style.transform = `translate3d(0, ${this.seat.toFixed(2)}px, 0) rotate(${f.lean.toFixed(4)}rad) translate3d(0, ${y.toFixed(2)}px, 0)`
      f.head.style.transform = `rotate(${(f.nod - this.laugh * 0.1 * (i % 2 ? 1 : -1)).toFixed(4)}rad)`
      const mood: Mood = {
        lookX: this.laugh > 0.4 ? 0 : 0.2 + (1.5 - i) * 0.35, lookY: 0.7, awe: fine(this.awe * (1 - this.laugh), 8),
        laugh: fine(this.laugh * [1, 0.9, 1, 0.8][i], 8), nod: 0, blink: f.blink,
      }
      const face = Object.values(mood).join()
      if (face === f.face) return
      f.face = face
      drawHead(this.pen(f.head), people[i], mood)
    })
  }
}
