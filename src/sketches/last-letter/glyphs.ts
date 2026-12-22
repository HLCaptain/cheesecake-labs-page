/** Block letters drawn as one heavy stroke in a tall box, so they fill a slab of any height without being stretched. */
type Pen = (box: { l: number; r: number; m: number; t: number; b: number; c: number; q: number; n: number }) => string

const pens: Record<string, Pen> = {
  A: ({ l, r, t, b, q, n }) => `M${l} ${b}V${t + q}Q${l} ${t} ${l + q} ${t}H${r - q}Q${r} ${t} ${r} ${t + q}V${b}M${l} ${n + (b - n) * 0.3}H${r}`,
  C: ({ l, r, t, b, q, c }) => `M${r} ${t + c}V${t + q}Q${r} ${t} ${r - q} ${t}H${l + q}Q${l} ${t} ${l} ${t + q}V${b - q}Q${l} ${b} ${l + q} ${b}H${r - q}Q${r} ${b} ${r} ${b - q}V${b - c}`,
  D: ({ l, r, t, b, q }) => `M${l} ${t}H${r - q}Q${r} ${t} ${r} ${t + q}V${b - q}Q${r} ${b} ${r - q} ${b}H${l}Z`,
  E: ({ l, r, t, b, n }) => `M${r} ${t}H${l}V${b}H${r}M${l} ${n}H${r}`,
  G: ({ l, r, m, t, b, q, c, n }) => `M${r} ${t + c}V${t + q}Q${r} ${t} ${r - q} ${t}H${l + q}Q${l} ${t} ${l} ${t + q}V${b - q}Q${l} ${b} ${l + q} ${b}H${r - q}Q${r} ${b} ${r} ${b - q}V${n}H${m}`,
  H: ({ l, r, t, b, n }) => `M${l} ${t}V${b}M${r} ${t}V${b}M${l} ${n}H${r}`,
  I: ({ m, t, b }) => `M${m} ${t}V${b}`,
  J: ({ l, r, t, b, q, c }) => `M${r} ${t}V${b - q}Q${r} ${b} ${r - q} ${b}H${l + q}Q${l} ${b} ${l} ${b - q}V${b - c}`,
  K: ({ l, r, t, b, n }) => `M${l} ${t}V${b}M${r} ${t}V${t + (n - t) * 0.55}L${l} ${n}L${r} ${b - (b - n) * 0.55}V${b}`,
  L: ({ l, r, t, b }) => `M${l} ${t}V${b}H${r}`,
  M: ({ l, r, m, t, b, n }) => `M${l} ${b}V${t}L${m} ${n}L${r} ${t}V${b}`,
  N: ({ l, r, t, b }) => `M${l} ${b}V${t}L${r} ${b}V${t}`,
  O: ({ l, r, t, b, q }) => `M${l + q} ${t}H${r - q}Q${r} ${t} ${r} ${t + q}V${b - q}Q${r} ${b} ${r - q} ${b}H${l + q}Q${l} ${b} ${l} ${b - q}V${t + q}Q${l} ${t} ${l + q} ${t}Z`,
  P: ({ l, r, t, b, q, n }) => `M${l} ${b}V${t}H${r - q}Q${r} ${t} ${r} ${t + q}V${n - q}Q${r} ${n} ${r - q} ${n}H${l}`,
  R: ({ l, r, m, t, b, q, n }) => `M${l} ${b}V${t}H${r - q}Q${r} ${t} ${r} ${t + q}V${n - q}Q${r} ${n} ${r - q} ${n}H${l}M${m} ${n}L${r} ${n + (b - n) * 0.42}V${b}`,
  S: ({ l, r, t, b, q, c, n }) => `M${r} ${t + c}V${t + q}Q${r} ${t} ${r - q} ${t}H${l + q}Q${l} ${t} ${l} ${t + q}V${n - q}Q${l} ${n} ${l + q} ${n}H${r - q}Q${r} ${n} ${r} ${n + q}V${b - q}Q${r} ${b} ${r - q} ${b}H${l + q}Q${l} ${b} ${l} ${b - q}V${b - c}`,
  T: ({ l, r, m, t, b }) => `M${l} ${t}H${r}M${m} ${t}V${b}`,
  U: ({ l, r, t, b, q }) => `M${l} ${t}V${b - q}Q${l} ${b} ${l + q} ${b}H${r - q}Q${r} ${b} ${r} ${b - q}V${t}`,
  Y: ({ l, r, m, t, b, q, n }) => `M${l} ${t}V${n - q}Q${l} ${n} ${l + q} ${n}H${r - q}Q${r} ${n} ${r} ${n - q}V${t}M${m} ${n}V${b}`,
}

export const letters = Object.keys(pens)
export const columns = 7
export const rows = Math.ceil(letters.length / columns)

/** One picture with every letter, white on black; each cell has the proportions of a slab's face. */
export function atlas(width: number, height: number) {
  const canvas = document.createElement('canvas')
  canvas.width = columns * width
  canvas.height = rows * height
  const context = canvas.getContext('2d')!
  context.fillStyle = '#000'
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.strokeStyle = '#fff'
  context.lineCap = 'square'
  context.lineJoin = 'miter'
  context.miterLimit = 1.6
  const stroke = width * 0.25
  context.lineWidth = stroke
  const side = width * 0.135 + stroke / 2
  const end = width * 0.17 + stroke / 2
  const box = { l: side, r: width - side, m: width / 2, t: end, b: height - end, c: height * 0.2, q: width * 0.2, n: height * 0.5 }
  letters.forEach((letter, i) => {
    context.setTransform(1, 0, 0, 1, (i % columns) * width, Math.floor(i / columns) * height)
    context.stroke(new Path2D(pens[letter](box)))
  })
  return canvas
}
