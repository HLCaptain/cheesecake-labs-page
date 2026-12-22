export type Mark = 'open' | 'correct' | 'present' | 'absent'

/** Exact places first; then, left to right, a letter counts only while the answer still has an unused copy of it. */
export function score(guess: string, answer: string): Mark[] {
  const marks: Mark[] = [...guess].map((letter, i) => (letter === answer[i] ? 'correct' : 'absent'))
  const unused = [...answer].filter((_, i) => marks[i] !== 'correct')
  marks.forEach((mark, i) => {
    const at = mark === 'absent' ? unused.indexOf(guess[i]) : -1
    if (at < 0) return
    marks[i] = 'present'
    unused.splice(at, 1)
  })
  return marks
}

export interface Rival { name: string; seconds: number; words: string[] }

/** The three who race you in practice, slowest first. */
export const rivals: Rival[] = [
  { name: 'Kite', seconds: 11, words: ['TIGER'] },
  { name: 'Zephyr', seconds: 7.5, words: ['CASTLE', 'ROCKET'] },
  { name: 'Nova', seconds: 5.5, words: ['JOURNEY'] },
]

const pick = <T,>(from: T[]) => from[Math.floor(Math.random() * from.length)]
const shuffle = <T,>(from: T[]) => from.map((value) => [Math.random(), value] as const).sort((a, b) => a[0] - b[0]).map(([, value]) => value)

export interface Round { word: string; gap: number; loose: string[] }

export function deal(rival: Rival, before?: Round): Round {
  const word = pick(rival.words.length > 1 ? rival.words.filter((w) => w !== before?.word) : rival.words)
  // The very first race is the plainest one: the last letter of the word.
  const places = [...word].map((_, i) => i).filter((i) => word !== before?.word || i !== before.gap)
  const gap = before ? pick(places) : word.length - 1
  const right = word[gap]
  const family = [...('AEIOU'.includes(right) ? 'AEIOU' : 'RSTLNCDGKPMY')].filter((letter) => letter !== right)
  // One of the wrong ones is already in the word, where a second copy counts for nothing.
  const twin = pick(family.filter((letter) => word.includes(letter)))
  const others = shuffle(family.filter((letter) => letter !== twin && !word.includes(letter)))
  return { word, gap, loose: shuffle([right, ...(twin ? [twin, ...others.slice(0, 2)] : others.slice(0, 3))]) }
}
