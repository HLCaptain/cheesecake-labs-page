/** The passengers, drawn in code. The same four people sit in the bus and appear on the picture cards. */
export type Pen = CanvasRenderingContext2D

export interface Person {
  skin: string
  shade: string
  hair: string
  coat: string
  trim: string
  lips: string
  kind: 'bob' | 'beard' | 'curls' | 'quiff'
}

export interface Mood {
  /** -1..1, where the eyes look. */
  lookX: number
  lookY: number
  /** 0 calm, 1 holding the breath. */
  awe: number
  /** 0 calm, 1 laughing out loud. */
  laugh: number
  /** Head turn against the shoulders, in radians. */
  nod: number
  /** 0 open, 1 shut. */
  blink: number
}

export const calm: Mood = { lookX: 0, lookY: 0, awe: 0, laugh: 0, nod: 0, blink: 0 }

export const people: Person[] = [
  { kind: 'bob', skin: '#f4bd98', shade: '#dd9672', hair: '#14233f', coat: '#2f6bff', trim: '#d7f36b', lips: '#d42b4f' },
  { kind: 'beard', skin: '#e9a479', shade: '#c97d55', hair: '#c9431f', coat: '#f3ead8', trim: '#d9c9ab', lips: '#8f2f24' },
  { kind: 'curls', skin: '#93583a', shade: '#74402a', hair: '#2b1430', coat: '#ff6a55', trim: '#ffd35c', lips: '#5d1a26' },
  { kind: 'quiff', skin: '#d58d63', shade: '#b36c45', hair: '#203a34', coat: '#6b3fa0', trim: '#f6b8d6', lips: '#7c2c2c' },
]

const oval = (c: Pen, x: number, y: number, rx: number, ry: number, color: string, turn = 0) => {
  c.fillStyle = color
  c.beginPath()
  c.ellipse(x, y, rx, ry, turn, 0, 7)
  c.fill()
}

type Hat = 'crown' | 'tiara' | 'cap'

/** Head centre at 0,0; about 100 units wide, shoulders end at y 230. */
export function drawPerson(c: Pen, p: Person, mood: Mood, hat?: Hat) {
  drawBody(c, p)
  drawHead(c, p, mood, hat)
}

export function drawBody(c: Pen, p: Person) {
  const { kind } = p
  // Shoulders
  const broad = kind === 'beard' ? 112 : kind === 'curls' ? 92 : 88
  c.fillStyle = p.coat
  c.beginPath()
  c.moveTo(-broad, 240)
  c.bezierCurveTo(-broad - 4, 130, -broad * 0.75, 108, -26, 92)
  c.lineTo(26, 92)
  c.bezierCurveTo(broad * 0.75, 108, broad + 4, 130, broad, 240)
  c.fill()
}

export function drawHead(c: Pen, p: Person, mood: Mood, hat?: Hat) {
  const { kind } = p
  const line = (width: number, color: string, path: () => void) => {
    c.strokeStyle = color
    c.lineWidth = width
    c.lineCap = c.lineJoin = 'round'
    c.beginPath()
    path()
    c.stroke()
  }
  c.save()
  c.translate(0, 74)
  c.rotate(mood.nod)
  c.translate(0, -74)
  // Hair behind the head
  if (kind === 'bob') {
    c.fillStyle = p.hair
    c.beginPath()
    c.moveTo(-60, 62)
    c.bezierCurveTo(-68, -20, -58, -76, 0, -78)
    c.bezierCurveTo(58, -76, 68, -20, 60, 62)
    c.lineTo(28, 66)
    c.lineTo(-28, 66)
    c.fill()
  }
  if (kind === 'curls')
    for (const [x, y, r] of [[-46, -34, 34], [-20, -66, 36], [22, -68, 36], [48, -32, 34], [-60, 4, 28], [60, 6, 28], [-54, 38, 24], [54, 40, 24]]) oval(c, x, y, r, r, p.hair)
  // Neck
  c.fillStyle = p.shade
  c.beginPath()
  c.roundRect(-22, 36, 44, 74, 20)
  c.fill()
  if (kind === 'beard') { c.fillStyle = p.trim; c.beginPath(); c.roundRect(-36, 78, 72, 28, 14); c.fill() }
  if (kind === 'quiff') { c.fillStyle = p.trim; c.beginPath(); c.moveTo(-34, 90); c.lineTo(0, 122); c.lineTo(34, 90); c.lineTo(20, 80); c.lineTo(0, 100); c.lineTo(-20, 80); c.fill() }
  if (kind === 'curls') line(6, p.trim, () => c.ellipse(0, 88, 27, 18, 0, 0.2, Math.PI - 0.2))
  // Ears and face
  if (kind !== 'bob') { oval(c, -47, 4, 10, 14, p.shade); oval(c, 47, 4, 10, 14, p.shade) }
  const jaw = kind === 'beard' ? 42 : kind === 'quiff' ? 30 : 33
  c.fillStyle = p.skin
  c.beginPath()
  c.moveTo(-47, -18)
  c.bezierCurveTo(-47, -74, 47, -74, 47, -18)
  c.bezierCurveTo(48, 22, jaw, 40 + mood.laugh * 5, jaw * 0.55, 57 + mood.laugh * 6)
  c.quadraticCurveTo(0, 68 + mood.laugh * 8, -jaw * 0.55, 57 + mood.laugh * 6)
  c.bezierCurveTo(-jaw, 40 + mood.laugh * 5, -48, 22, -47, -18)
  c.fill()
  // Beard
  if (kind === 'beard') {
    c.fillStyle = p.hair
    c.beginPath()
    c.moveTo(-49, -4)
    c.bezierCurveTo(-54, 50, -36, 92, 0, 94)
    c.bezierCurveTo(36, 92, 54, 50, 49, -4)
    c.bezierCurveTo(42, 14, 30, 20, 0, 20)
    c.bezierCurveTo(-30, 20, -42, 14, -49, -4)
    c.fill()
  }
  // Mouth
  const open = Math.max(mood.laugh * 15, mood.awe * 7)
  const wide = 15 + mood.laugh * 11 - mood.awe * 8
  const my = 35
  if (open > 1.2) {
    c.fillStyle = '#4a1020'
    c.beginPath()
    c.moveTo(-wide, my - mood.laugh * 5)
    c.quadraticCurveTo(0, my - open * (mood.awe > mood.laugh ? 1.5 : 0.1), wide, my - mood.laugh * 5)
    c.quadraticCurveTo(wide * 0.8, my + open * 1.5, 0, my + open * 1.5)
    c.quadraticCurveTo(-wide * 0.8, my + open * 1.5, -wide, my - mood.laugh * 5)
    c.fill()
    if (mood.laugh > 0.4) { c.fillStyle = '#fff8ec'; c.beginPath(); c.roundRect(-wide * 0.72, my - 3, wide * 1.44, 6, 3); c.fill() }
  } else if (kind === 'bob') {
    c.fillStyle = p.lips
    c.beginPath()
    c.moveTo(-15, my); c.quadraticCurveTo(-6, my - 8, 0, my - 4); c.quadraticCurveTo(6, my - 8, 15, my); c.quadraticCurveTo(0, my + 12, -15, my)
    c.fill()
  } else line(5, p.lips, () => { c.moveTo(-wide, my - 1); c.quadraticCurveTo(2, my + 6, wide, my - 4) })
  // Nose
  line(6, p.shade, () => { c.moveTo(3, -10); c.lineTo(9, 13); c.quadraticCurveTo(4, 18, -4, 15) })
  if (kind === 'quiff') { c.fillStyle = p.hair; c.beginPath(); c.moveTo(-22, 29); c.quadraticCurveTo(-10, 17, 0, 23); c.quadraticCurveTo(10, 17, 22, 29); c.quadraticCurveTo(8, 27, 0, 28); c.quadraticCurveTo(-8, 27, -22, 29); c.fill() }
  // Eyes and brows
  for (const side of [-1, 1]) {
    const x = side * 20
    const y = -8
    const shut = Math.max(mood.blink, mood.laugh * 0.9)
    if (shut > 0.75) line(5, '#23182a', () => { c.moveTo(x - 9, y + 2); c.quadraticCurveTo(x, y - 7, x + 9, y + 2) })
    else {
      const tall = (8 + mood.awe * 3.5) * (1 - shut * 0.8)
      oval(c, x, y, 10.5, tall, '#fffaf0')
      c.save()
      c.beginPath(); c.ellipse(x, y, 10.5, tall, 0, 0, 7); c.clip()
      oval(c, x + mood.lookX * 5, y + mood.lookY * 4, 5.4, 5.8, '#23182a')
      // A heavy upper lid: it is late.
      c.fillStyle = p.shade
      c.fillRect(x - 12, y - 14, 24, 14 - tall * 0.45 - mood.awe * 6)
      c.restore()
    }
    const lift = mood.awe * 9 + mood.laugh * 4
    line(kind === 'beard' ? 8 : 6, p.hair, () => { c.moveTo(x - side * 9, y - 17 - lift); c.quadraticCurveTo(x + side * 2, y - 23 - lift, x + side * 13, y - 16 - lift * 0.8) })
  }
  // Hair in front
  c.fillStyle = p.hair
  if (kind === 'bob') {
    c.beginPath()
    c.moveTo(-54, 10); c.bezierCurveTo(-60, -84, 60, -84, 54, 10); c.lineTo(44, 6); c.quadraticCurveTo(46, -22, 40, -32); c.quadraticCurveTo(0, -26, -40, -32); c.quadraticCurveTo(-46, -22, -44, 6)
    c.fill()
    for (const x of [-52, 52]) line(4.5, p.trim, () => c.ellipse(x, 40, 9, 13, 0, 0, 7))
  }
  if (kind === 'curls') for (const [x, y, r] of [[-34, -46, 19], [-12, -56, 19], [12, -57, 19], [34, -46, 19]]) oval(c, x, y, r, r, p.hair)
  if (kind === 'quiff') {
    c.beginPath()
    c.moveTo(-50, -6); c.bezierCurveTo(-58, -52, -40, -66, -20, -66); c.bezierCurveTo(-6, -98, 50, -100, 58, -72); c.bezierCurveTo(60, -56, 52, -40, 50, -6)
    c.quadraticCurveTo(44, -32, 34, -40); c.quadraticCurveTo(-6, -34, -34, -42); c.quadraticCurveTo(-46, -30, -50, -6)
    c.fill()
    for (const x of [-21, 21]) line(4, '#f8e9c8', () => c.ellipse(x, -7, 17, 16, 0, 0, 7))
    line(4, '#f8e9c8', () => { c.moveTo(-5, -9); c.lineTo(5, -9) })
  }
  if (hat === 'crown' || hat === 'tiara') {
    const low = hat === 'tiara' ? -52 : -44
    c.fillStyle = '#ffd35c'
    c.beginPath()
    c.moveTo(-46, low); c.lineTo(-56, low - 48); c.lineTo(-26, low - 24); c.lineTo(0, low - 62); c.lineTo(26, low - 24); c.lineTo(56, low - 48); c.lineTo(46, low)
    c.quadraticCurveTo(0, low - 14, -46, low)
    c.fill()
    for (const [x, y] of [[-56, low - 50], [0, low - 64], [56, low - 50]]) oval(c, x, y, 7, 7, '#ff6a55')
  }
  if (hat === 'cap') {
    c.fillStyle = '#2f6bff'
    c.beginPath(); c.moveTo(-52, -34); c.bezierCurveTo(-66, -98, 66, -98, 52, -34); c.quadraticCurveTo(0, -48, -52, -34); c.fill()
    c.fillStyle = '#14233f'
    c.beginPath(); c.moveTo(-50, -34); c.quadraticCurveTo(0, -50, 50, -34); c.quadraticCurveTo(42, -20, 0, -26); c.quadraticCurveTo(-42, -20, -50, -34); c.fill()
    oval(c, 0, -62, 9, 9, '#d7f36b')
  }
  c.restore()
}
