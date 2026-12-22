/**
 * The apps, oldest first. Adding an app is one entry here and one picture in
 * public/icons/; the landing, the lists, the routes and the colours follow.
 */
export type AppId = 'mindshift' | 'spliteasy' | 'lexidash' | 'buszozas'

export interface StudioApp {
  id: AppId
  name: string
  /** The name in the parts it breaks into on a narrow screen. */
  words: string[]
  /** What it does, in at most four words. */
  job: string
  /** What it does, in one sentence. */
  line: string
  kind: string
  /** The app's own hue, in OKLCH degrees (src/palette.ts makes its colours from it). */
  hue: number
  /** Sample data for now: the day the app's web version came out. The phone apps are not released. */
  date: string
  /** Where it runs in a browser today. */
  web?: string
}

export const apps: StudioApp[] = [
  {
    id: 'mindshift',
    name: 'MindShift',
    words: ['Mind', 'Shift'],
    job: 'Block distracting apps.',
    line: 'Blocks the apps you choose during the hours you set.',
    kind: 'Focus',
    hue: 154,
    date: '2026-11-16',
  },
  {
    id: 'spliteasy',
    name: 'SplitEasy',
    words: ['Split', 'Easy'],
    job: 'Split bills from receipts.',
    line: 'Reads a receipt and works out what each person pays.',
    kind: 'Money',
    hue: 176,
    date: '2026-11-23',
    web: 'https://spliteasy.hu',
  },
  {
    id: 'lexidash',
    name: 'LexiDash',
    words: ['Lexi', 'Dash'],
    job: 'Race to solve words.',
    line: 'A word race: solve word grids faster than three bots.',
    kind: 'Game',
    hue: 301,
    date: '2026-11-30',
    web: 'https://lexirace-arena.vercel.app',
  },
  {
    id: 'buszozas',
    name: 'Buszozás',
    words: ['Buszozás'],
    job: 'A party card game.',
    line: 'A party card game for 2 to 8 players on one phone.',
    kind: 'Party',
    hue: 122,
    date: '2026-12-07',
    web: 'https://buszozas.hu',
  },
]

export const appIndex = (id: AppId) => apps.findIndex((app) => app.id === id)
