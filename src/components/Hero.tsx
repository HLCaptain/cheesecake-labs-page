import { useEffect, useRef, type PointerEvent } from 'react'
import type { Brand } from '../brand'
import { scrollToSection } from '../scroll'

const buttonClass = 'px-6 py-3.5 rounded-xl font-semibold text-sm motion-safe:active:scale-95 transition-all duration-200 min-w-[180px]'

export default function Hero({ badge, title, text, primary, secondary, scene: createScene }: Brand['hero']) {
  const sectionRef = useRef<HTMLElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const pointer = useRef({ x: -1, y: -1 })

  /* Paint the brand's scene on the canvas behind the hero. */
  useEffect(() => {
    const canvas = canvasRef.current
    const section = sectionRef.current
    const ctx = canvas?.getContext('2d')
    // The scenes never stop moving, so reduced motion gets a plain background.
    if (!canvas || !section || !ctx || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    const scene = createScene()
    let width = 0
    let height = 0
    let frame = 0

    const resize = () => {
      const dpr = window.devicePixelRatio || 1
      const rect = section.getBoundingClientRect()
      width = rect.width
      height = rect.height
      canvas.width = width * dpr
      canvas.height = height * dpr
      canvas.style.width = `${width}px`
      canvas.style.height = `${height}px`
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      scene.resize?.(width, height)
    }

    const draw = () => {
      ctx.clearRect(0, 0, width, height)
      scene.draw(ctx, width, height, pointer.current, document.documentElement.dataset.theme !== 'light')
      frame = requestAnimationFrame(draw)
    }

    resize()
    frame = requestAnimationFrame(draw)
    const observer = new ResizeObserver(resize)
    observer.observe(section)

    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
    }
  }, [createScene])

  /* Staggered entrance of the hero content. */
  useEffect(() => {
    sectionRef.current?.querySelectorAll('.hero-fade-up').forEach((el, i) => {
      setTimeout(() => el.classList.add('visible'), 100 + i * 120)
    })
  }, [])

  const trackPointer = (e: PointerEvent<HTMLElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    pointer.current = { x: e.clientX - rect.left, y: e.clientY - rect.top }
  }

  return (
    <section
      id="hero"
      ref={sectionRef}
      onPointerMove={trackPointer}
      onPointerLeave={() => { pointer.current = { x: -1, y: -1 } }}
      className="relative min-h-screen flex flex-col items-center justify-center text-center px-6 pt-16 overflow-hidden"
    >
      <canvas ref={canvasRef} className="absolute inset-0 pointer-events-none z-0" aria-hidden="true" />

      <div className="relative z-10 max-w-4xl mx-auto flex flex-col items-center">
        <div className="hero-fade-up mb-6">
          <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium bg-accent/10 border border-accent/20 text-accent-text tracking-wide">
            <span className="w-1.5 h-1.5 rounded-full bg-accent-hover motion-safe:animate-pulse" aria-hidden="true" />
            {badge}
          </span>
        </div>

        <h1 tabIndex={-1} className="hero-fade-up text-5xl sm:text-6xl md:text-7xl font-bold tracking-tight leading-[1.08] sm:leading-none mb-6 text-ink outline-hidden">
          {title}
        </h1>

        <p className="hero-fade-up max-w-2xl text-lg sm:text-xl leading-relaxed sm:leading-7 mb-10 text-muted">{text}</p>

        <div className="hero-fade-up flex flex-col sm:flex-row items-center gap-4">
          <button onClick={() => scrollToSection(primary.href)} className={`${buttonClass} bg-accent text-on-accent hover:bg-accent-hover`}>
            {primary.label}
          </button>
          <button onClick={() => scrollToSection(secondary.href)} className={`${buttonClass} bg-surface text-ink border border-line`}>
            {secondary.label}
          </button>
        </div>
      </div>
    </section>
  )
}
