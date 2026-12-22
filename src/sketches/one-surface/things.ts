/** The four objects lying on the plane. Sizes are those of the object read up close, in CSS pixels. */
export type ThingId = 'spliteasy' | 'mindshift' | 'lexidash' | 'buszozas'
export type Place = 'home' | 'apps' | ThingId

export interface Thing {
  id: ThingId
  name: string
  job: string
  width: number
  height: number
  /** Which corner of the plane it lies in, seen from the statement. */
  side: [-1 | 1, -1 | 1]
  tilt: number
  open?: { href: string; inside?: boolean }
}

export const things: Thing[] = [
  { id: 'spliteasy', name: 'SplitEasy', job: 'splits the bill.', width: 340, height: 540, side: [-1, -1], tilt: -4, open: { href: 'https://spliteasy.hu' } },
  { id: 'mindshift', name: 'MindShift', job: 'quiets a noisy feed.', width: 380, height: 380, side: [1, -1], tilt: 0, open: { href: '/mindshift', inside: true } },
  { id: 'lexidash', name: 'LexiDash', job: 'is a race on words.', width: 340, height: 500, side: [-1, 1], tilt: 3 },
  { id: 'buszozas', name: 'Buszozás', job: 'is a drinking game.', width: 340, height: 500, side: [1, 1], tilt: 5, open: { href: 'https://buszozas.hu' } },
]

export const isPlace = (value: string | null): value is Place =>
  value === 'home' || value === 'apps' || things.some(({ id }) => id === value)

/** How a guess is marked: exact letters first, then the letters that are left over, each only as often as the word has it. */
export function mark(guess: string, answer: string) {
  const left = [...answer]
  const marks = [...guess].map((letter, i) => (letter === answer[i] ? (left[i] = '', 'right') : 'absent'))
  return marks.map((state, i) => {
    if (state === 'right') return state
    const at = left.indexOf(guess[i])
    if (at < 0) return state
    left[at] = ''
    return 'near'
  })
}
