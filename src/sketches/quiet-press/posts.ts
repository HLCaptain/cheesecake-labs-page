/** The posts of a feed nobody made: one loud picture and one loud word each. */
export interface Tones {
  back: string
  front: string
  ink: string
}

type Pen = CanvasRenderingContext2D

export const words = ['HEY', 'LOOK', 'NEW', 'WOW', 'NEXT', 'MORE']

const heart = new Path2D('M0 38 C-62 -2 -46 -46 -20 -42 C-8 -40 0 -30 0 -22 C0 -30 8 -40 20 -42 C46 -46 62 -2 0 38 Z')
const bell = new Path2D('M-40 30 C-28 20 -32 -2 -28 -18 C-24 -34 -10 -40 0 -40 C10 -40 24 -34 28 -18 C32 -2 28 20 40 30 C42 34 40 37 36 37 L-36 37 C-40 37 -42 34 -40 30 Z')
const play = new Path2D('M-22 -30 C-22 -37 -15 -40 -9 -37 L30 -8 C37 -4 37 4 30 8 L-9 37 C-15 40 -22 37 -22 30 Z')
const burst = (() => {
  const path = new Path2D()
  for (let i = 0; i <= 28; i++) {
    const a = (i / 28) * Math.PI * 2
    const r = i % 2 ? 42 : 60
    path.lineTo(Math.cos(a) * r, Math.sin(a) * r)
  }
  path.closePath()
  return path
})()

const disc = (pen: Pen, x: number, y: number, r: number, fill: string) => {
  pen.beginPath()
  pen.arc(x, y, r, 0, Math.PI * 2)
  pen.fillStyle = fill
  pen.fill()
}

/** Each picture is drawn around 0,0 inside about 120 by 100. `hit` jumps to 1 when the feed lands and fades. */
const pictures: ((pen: Pen, tones: Tones, time: number, hit: number) => void)[] = [
  // A mouth that never closes.
  (pen, { front, ink, back }, time, hit) => {
    const open = 0.55 + 0.35 * Math.abs(Math.sin(time * 9)) + hit * 0.3
    pen.beginPath()
    pen.ellipse(0, 0, 72, 46 * open + 10, 0, 0, Math.PI * 2)
    pen.fillStyle = front
    pen.fill()
    pen.save()
    pen.beginPath()
    pen.ellipse(0, 0, 56, 40 * open, 0, 0, Math.PI * 2)
    pen.fillStyle = ink
    pen.fill()
    pen.clip()
    disc(pen, 0, 40 * open + 14, 34, back)
    pen.fillStyle = front
    pen.fillRect(-34, -44 * open, 68, 15)
    pen.restore()
  },
  // Eyes that look everywhere.
  (pen, { front, ink }, time, hit) => {
    const look = Math.sin(time * 5) + Math.sin(time * 13) * 0.4
    for (const side of [-1, 1]) {
      disc(pen, side * 46, 0, 42 + hit * 5, front)
      disc(pen, side * 46 + look * 15, Math.cos(time * 7) * 12, 19, ink)
      disc(pen, side * 46 + look * 15 + 7, Math.cos(time * 7) * 12 - 7, 5, front)
    }
  },
  // A bell that will not stop.
  (pen, { front }, time, hit) => {
    pen.translate(0, -44)
    pen.rotate(Math.sin(time * 16) * (0.22 + hit * 0.25))
    pen.translate(0, 44)
    disc(pen, Math.sin(time * 16 + 1) * 12, 42, 11, front)
    pen.fillStyle = front
    pen.fill(bell)
    pen.strokeStyle = front
    pen.lineWidth = 7
    pen.lineCap = 'round'
    for (const side of [-1, 1]) {
      pen.beginPath()
      pen.arc(side * 40, -14, 26, side > 0 ? -0.7 : Math.PI - 0.7, side > 0 ? 0.7 : Math.PI + 0.7)
      pen.stroke()
    }
  },
  (pen, { front, back }, time, hit) => {
    pen.save()
    pen.rotate(time * 2.4)
    pen.scale(1 + hit * 0.15, 1 + hit * 0.15)
    pen.fillStyle = front
    pen.fill(burst)
    pen.restore()
    pen.fillStyle = back
    pen.beginPath()
    pen.roundRect(-8, -30, 16, 38, 8)
    pen.fill()
    disc(pen, 0, 22, 9, back)
  },
  // It plays by itself, of course.
  (pen, { front, back }, time, hit) => {
    for (const lag of [0, 0.5]) {
      const k = (time * 1.3 + lag) % 1
      pen.globalAlpha *= 1 - k
      pen.beginPath()
      pen.arc(0, 0, 48 + k * 44, 0, Math.PI * 2)
      pen.strokeStyle = front
      pen.lineWidth = 6
      pen.stroke()
      pen.globalAlpha /= Math.max(0.001, 1 - k)
    }
    disc(pen, 0, 0, 48 + hit * 6, front)
    pen.fillStyle = back
    pen.scale(0.72, 0.72)
    pen.fill(play)
  },
  (pen, { front }, time, hit) => {
    const beat = 1.12 + Math.max(0, Math.sin(time * 11)) * 0.22 + hit * 0.2
    pen.rotate(-0.12)
    pen.scale(beat, beat)
    pen.fillStyle = front
    pen.fill(heart)
  },
]

const widths = new Map<string, number>()

/** One post, its centre at 0,0. */
export function drawPost(pen: Pen, kind: number, width: number, height: number, tones: Tones, time: number, hit: number, shown: number) {
  if (shown <= 0.01) return
  const word = words[kind]
  pen.font = '800 100px "Lexend Deca Variable"'
  if (!widths.has(word)) widths.set(word, pen.measureText(word).width)
  pen.globalAlpha = shown
  // The word fills the lower part, the picture the upper one.
  const letters = height * 0.36
  pen.save()
  pen.translate(0, height / 2 - height * 0.09)
  pen.scale((width * 0.88) / widths.get(word)!, letters / 70)
  pen.fillStyle = tones.front
  pen.textAlign = 'center'
  pen.textBaseline = 'alphabetic'
  pen.fillText(word, 0, 0)
  pen.restore()
  pen.save()
  pen.translate(0, -height * 0.21)
  const size = (height * 0.52) / 100
  pen.scale(size, size)
  pictures[kind](pen, tones, time, hit)
  pen.restore()
  pen.globalAlpha = 1
}
