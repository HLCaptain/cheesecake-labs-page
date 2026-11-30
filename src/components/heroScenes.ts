/** A hero background painted once per animation frame. */
export interface Scene {
  /** Called with the hero's size whenever it changes. */
  resize?(width: number, height: number): void
  /** `pointer` is in hero coordinates, or (-1, -1) when the pointer is elsewhere. */
  draw(ctx: CanvasRenderingContext2D, width: number, height: number, pointer: { x: number; y: number }, dark: boolean): void
}

/** Dot grid that swells near the pointer. */
export function dotGrid(): Scene {
  const GAP = 32
  const BASE_RADIUS = 1
  const MAX_RADIUS = 3
  const INFLUENCE = 150

  return {
    draw(ctx, w, h, pointer, dark) {
      const rgb = dark ? '245,158,11' : '31,41,55'
      const baseAlpha = dark ? 0.25 : 0.5
      for (let x = GAP; x < w; x += GAP) {
        for (let y = GAP; y < h; y += GAP) {
          let radius = BASE_RADIUS
          let alpha = baseAlpha
          if (pointer.x >= 0 && pointer.y >= 0) {
            const dist = Math.hypot(x - pointer.x, y - pointer.y)
            if (dist < INFLUENCE) {
              const t = 1 - dist / INFLUENCE
              radius = BASE_RADIUS + (MAX_RADIUS - BASE_RADIUS) * t
              alpha = baseAlpha + 0.55 * t
            }
          }
          ctx.beginPath()
          ctx.arc(x, y, radius, 0, Math.PI * 2)
          ctx.fillStyle = `rgba(${rgb},${alpha})`
          ctx.fill()
        }
      }
    },
  }
}

/** Slowly drifting, pulsing orbs that glow near the pointer. */
export function floatingOrbs(): Scene {
  const ORB_COUNT = 18
  const INFLUENCE = 200
  let orbs: { x: number; y: number; radius: number; baseAlpha: number; vx: number; vy: number; phase: number; speed: number }[] = []
  let time = 0

  return {
    resize(w, h) {
      if (orbs.length > 0) return
      orbs = Array.from({ length: ORB_COUNT }, () => ({
        x: Math.random() * w,
        y: Math.random() * h,
        radius: 20 + Math.random() * 60,
        baseAlpha: 0.03 + Math.random() * 0.07,
        vx: (Math.random() - 0.5) * 0.3,
        vy: (Math.random() - 0.5) * 0.3,
        phase: Math.random() * Math.PI * 2,
        speed: 0.002 + Math.random() * 0.004,
      }))
    },
    draw(ctx, w, h, pointer, dark) {
      const rgb = dark ? '20,184,166' : '13,148,136'
      time += 1
      for (const orb of orbs) {
        orb.phase += orb.speed
        orb.x += orb.vx + Math.sin(orb.phase) * 0.2
        orb.y += orb.vy + Math.cos(orb.phase * 0.7) * 0.15

        // Wrap around edges
        if (orb.x < -orb.radius) orb.x = w + orb.radius
        if (orb.x > w + orb.radius) orb.x = -orb.radius
        if (orb.y < -orb.radius) orb.y = h + orb.radius
        if (orb.y > h + orb.radius) orb.y = -orb.radius

        let alpha = orb.baseAlpha
        let r = orb.radius
        if (pointer.x >= 0 && pointer.y >= 0) {
          const dist = Math.hypot(orb.x - pointer.x, orb.y - pointer.y)
          if (dist < INFLUENCE) {
            const t = 1 - dist / INFLUENCE
            alpha += 0.12 * t
            r += 8 * t
          }
        }
        alpha += Math.sin(time * 0.01 + orb.phase) * 0.02

        const gradient = ctx.createRadialGradient(orb.x, orb.y, 0, orb.x, orb.y, r)
        gradient.addColorStop(0, `rgba(${rgb},${alpha * 1.5})`)
        gradient.addColorStop(0.5, `rgba(${rgb},${alpha * 0.6})`)
        gradient.addColorStop(1, `rgba(${rgb},0)`)
        ctx.beginPath()
        ctx.arc(orb.x, orb.y, r, 0, Math.PI * 2)
        ctx.fillStyle = gradient
        ctx.fill()
      }
    },
  }
}
