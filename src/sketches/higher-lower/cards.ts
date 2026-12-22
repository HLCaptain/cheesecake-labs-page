import { calm, drawPerson, people, type Pen } from './people'

export interface Card { rank: number; suit: number }

/** Drawn at this size, shown at about half of it. */
export const faceWidth = 432
export const faceHeight = 636

const letters: Record<number, string> = { 11: 'J', 12: 'Q', 13: 'K', 14: 'A' }
const names: Record<number, string> = { 11: 'jack', 12: 'queen', 13: 'king', 14: 'ace' }
export const mark = (rank: number) => letters[rank] ?? String(rank)
export const spoken = ({ rank, suit }: Card) => `${names[rank] ?? rank} of ${['hearts', 'spades', 'diamonds', 'clubs'][suit]}`

export function suitPath(c: Pen, suit: number, x: number, y: number, r: number) {
  c.save()
  c.translate(x, y)
  c.scale(r / 50, r / 50)
  c.beginPath()
  if (suit === 0) { c.moveTo(0, 48); c.bezierCurveTo(-78, -4, -46, -62, 0, -26); c.bezierCurveTo(46, -62, 78, -4, 0, 48) }
  if (suit === 1) { c.moveTo(0, -52); c.bezierCurveTo(76, 0, 46, 52, 8, 26); c.quadraticCurveTo(10, 44, 22, 52); c.lineTo(-22, 52); c.quadraticCurveTo(-10, 44, -8, 26); c.bezierCurveTo(-46, 52, -76, 0, 0, -52) }
  if (suit === 2) { c.moveTo(0, -56); c.quadraticCurveTo(16, -18, 42, 0); c.quadraticCurveTo(16, 18, 0, 56); c.quadraticCurveTo(-16, 18, -42, 0); c.quadraticCurveTo(-16, -18, 0, -56) }
  if (suit === 3) { c.arc(0, -24, 24, 0, 7); c.moveTo(-2, 12); c.arc(-26, 12, 24, 0, 7); c.moveTo(50, 12); c.arc(26, 12, 24, 0, 7); c.moveTo(8, -10); c.quadraticCurveTo(6, 42, 20, 52); c.lineTo(-20, 52); c.quadraticCurveTo(-6, 42, -8, -10) }
  c.restore()
  c.fill()
}

const inks = ['#e23d4e', '#12304a', '#f07a1c', '#0f6b52']
const grounds = ['#ffc9c4', '#bcd9f7', '#ffdc9e', '#c3efc5']

const surface = () => {
  const canvas = document.createElement('canvas')
  canvas.width = faceWidth
  canvas.height = faceHeight
  return { canvas, c: canvas.getContext('2d')! }
}

const display = (size: number) => `800 ${size}px 'Lexend Deca Variable', 'Arial Black', sans-serif`

/** A number card is the bus itself with that many passengers; a picture card is one of the people on it. */
export function drawFace({ rank, suit }: Card, paper: string) {
  const { canvas, c } = surface()
  const ink = inks[suit]
  const W = faceWidth
  const H = faceHeight
  c.fillStyle = paper
  c.fillRect(0, 0, W, H)
  c.textAlign = 'center'
  const index = () => {
    c.fillStyle = ink
    c.font = display(rank === 10 ? 58 : 70)
    c.fillText(mark(rank), 50, 78)
    suitPath(c, suit, 50, 116, 24)
  }
  if (rank < 11) {
    const box = { x: 96, y: 44, w: 292, h: 548 }
    // Front of the bus, as tall as the card, its windows full of passengers.
    c.fillStyle = ink
    c.beginPath(); c.roundRect(box.x, box.y, box.w, box.h - 26, [64, 64, 34, 34]); c.fill()
    for (const x of [box.x + 34, box.x + box.w - 90]) { c.beginPath(); c.roundRect(x, box.y + box.h - 60, 56, 62, 14); c.fill() }
    c.fillStyle = grounds[suit]
    c.beginPath(); c.roundRect(box.x + 20, box.y + 22, box.w - 40, 232, [46, 46, 22, 22]); c.fill()
    c.fillStyle = ink
    c.font = display(rank === 10 ? 176 : 236)
    c.fillText(mark(rank), box.x + box.w / 2 - (rank === 10 ? 6 : 0), box.y + 138 + (rank === 10 ? 64 : 84))
    // Two rows of five seats; taken ones are lit.
    for (let i = 0; i < 10; i++) {
      const x = box.x + 20 + (i % 5) * 51.5
      const y = box.y + 274 + Math.floor(i / 5) * 86
      const taken = i < rank
      c.globalAlpha = taken ? 1 : 0.22
      c.fillStyle = grounds[suit]
      c.beginPath(); c.roundRect(x, y, 45, 74, 14); c.fill()
      c.globalAlpha = 1
      if (!taken) continue
      c.fillStyle = ink
      suitPath(c, suit, x + 22.5, y + 38, 15)
    }
    c.fillStyle = '#ffe07a'
    for (const x of [box.x + 44, box.x + box.w - 44]) { c.beginPath(); c.arc(x, box.y + 484, 17, 0, 7); c.fill() }
    index()
  } else if (rank < 14) {
    c.fillStyle = grounds[suit]
    c.beginPath(); c.roundRect(96, 44, 292, 548, 64); c.fill()
    c.save(); c.clip()
    c.globalAlpha = 0.5
    c.fillStyle = paper
    for (let i = 0; i < 9; i++) { c.save(); c.translate(242, 270); c.rotate((i / 9) * Math.PI * 2 + 0.2); c.beginPath(); c.moveTo(0, 0); c.lineTo(-60, -640); c.lineTo(60, -640); c.fill(); c.restore() }
    c.globalAlpha = 1
    c.translate(242, 292)
    c.scale(1.72, 1.72)
    const [who, hat] = ({ 11: [3, 'cap'], 12: [0, 'tiara'], 13: [1, 'crown'] } as const)[rank as 11]
    drawPerson(c, people[who], { ...calm, lookX: 0.7, laugh: rank === 11 ? 0.55 : 0, blink: 0 }, hat)
    c.restore()
    c.fillStyle = ink
    c.beginPath(); c.arc(338, 540, 44, 0, 7); c.fill()
    c.fillStyle = paper
    suitPath(c, suit, 338, 541, 25)
    index()
  } else {
    c.fillStyle = ink
    c.beginPath(); c.roundRect(96, 44, 292, 548, 64); c.fill()
    c.fillStyle = grounds[suit]
    suitPath(c, suit, 242, 310, 132)
    // Half asleep, like everyone on the last bus.
    for (const x of [205, 279]) {
      c.fillStyle = paper; c.beginPath(); c.ellipse(x, 306, 25, 21, 0, 0, Math.PI); c.fill()
      c.fillStyle = '#23182a'; c.beginPath(); c.ellipse(x + 7, 306, 11, 13, 0, 0, Math.PI); c.fill()
      c.lineWidth = 9; c.lineCap = 'round'; c.strokeStyle = '#23182a'
      c.beginPath(); c.moveTo(x - 27, 306); c.lineTo(x + 27, 306); c.stroke()
    }
    c.beginPath(); c.moveTo(228, 358); c.lineTo(260, 354); c.stroke()
    index()
  }
  return canvas
}

/** The back is a night network map: lines, bends and stops. */
export function drawBack(ground: string, line: string, soft: string) {
  const { canvas, c } = surface()
  c.fillStyle = ground
  c.fillRect(0, 0, faceWidth, faceHeight)
  c.lineCap = c.lineJoin = 'round'
  const route = (color: string, width: number, points: number[][]) => {
    c.strokeStyle = color
    c.lineWidth = width
    c.beginPath()
    c.moveTo(points[0][0], points[0][1])
    for (let i = 1; i < points.length - 1; i++) c.arcTo(points[i][0], points[i][1], points[i + 1][0], points[i + 1][1], 46)
    c.lineTo(points.at(-1)![0], points.at(-1)![1])
    c.stroke()
  }
  route(soft, 15, [[-20, 150], [130, 150], [300, 320], [460, 320]])
  route(soft, 15, [[330, -20], [330, 130], [110, 350], [110, 660]])
  route(soft, 15, [[-20, 520], [210, 520], [330, 400], [330, 660]])
  route(line, 26, [[70, -20], [70, 210], [216, 356], [216, 480], [362, 626], [362, 660]])
  for (const [x, y, r] of [[70, 120, 24], [216, 420, 24], [143, 283, 24], [290, 553, 24]]) {
    c.fillStyle = line
    c.beginPath(); c.arc(x, y, r + 9, 0, 7); c.fill()
    c.fillStyle = ground
    c.beginPath(); c.arc(x, y, r - 5, 0, 7); c.fill()
  }
  c.strokeStyle = soft
  c.lineWidth = 8
  c.beginPath(); c.roundRect(16, 16, faceWidth - 32, faceHeight - 32, 34); c.stroke()
  return canvas
}
