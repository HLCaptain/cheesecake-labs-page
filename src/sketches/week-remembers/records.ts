/**
 * Everything the page has to remember about an app. Three colours sit beside
 * this in weather.css under the same id; the rest of the page is worked out.
 */
export interface Piece {
  /** Left, top, width, height in the object's own box (0..1), and a turn in degrees. */
  at: [number, number, number, number, number?]
  text: string
  more?: string
  /** Which of the looks in weather.css it wears. */
  look?: string
}

export interface Memory {
  id: string
  name: string
  job: string
  /**
   * The weather, one digit per dial: where the wind blows, how far it stretches
   * the air, how big its patches are, how much they curl, how sharply they are
   * layered, how fast it all moves.
   */
  weather: number
  title: {
    lines: string[]
    weight: number
    /** 1 is the letter as drawn; below that it is narrower. */
    width: number
    /** Degrees; positive leans forward. */
    slant: number
    /** Degrees the lines climb. */
    climb: number
    /** 0 left, 1 right; one number per line. */
    side: number[]
    place: 'top' | 'bottom'
  }
  /** The object's box, width over height, and its five pieces. */
  shape: number
  pieces: [Piece, Piece, Piece, Piece, Piece]
}

export const memories: Memory[] = [
  {
    id: 'mindshift',
    name: 'MindShift',
    job: 'blocks an app, offers a habit.',
    weather: 307191,
    title: { lines: ['Small apps.', 'One job', 'each.'], weight: 250, width: 1.05, slant: 0, climb: 0, side: [0, 0, 0], place: 'bottom' },
    shape: 1.25,
    pieces: [
      { at: [0, 0, 1, 0.42], text: 'Video Stream', more: 'is blocked', look: 'shut' },
      { at: [0, 0.46, 0.49, 0.25], text: 'Water the plants', look: 'ticked' },
      { at: [0.51, 0.46, 0.49, 0.25], text: 'Stretch', look: 'open' },
      { at: [0, 0.75, 0.49, 0.25], text: 'Drink water', look: 'open' },
      { at: [0.51, 0.75, 0.49, 0.25], text: 'Walk outside', look: 'open' },
    ],
  },
  {
    id: 'lexidash',
    name: 'LexiDash',
    job: 'races you to guess the word.',
    weather: 990009,
    title: { lines: ['Small apps.', 'One job', 'each.'], weight: 850, width: 0.8, slant: 14, climb: 0, side: [0, 0.5, 1], place: 'top' },
    shape: 2.5,
    // A guess at TIGER, marked by the game's own rule.
    pieces: [
      { at: [0, 0.5, 0.19, 0.475], text: 'T', look: 'right' },
      { at: [0.2025, 0.375, 0.19, 0.475], text: 'R', look: 'near' },
      { at: [0.405, 0.25, 0.19, 0.475], text: 'I', look: 'near' },
      { at: [0.6075, 0.125, 0.19, 0.475], text: 'E', look: 'right' },
      { at: [0.81, 0, 0.19, 0.475], text: 'D', look: 'gone' },
    ],
  },
  {
    id: 'buszozas',
    name: 'Buszozás',
    job: 'deals cards: higher or lower?',
    weather: 626824,
    title: { lines: ['Small', 'apps. One', 'job each.'], weight: 600, width: 1, slant: -6, climb: -9, side: [0, 0, 0], place: 'bottom' },
    shape: 1.75,
    pieces: [
      { at: [0, 0.3, 0.29, 0.7, -17], text: '4', more: '♣', look: 'black' },
      { at: [0.165, 0.12, 0.29, 0.7, -8], text: '9', more: '♥', look: 'red' },
      { at: [0.345, 0.06, 0.29, 0.7, 1], text: '7', more: '♠', look: 'black' },
      { at: [0.53, 0.12, 0.29, 0.7, 9], text: 'K', more: '♦', look: 'red' },
      { at: [0.71, 0.3, 0.29, 0.7, 18], text: '?', look: 'back' },
    ],
  },
  {
    id: 'spliteasy',
    name: 'SplitEasy',
    job: 'splits the bill.',
    weather: 291202,
    title: { lines: ['Small apps.', 'One job each.'], weight: 700, width: 1, slant: 0, climb: 0, side: [0, 0], place: 'top' },
    shape: 1.12,
    pieces: [
      { at: [0, 0, 0.84, 0.17, -1.5], text: 'Truffle risotto', more: '18.00', look: 'you' },
      { at: [0.16, 0.19, 0.84, 0.17, 1.5], text: 'Margherita', more: '12.50', look: 'ben' },
      { at: [0.16, 0.38, 0.84, 0.17, 1], text: 'Negroni', more: '9.00', look: 'ben' },
      { at: [0, 0.63, 0.485, 0.37], text: 'You', more: '€18.00', look: 'you sum' },
      { at: [0.515, 0.63, 0.485, 0.37], text: 'Ben', more: '€21.50', look: 'ben sum' },
    ],
  },
]
