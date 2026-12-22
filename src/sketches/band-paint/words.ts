import { clamp, smooth, type Week } from './weeks'

/** Moves the words with the paint: a name lies on its week, turns into a spine when the week gets narrow, and into a flag when it is a hair. */
export function createWords(room: HTMLElement, weeks: Week[]) {
  const named = weeks.flatMap((week, i) => (week.name ? [i] : []))
  const all = (selector: string) => Array.from(room.querySelectorAll<HTMLElement>(selector))
  const names = all('.band-words li'), spines = all('.band-spine')
  const flag = room.querySelector<HTMLElement>('.band-flag')!
  const last = new WeakMap<HTMLElement, string>()
  const put = (element: HTMLElement, transform: string, opacity: number) => {
    const shown = opacity < 0.01 ? 'hidden' : `${transform}|${opacity.toFixed(3)}`
    if (last.get(element) === shown) return
    last.set(element, shown)
    element.style.visibility = shown === 'hidden' ? 'hidden' : 'visible'
    if (shown === 'hidden') return
    element.style.transform = transform
    element.style.opacity = opacity.toFixed(3)
  }
  let sizes: { text: number; spine: number; high: number }[] = []
  let flagText = ''
  const measure = () => {
    sizes = names.map((name, i) => ({ text: name.offsetWidth, spine: spines[i].offsetWidth, high: spines[i].offsetHeight }))
  }
  measure()
  return {
    measure,
    /** `flagged` is the week whose flag shows, or -1. */
    place(bounds: Float32Array, top: number, bottom: number, gutter: number, width: number, flagged: number) {
      named.forEach((week, i) => {
        const left = bounds[week], wide = bounds[week + 1] - left, { text, spine, high } = sizes[i]
        const x = clamp(gutter, left + 18, Math.max(left + 18, left + wide - text))
        const seen = (Math.min(width, x + text) - Math.max(0, x)) / text
        put(names[i], `translate3d(${x.toFixed(1)}px, ${(top + 20).toFixed(1)}px, 0)`, smooth(text * 0.94, text * 1.06, wide) * smooth(0.55, 0.92, seen))
        // The band begins with a ragged edge; the first name keeps clear of it.
        const sx = left + (wide + high) / 2 + (week ? 0 : 3)
        put(spines[i], `translate3d(${sx.toFixed(1)}px, ${top.toFixed(1)}px, 0) translateY(1.25rem) rotate(90deg)`, smooth(high * 1.02, high * 1.25, wide) * smooth(text * 0.94, text * 0.8, wide) * (spine < bottom - top - 30 ? 1 : 0))
      })
      if (flagged < 0) return put(flag, 'none', 0)
      const text = weeks[flagged].name ?? 'Test stripe'
      if (text !== flagText) flag.textContent = flagText = text
      const half = flag.offsetWidth / 2, middle = (bounds[flagged] + bounds[flagged + 1]) / 2
      put(flag, `translate3d(${clamp(middle - half, 8, width - half * 2 - 8).toFixed(1)}px, ${(top + 14).toFixed(1)}px, 0)`, 1)
    },
  }
}
