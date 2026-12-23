import { Scene } from '../../stage/Scene'
import { ReceiptAct, type Snapshot } from './ReceiptAct'

export interface ReceiptControl {
  press(clientX: number, clientY: number): void
  drag(clientX: number, clientY: number): void
  release(): void
  key(key: string): boolean
  again(): void
  dispose(): void
}

interface Parts {
  backdrop: HTMLElement
  slot: HTMLElement
  grip: HTMLElement
  pegs: HTMLElement[]
  changed(state: Snapshot): void
  lost(): void
}

/** How the act tears by itself: straight, then over to you, then back. */
const showing = (k: number) => 0.5 + Math.sin(Math.max(0, k - 0.06) * 7.2) * 0.27 * (1 - 0.1 * k)
const straight = (k: number) => 0.5 + Math.sin(k * 9) * 0.02

/** Wires the act to the page: canvas, grip, the name it hangs from, keyboard, and what it does untouched. */
export function createReceipt({ backdrop, slot, grip, pegs, changed, lost }: Parts): ReceiptControl {
  const scene = new Scene(backdrop, lost)
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  let origin = { x: 0, y: 0 }
  let offset = { x: 0, y: 0 }
  let start = { x: 0, y: 0 }
  let travelled = 0
  let gripAt = { x: 0, y: 0 }
  let holding = false
  let lean = 0.5
  let refocus = false
  let split = 0
  const words = pegs.map((element) => ({ element, y: 0, speed: 0, turn: 0, turnSpeed: 0, middle: 0, width: 1 }))
  let settled = true
  // Only a box can move by itself.
  for (const { element } of words) if (getComputedStyle(element).display === 'inline') element.style.display = 'inline-block'

  const act = new ReceiptAct(scene, slot, {
    changed: (state) => {
      // Android gives a small knock for every dish that parts; other phones have no such interface.
      if (holding && state.split > split) navigator.vibrate?.(8)
      split = state.split
      changed(state)
      if (!refocus || state.done) return
      // The button that was pressed is gone; the keyboard goes back to the grip once that is on the page again.
      refocus = false
      requestAnimationFrame(() => grip.focus({ preventScroll: true }))
    },
    moved: ({ x, y, shown }, tension, seam, dt) => {
      gripAt = { x, y }
      grip.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`
      grip.dataset.shown = String(shown)
      if (settled && tension < 0.01) return
      // The receipt hangs from these words: pulling it drags them down, letting go lets them bounce.
      let energy = 0
      for (const word of words) {
        const near = Math.exp(-(((word.middle - seam) / (word.width * 1.1)) ** 2))
        const goal = tension * near * 7
        word.speed += ((goal - word.y) * 320 - word.speed * 13) * dt
        word.y += word.speed * dt
        const lever = Math.max(-1, Math.min(1, (seam - word.middle) / word.width))
        word.turnSpeed += ((tension * near * lever * 1.6 - word.turn) * 300 - word.turnSpeed * 12) * dt
        word.turn += word.turnSpeed * dt
        energy += Math.abs(word.speed) * 0.02 + Math.abs(word.y) + Math.abs(word.turn)
        word.element.style.transform = `translateY(${word.y.toFixed(2)}px) rotate(${word.turn.toFixed(3)}deg)`
      }
      settled = energy < 0.05
      if (settled) for (const word of words) word.element.style.transform = ''
    },
    parted: () => {
      if (holding || travelled) navigator.vibrate?.(22)
      if (reduced.matches) return
      settled = false
      words.forEach((word, i) => {
        word.speed = -150 - i * 25
        word.turnSpeed = (i - 1) * 22
      })
    },
  })

  const measure = () => {
    const box = backdrop.getBoundingClientRect()
    for (const word of words) {
      const place = word.element.getBoundingClientRect()
      word.middle = place.left - box.left + place.width / 2
      word.width = place.width
    }
    scene.resize()
  }
  act.calm = reduced.matches
  scene.setAct(act)
  measure()
  const sizes = new ResizeObserver(measure)
  sizes.observe(backdrop)
  sizes.observe(slot)

  let untouched = true
  let printed = false
  let seen = false
  /** Untouched, the act tears a little by itself, once, and waits for the visitor. */
  const perform = () => {
    if (!untouched || !printed || !seen) return
    untouched = false
    act.pause(0.35, () => {
      // It stops where the grip stands beside the dish given to you, over no words.
      const [, above, given] = act.lines
      act.play(1.8, showing, given - 0.9 * (given - above))
    })
  }
  const sight = new IntersectionObserver(([entry]) => {
    seen = entry.isIntersecting
    perform()
  }, { threshold: 0.5 })
  if (reduced.matches) act.still()
  else {
    act.feed(1.1, () => {
      printed = true
      perform()
    })
    sight.observe(slot)
  }

  const take = () => {
    untouched = false
    act.halt()
  }

  return {
    press(clientX, clientY) {
      take()
      const box = backdrop.getBoundingClientRect()
      origin = { x: box.left, y: box.top }
      start = { x: clientX, y: clientY }
      // Keep the distance between thumb and grip, so nothing jumps on touch.
      offset = { x: gripAt.x - (clientX - origin.x), y: gripAt.y - (clientY - origin.y) }
      travelled = 0
      holding = true
      grip.dataset.held = 'true'
    },
    drag(clientX, clientY) {
      if (!holding) return
      travelled = Math.max(travelled, Math.hypot(clientX - start.x, clientY - start.y))
      if (travelled > 4) act.hold(clientX - origin.x + offset.x, clientY - origin.y + offset.y)
    },
    release() {
      if (!holding) return
      holding = false
      delete grip.dataset.held
      act.release()
      // A tap does the whole job.
      if (travelled <= 4 && !act.finished) act.play(1.3, straight)
    },
    key(key) {
      const { lines, tear } = act
      const nudge = { ArrowLeft: -0.25, ArrowRight: 0.25 }[key]
      if (nudge) {
        take()
        lean = Math.min(0.75, Math.max(0.25, lean + nudge))
        return true
      }
      if (key === 'ArrowUp') {
        take()
        const next = [...lines].reverse().find((v) => v < tear.tip - 2)
        if (next === undefined) return true
        act.reach(next - 12, lean)
      } else if (key === 'ArrowDown') {
        take()
        act.reach((lines.find((v) => v > tear.tip + 2) ?? tear.start) + 14, lean)
      } else if (key === 'Enter' || key === ' ' || key === 'End') {
        take()
        act.play(1.3, straight)
      } else if (key === 'Home') {
        take()
        act.mend()
      } else return false
      return true
    },
    again() {
      take()
      lean = 0.5
      refocus = document.activeElement?.matches('[data-again]') ?? false
      act.mend()
    },
    dispose() {
      sizes.disconnect()
      sight.disconnect()
      for (const word of words) word.element.style.transform = word.element.style.display = ''
      scene.dispose()
    },
  }
}

