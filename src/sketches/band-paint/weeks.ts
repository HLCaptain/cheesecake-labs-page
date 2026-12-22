/** The weeks on the band. Which app belongs to which week is not known yet: order only, no numbers, no dates. */
export interface Week {
  /** Which object rises here: 0 phone, 1 letters, 2 cards, 3 receipt, 4 something still under the paint, -1 nothing. */
  kind: number
  /** Which three colours of the sheet it is painted with. */
  paint: string
  name?: string
  job?: string
}

const real: Week[] = [
  { kind: 0, paint: 'phone', name: 'MindShift', job: 'swaps a blocked app for a habit.' },
  { kind: 1, paint: 'letters', name: 'LexiDash', job: 'is a race to guess the word.' },
  { kind: 2, paint: 'cards', name: 'Buszozás', job: 'is a card game you pass around.' },
  { kind: 3, paint: 'receipt', name: 'SplitEasy', job: 'splits the bill.' },
]
const now: Week = { kind: 4, paint: 'now', name: 'This week', job: 'The paint is still wet.' }

/** `?weeks=70` puts plain stripes between the real ones, only to see how the band behaves when it is long. */
export function readWeeks() {
  const asked = Number(new URLSearchParams(location.search).get('weeks')) || 0
  const extra = Math.max(0, Math.min(400, Math.round(asked)) - real.length - 1)
  const weeks: Week[] = []
  real.forEach((week, i) => {
    const plain = Math.floor((extra * (i + 1)) / 4) - Math.floor((extra * i) / 4)
    for (let k = 0; k < plain; k++) weeks.push({ kind: -1, paint: `plain-${(weeks.length * 2) % 5}` })
    weeks.push(week)
  })
  weeks.push(now)
  return { weeks, extra }
}

export const sentence = (week: Week) => (week.kind === 4 ? 'This week. The paint is still wet.' : week.name ? `${week.name} ${week.job}` : 'Test stripe, no app')

export const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value))
export const smooth = (from: number, to: number, value: number) => {
  const k = clamp((value - from) / (to - from), 0, 1)
  return k * k * (3 - 2 * k)
}
export const mix = (a: number, b: number, k: number) => a + (b - a) * k

export class Spring {
  speed = 0
  constructor(public at: number, public stiff = 170, public damp = 20) {}
  /** True while it still moves. */
  step(goal: number, dt: number, calm: boolean) {
    if (calm) { this.at = goal; this.speed = 0; return false }
    for (let i = 0; i < 4; i++) {
      this.speed += ((goal - this.at) * this.stiff - this.speed * this.damp) * (dt / 4)
      this.at += this.speed * (dt / 4)
    }
    if (Math.abs(goal - this.at) + Math.abs(this.speed) * 0.02 > 0.0006) return true
    this.at = goal
    this.speed = 0
    return false
  }
}
