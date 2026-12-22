/** Draws what the page shows (boxes, words, line icons) into a canvas at the same places, so the liquid can carry it. */
export function paint(root: HTMLElement, canvas: HTMLCanvasElement, ratio: number) {
  const frame = root.getBoundingClientRect()
  canvas.width = Math.round(frame.width * ratio)
  canvas.height = Math.round(innerHeight * ratio)
  const ink = canvas.getContext('2d')!
  ink.scale(ratio, ratio)
  ink.translate(-frame.left, 0)
  const range = document.createRange()
  const visit = (element: Element) => {
    if (element.matches('.edge, canvas, [data-unpainted]')) return
    const style = getComputedStyle(element)
    if (style.visibility === 'hidden' || element.matches('.sr-only')) return
    if (element instanceof SVGElement) return drawing(element, style.color)
    const box = element.getBoundingClientRect()
    const from = style.getPropertyValue('--from').trim()
    if (from && element.matches('[data-body]')) {
      const radius = style.borderTopLeftRadius.endsWith('%') ? (parseFloat(style.borderTopLeftRadius) / 100) * box.width : parseFloat(style.borderTopLeftRadius)
      ink.fillStyle = from
      if (style.getPropertyValue('--to').trim()) {
        const fill = ink.createLinearGradient(box.left, 0, box.right, 0)
        fill.addColorStop(0.5, from); fill.addColorStop(0.5, style.getPropertyValue('--to').trim())
        ink.fillStyle = fill
      }
      ink.beginPath()
      ink.roundRect(box.left, box.top, box.width, box.height, Math.min(radius, box.width / 2, box.height / 2))
      ink.fill()
    }
    for (const child of element.childNodes) {
      if (child instanceof Element) { visit(child); continue }
      const words = child.textContent ?? ''
      if (!words.trim()) continue
      ink.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`
      ink.fillStyle = style.color
      const rise = ink.measureText('x').fontBoundingBoxAscent
      // Letter by letter at its measured place: kerning and tracking come along by themselves.
      for (let i = 0; i < words.length; i++) {
        if (!words[i].trim()) continue
        range.setStart(child, i); range.setEnd(child, i + 1)
        const at = range.getBoundingClientRect()
        ink.fillText(words[i], at.left, at.top + rise)
      }
    }
  }
  const drawing = (svg: SVGElement, color: string) => {
    for (const shape of svg.querySelectorAll<SVGGeometryElement>('path, circle')) {
      const map = shape.getScreenCTM()
      if (!map) continue
      ink.save()
      ink.transform(map.a, map.b, map.c, map.d, map.e, map.f)
      const line = new Path2D(shape.getAttribute('d') ?? undefined)
      if (shape instanceof SVGCircleElement) line.arc(shape.cx.baseVal.value, shape.cy.baseVal.value, shape.r.baseVal.value, 0, 7)
      const style = getComputedStyle(shape)
      if (style.fill !== 'none') { ink.fillStyle = color; ink.fill(line) }
      if (style.stroke !== 'none') { ink.strokeStyle = color; ink.lineWidth = parseFloat(style.strokeWidth); ink.lineCap = 'round'; ink.stroke(line) }
      ink.restore()
    }
  }
  visit(root)
}
