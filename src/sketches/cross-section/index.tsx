import { useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import StudioHeader from '../../components/StudioHeader'
import '../../pages/landing.css'
import { paintFace, Roll, withWords, type Plan } from './block'
import './cross-section.css'

const inside = [
  { name: 'SplitEasy', job: 'splits the bill.' },
  { name: 'MindShift', job: 'swaps a blocked app for a habit.' },
  { name: 'LexiDash', job: 'is a race on words.', letters: ['J', 'B'] },
  { name: 'Buszozás', job: 'is a drinking game.' },
]

export default function CrossSection() {
  const block = useRef<HTMLDivElement>(null)
  const words = useRef<HTMLElement>(null)
  const face = useRef<HTMLCanvasElement>(null)
  const roll = useRef<HTMLCanvasElement>(null)
  const cover = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const root = block.current!
    const reduced = matchMedia('(prefers-reduced-motion: reduce)')
    let cutter: Roll | null = null
    let waiting = 0
    // Kept while the page lives: losing it at once can empty the picture before the browser has copied it.
    const press = document.createElement('canvas')

    const paint = () => {
      const home = root.getBoundingClientRect()
      const plan: Plan = {
        width: home.width,
        height: home.height,
        joins: [...root.querySelectorAll('[data-layer]')].slice(1).map((layer) => layer.getBoundingClientRect().top - home.top),
        buried: [...root.querySelectorAll('[data-buried]')].map((thing) => {
          const box = thing.getBoundingClientRect()
          return [box.left - home.left + box.width / 2, box.top - home.top + box.height / 2, box.width / 2]
        }),
      }
      const scale = paintFace(press, face.current!, plan)
      if (!scale) return
      root.dataset.painted = 'true'
      if (reduced.matches) { cutter?.dispose(); cutter = null; root.dataset.open = 'true'; return }
      delete root.dataset.open
      cutter ??= new Roll(roll.current!, cover.current!)
      cutter.colors = null
      cutter.load(plan, withWords(face.current!, words.current!, scale))
    }
    const soon = () => { clearTimeout(waiting); waiting = window.setTimeout(paint, 80) }

    // A phone (or a browser that is still starting) may take the graphics away: paint again when they are back.
    const lost = (event: Event) => event.preventDefault()
    const back = () => { cutter?.dispose(); cutter = null; soon() }
    const canvases = [press, face.current!, roll.current!]
    for (const canvas of canvases) {
      canvas.addEventListener('webglcontextlost', lost)
      for (const name of ['webglcontextrestored', 'contextrestored']) canvas.addEventListener(name, back)
    }

    void document.fonts.ready.then(paint)
    const sizes = new ResizeObserver(soon)
    sizes.observe(root)
    const theme = new MutationObserver(soon)
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
    reduced.addEventListener('change', soon)
    return () => {
      clearTimeout(waiting)
      for (const canvas of canvases) for (const name of ['webglcontextrestored', 'contextrestored']) canvas.removeEventListener(name, back)
      sizes.disconnect()
      theme.disconnect()
      reduced.removeEventListener('change', soon)
      cutter?.dispose()
      press.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext()
    }
  }, [])

  return (
    <div className="studio cross-section">
      <StudioHeader />
      <div ref={block} className="block">
        <canvas ref={face} className="face" aria-hidden="true" />
        <main ref={words}>
          <div data-layer className="top">
            <h1 tabIndex={-1} className="statement">
              <span className="statement-line statement-one">Small apps.</span>{' '}
              <span className="statement-line statement-two">One job each.</span>
            </h1>
          </div>
          {inside.map(({ name, job, letters }) => (
            <section key={name} data-layer className="app">
              <h2><strong>{name}</strong> {job}</h2>
              <div data-buried className="buried" aria-hidden="true">{letters?.map((letter) => <span key={letter}>{letter}</span>)}</div>
            </section>
          ))}
          <section data-layer className="challenge">
            <h2>One new app a week.</h2>
            <p>Each one goes on top of the last. There is no end date.</p>
          </section>
          <section data-layer id="contact" className="base">
            <h2>The fine print</h2>
            <ul>
              <li><Link to="/mindshift/privacy">Privacy</Link></li>
              <li><Link to="/mindshift/terms">Terms</Link></li>
              <li><a href="https://github.com/HLCaptain">GitHub</a></li>
              <li><a href="https://x.com/hlcaptain">Write to me on X</a></li>
            </ul>
          </section>
        </main>
      </div>
      <div ref={cover} className="cover" aria-hidden="true" />
      <canvas ref={roll} className="roll" aria-hidden="true" />
    </div>
  )
}
