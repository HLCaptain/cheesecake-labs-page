import { reducedMotion } from './reduced'
import { dropPaint, paintSoon } from './spring'

/**
 * Marks in a contents list the section being read: the last heading that has reached the top,
 * where a jump from the list puts it. CSS's :target-current cannot do this in the hash build,
 * whose links are routes and not fragments.
 */
export function followReading(list: HTMLElement, ids: string[], opened: string) {
  const links = [...list.querySelectorAll('a')]
  const headings = ids.map((id) => document.getElementById(id)!)
  const mark = list.querySelector<HTMLElement>('.toc-mark')!
  const top = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) + 68
  const gone = new AbortController()
  let marked = -1
  // The section that was asked for. It stays marked on the way there, and at the foot of the page,
  // where the last headings cannot reach the top.
  let asked = ids.indexOf(opened)
  let gliding = false
  let timer = 0

  const read = () => {
    if (gliding) return asked
    const tops = headings.map((heading) => heading.getBoundingClientRect().top)
    if (innerHeight + scrollY >= document.documentElement.scrollHeight - 2) return asked >= 0 && tops[asked] > 0 ? asked : ids.length - 1
    asked = -1
    return Math.max(0, tops.filter((y) => y < top).length - 1)
  }
  const draw = () => {
    if (!list.offsetParent) return // a phone has no list
    const now = read()
    const link = links[now]
    mark.style.transform = `translate(${link.offsetLeft}px, ${link.offsetTop}px)`
    mark.style.height = `${link.offsetHeight}px`
    if (now === marked) return
    links[marked]?.removeAttribute('aria-current')
    link.setAttribute('aria-current', 'true')
    // The first time it is placed without a slide.
    if (marked >= 0) mark.classList.add('on')
    marked = now
    if (list.scrollHeight > list.clientHeight) list.scrollTo({ top: link.offsetTop - list.clientHeight / 2, behavior: reducedMotion() ? 'auto' : 'smooth' })
  }
  const redraw = () => paintSoon(draw)
  const arrive = () => {
    clearTimeout(timer)
    gliding = false
    redraw()
  }

  const { signal } = gone
  addEventListener('scroll', redraw, { passive: true, signal })
  addEventListener('scrollend', arrive, { signal })
  // The font's arrival and a turned phone move the headings.
  const sizes = new ResizeObserver(redraw)
  sizes.observe(list.parentElement!)
  redraw()

  return {
    glideTo(id: string) {
      asked = ids.indexOf(id)
      gliding = true
      clearTimeout(timer)
      timer = window.setTimeout(arrive, reducedMotion() ? 50 : 1500) // already there: no scroll ends
      redraw()
    },
    stop() {
      gone.abort()
      sizes.disconnect()
      clearTimeout(timer)
      dropPaint(draw)
    },
  }
}
