/**
 * The paper's shape: a hanging sheet with a tear that climbs from its lower edge,
 * and two strips that swing apart below it. No drawing and no arithmetic of money.
 * Units are CSS pixels; the sheet's own origin is its top left corner.
 */
const step = 3
const columns = 10
const rowsAbove = 14
const rowsBelow = 44
const rows = rowsAbove + rowsBelow + 1
export const floats = 10
export const vertices = 2 * rows * columns
export const indices = 2 * (rows - 1) * (columns - 1) * 6

interface Strip {
  side: -1 | 1
  /** Outward angle of the strip's upper and lower part, in radians, and their speeds. */
  upper: number
  upperSpeed: number
  lower: number
  lowerSpeed: number
  /** Where the strip lies once it is loose, away from where it was printed. */
  x: number
  xSpeed: number
  y: number
  ySpeed: number
  turn: number
  turnSpeed: number
}

const smooth = (from: number, to: number, value: number) => {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)))
  return t * t * (3 - 2 * t)
}

/** Paper does not tear along a ruler: the same small wander for the same height. */
const fibre = (v: number) => Math.sin(v * 0.21) * 0.9 + Math.sin(v * 0.53 + 1.3) * 0.7 + Math.sin(v * 1.17 + 4.1) * 0.45

export class Tear {
  width = 300
  height = 360
  /** The tear cannot heal below this height. */
  start = 300
  /** Room beside the sheet for the strips to open into. */
  gutter = 40
  /** Height of the tip; it moves from `start` up to 0. */
  tip = 300
  private path = new Float32Array(1)
  private pull = 0
  private pullSpeed = 0
  loose = false
  private readonly strips: [Strip, Strip] = [-1, 1].map((side) => ({
    side: side as -1 | 1, upper: 0, upperSpeed: 0, lower: 0, lowerSpeed: 0, x: 0, xSpeed: 0, y: 0, ySpeed: 0, turn: 0, turnSpeed: 0,
  })) as [Strip, Strip]
  readonly mesh = new Float32Array(vertices * floats)

  resize(width: number, height: number, start: number, gutter: number) {
    const previous = { height: this.height, width: this.width, start: this.start, tip: this.tip, path: this.path }
    this.width = width
    this.height = height
    this.start = start
    this.gutter = gutter
    this.path = new Float32Array(Math.ceil(height / step) + 2).fill(width / 2)
    if (previous.path.length < 2) {
      this.tip = start
      return
    }
    // Keep the visitor's own tear when the window changes size.
    const same = Math.abs(previous.tip - previous.start) < 1
    this.tip = same ? start : (previous.tip / previous.height) * height
    for (let i = 0; i < this.path.length; i++) {
      const from = Math.min(previous.path.length - 1, Math.round((((i * step) / height) * previous.height) / step))
      this.path[i] = (previous.path[from] / previous.width) * width
    }
  }

  /** Where the tear crosses the sheet at height `v`. */
  at(v: number) {
    const i = Math.min(this.path.length - 2, Math.max(0, v / step))
    const low = Math.floor(i)
    return this.path[low] + (this.path[low + 1] - this.path[low]) * (i - low)
  }

  get tipX() {
    return this.at(this.tip)
  }

  /** Moves the tip to height `v`, leaning towards `x`. Going down heals the paper; a tear cannot run sideways. */
  move(v: number, x: number, dt: number) {
    const from = this.tip
    const to = Math.min(this.start, Math.max(0, v))
    if (to < from) {
      let across = this.at(from) - fibre(from)
      const margin = this.width * 0.17
      const goal = Math.min(this.width - margin, Math.max(margin, x))
      for (let i = Math.floor(from / step); i >= Math.floor(to / step); i--) {
        const lean = Math.min(1.9 * step, Math.max(-1.9 * step, (goal - across) * 0.16))
        across += lean
        this.path[i] = across + fibre(i * step)
      }
      // Above the tip the sheet is whole; its hidden seam just continues straight up.
      for (let i = Math.floor(to / step) - 1; i >= 0; i--) this.path[i] = across + fibre(i * step)
    }
    this.tip = to
    const speed = (to - from) / Math.max(dt, 1 / 120)
    const kick = Math.min(1, Math.abs(speed) / 900) * Math.sign(-speed)
    for (const strip of this.strips) {
      strip.lowerSpeed += kick * 5.5 * dt
      strip.upperSpeed += kick * 2.2 * dt
    }
    this.pullSpeed += ((x - this.at(this.tip)) * 0.6 - this.pull * 2) * dt * 20
  }

  /** The two halves come off the sheet's top edge. */
  part() {
    if (this.loose) return
    this.loose = true
    for (const strip of this.strips) {
      strip.ySpeed = 130
      strip.xSpeed = strip.side * 70
      strip.turnSpeed = strip.side * -0.5
      strip.lowerSpeed += 0.25
    }
  }

  join() {
    this.loose = false
  }

  /** True while the halves are still away from the sheet they are being put back onto. */
  get apart() {
    return this.strips.some((strip) => Math.abs(strip.x) + Math.abs(strip.y) > 2)
  }

  /** How far one strip has moved outward and down, for whatever hangs on it. */
  get spread() {
    return Math.abs(this.strips[0].x) + Math.abs(this.strips[1].x)
  }

  /** Physics for `dt` seconds. Returns true while anything still visibly moves. */
  step(dt: number, time: number, calm: boolean) {
    const torn = 1 - this.tip / this.height
    const reach = Math.min(1, this.gutter / 70)
    const open = this.loose ? 0.012 : (0.02 + 0.085 * torn) * (0.55 + 0.75 * reach) * Math.min(1, 380 / this.height)
    const parts = Math.max(1, Math.ceil(dt / (1 / 120)))
    const h = dt / parts
    let energy = 0
    for (let n = 0; n < parts; n++) {
      this.pullSpeed += (-this.pull * 90 - this.pullSpeed * 11) * h
      this.pull += this.pullSpeed * h
      energy += Math.abs(this.pullSpeed)
      for (const strip of this.strips) {
        const breeze = calm ? 0 : Math.sin(time * 0.9 + strip.side) * 0.006 + Math.sin(time * 1.7 + strip.side * 2) * 0.003
        const spring = (value: number, speed: number, goal: number, stiff: number, damp: number) => ((goal - value) * stiff - speed * damp) * h
        strip.upperSpeed += spring(strip.upper, strip.upperSpeed, open + breeze * 0.4, 120, 9)
        strip.upper += strip.upperSpeed * h
        strip.lowerSpeed += spring(strip.lower, strip.lowerSpeed, strip.upper * 1.75 + breeze, 60, 5)
        strip.lower += strip.lowerSpeed * h
        const [stiff, damp] = this.loose ? [58, 9.5] : [240, 26]
        const outward = Math.min(this.gutter * 0.45, 26)
        strip.xSpeed += spring(strip.x, strip.xSpeed, this.loose ? strip.side * Math.max(7, outward) : 0, stiff, damp)
        strip.x += strip.xSpeed * h
        strip.ySpeed += spring(strip.y, strip.ySpeed, this.loose ? 13 + strip.side * 3 : 0, stiff, damp)
        strip.y += strip.ySpeed * h
        strip.turnSpeed += spring(strip.turn, strip.turnSpeed, this.loose ? strip.side * -0.012 : 0, stiff * 0.8, damp * 0.7)
        strip.turn += strip.turnSpeed * h
        energy += Math.abs(strip.upperSpeed) * 90 + Math.abs(strip.lowerSpeed) * 90 + Math.abs(strip.xSpeed) + Math.abs(strip.ySpeed) + Math.abs(strip.turnSpeed) * 90
      }
    }
    return energy / parts > (calm ? 0.4 : 9)
  }

  /** Jumps to rest, for reduced motion. */
  settle() {
    for (let i = 0; i < 400; i++) this.step(1 / 60, 0, true)
  }

  /** Writes both halves into `mesh`: position, place on the paper, distance to the tear, tornness, normal. */
  shape(left: number, top: number) {
    const { mesh, width, height, tip } = this
    const tipX = this.tipX
    this.strips.forEach((strip, half) => {
      const base = half * rows * columns
      let cx = 0
      let cy = tip
      for (let row = 0; row < rows; row++) {
        const below = row >= rowsAbove
        const v = below ? tip + ((height - tip) * (row - rowsAbove)) / rowsBelow : (tip * row) / rowsAbove
        const depth = v - tip
        const seam = this.at(v)
        let angle = 0
        if (below && row > rowsAbove) {
          const span = (height - tip) / rowsBelow
          angle = strip.side * -1 * (strip.upper * smooth(0, 110, depth) + (strip.lower - strip.upper) * smooth(0.25, 1, depth / Math.max(1, height - tip)))
          cx -= Math.sin(angle) * span
          cy += Math.cos(angle) * span
        }
        const sway = this.pull * smooth(0, 1, v / height)
        const torn = below ? smooth(0, 10, depth) : 0
        for (let column = 0; column < columns; column++) {
          const t = column / (columns - 1)
          // Finer near the tear, where the paper curls.
          const eased = half === 0 ? 1 - (1 - t) ** 1.6 : t ** 1.6
          const pad = torn * 5
          const u = half === 0 ? eased * (seam + pad) : seam - pad + eased * (width - seam + pad)
          const across = u - tipX
          let x = below ? tipX + cx + across * Math.cos(angle) : u
          let y = below ? cy + across * Math.sin(angle) : v
          const lift = Math.exp(-Math.abs(u - seam) / (width * 0.17)) * smooth(0, 90, depth) * (this.loose ? 9 : 24)
          const curl = 30 * smooth(0.72, 1.15, v / height) + Math.sin((u / width) * Math.PI) * 5
          const z = lift + curl
          if (strip.x || strip.y || strip.turn) {
            const px = half === 0 ? seam / 2 : (width + seam) / 2
            const dx = x - px
            const dy = y - height * 0.2
            x = px + dx * Math.cos(strip.turn) - dy * Math.sin(strip.turn) + strip.x
            y = height * 0.2 + dx * Math.sin(strip.turn) + dy * Math.cos(strip.turn) + strip.y
          }
          x += sway
          const near = 1 + z / 900
          const at = (base + row * columns + column) * floats
          mesh[at] = left + width / 2 + (x - width / 2) * near
          mesh[at + 1] = top + y * near - lift * 0.12
          mesh[at + 2] = z
          mesh[at + 3] = u
          mesh[at + 4] = v
          mesh[at + 5] = half === 0 ? u - seam : seam - u
          mesh[at + 6] = torn
        }
      }
      this.normals(base)
    })
  }

  private normals(base: number) {
    const { mesh } = this
    const at = (row: number, column: number) => (base + Math.min(rows - 1, Math.max(0, row)) * columns + Math.min(columns - 1, Math.max(0, column))) * floats
    for (let row = 0; row < rows; row++) {
      for (let column = 0; column < columns; column++) {
        const [l, r, a, b] = [at(row, column - 1), at(row, column + 1), at(row - 1, column), at(row + 1, column)]
        const ax = mesh[r] - mesh[l], ay = mesh[r + 1] - mesh[l + 1], az = mesh[r + 2] - mesh[l + 2]
        const bx = mesh[b] - mesh[a], by = mesh[b + 1] - mesh[a + 1], bz = mesh[b + 2] - mesh[a + 2]
        const nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx
        const length = Math.hypot(nx, ny, nz)
        const i = at(row, column)
        // Rows that collapse onto each other have no direction of their own: treat them as flat.
        const flat = length < 1e-4
        mesh[i + 7] = flat ? 0 : nx / length
        mesh[i + 8] = flat ? 0 : ny / length
        mesh[i + 9] = flat ? 1 : nz / length
      }
    }
  }

  static indexData() {
    const data = new Uint16Array(indices)
    let i = 0
    // The right half first, so the left one lies on top where they overlap.
    for (const half of [1, 0]) {
      for (let row = 0; row < rows - 1; row++) {
        for (let column = 0; column < columns - 1; column++) {
          const a = half * rows * columns + row * columns + column
          data.set([a, a + 1, a + columns, a + 1, a + columns + 1, a + columns], i)
          i += 6
        }
      }
    }
    return data
  }
}
