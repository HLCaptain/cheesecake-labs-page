/** Flat pieces lying on the page: centre, size, turn in degrees, corner radius. The page draws them, the shader casts their shadows. */
export interface Piece { x: number; y: number; w: number; h: number; turn: number; round: number; kind: string; text?: string }
export interface Thing { name: string; job: [string, string]; pieces: Piece[] }

const piece = (kind: string, x: number, y: number, w: number, h: number, turn = 0, round = 10, text?: string): Piece => ({ kind, x, y, w, h, turn, round, text })

export const things: Thing[] = [
  { name: 'SplitEasy', job: ['Splits', 'the bill.'], pieces: [
    piece('bill you', -66, 4, 112, 268, -7, 6, 'You'),
    piece('bill ben', 66, -4, 112, 268, 6, 6, 'Ben'),
  ] },
  { name: 'MindShift', job: ['Quiets', 'the feed.'], pieces: [
    piece('post', 0, -108, 250, 74, 0, 24), piece('post', 0, -24, 196, 62, 0, 24), piece('post', 0, 46, 138, 48, 0, 24),
    piece('post', 0, 99, 82, 32, 0, 16), piece('post', 0, 136, 26, 16, 0, 8),
  ] },
  { name: 'LexiDash', job: ['Finds', 'the word.'], pieces: [
    piece('tile', -98, 34, 84, 84, -4, 20, 'W'), piece('tile', -8, 26, 84, 84, 3, 20, 'O'), piece('tile', 82, 34, 84, 84, -2, 20, 'R'),
    piece('tile last', 92, -74, 84, 84, 17, 20, 'D'),
  ] },
  { name: 'Buszozás', job: ['Deals', 'the cards.'], pieces: [
    piece('card', -66, 12, 142, 206, -17, 18, 'Q♣\uFE0E'), piece('card', 4, -8, 142, 206, 1, 18, 'K♠\uFE0E'), piece('card red', 72, 14, 142, 206, 18, 18, 'A♥\uFE0E'),
  ] },
]
