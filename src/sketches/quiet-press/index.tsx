import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { Link } from 'react-router-dom'
import StudioFooter from '../../components/StudioFooter'
import StudioHeader from '../../components/StudioHeader'
import { Press } from './press'
import './quiet.css'

/** The act for MindShift: a loud feed takes the whole page until a thumb holds it down. */
export default function QuietPress() {
  const stage = useRef<HTMLDivElement>(null)
  const press = useRef<Press | null>(null)
  const box = useRef<HTMLInputElement>(null)
  const thumb = useRef(false)
  const [blocked, setBlocked] = useState(false)
  const [ticked, setTicked] = useState(false)
  /** The lift that ends the hold must not tick the habit that has just appeared under the same thumb. */
  const [lifted, setLifted] = useState(false)
  useEffect(() => {
    if (!blocked) return
    const free = () => window.setTimeout(() => setLifted(true), 350)
    let timer = 0
    const lift = () => { timer = free() }
    if (!thumb.current) lift()
    else for (const name of ['pointerup', 'pointercancel']) window.addEventListener(name, lift, { once: true })
    return () => {
      window.clearTimeout(timer)
      for (const name of ['pointerup', 'pointercancel']) window.removeEventListener(name, lift)
      setLifted(false)
    }
  }, [blocked])

  useEffect(() => {
    const root = stage.current!
    const find = (name: string) => root.querySelector<HTMLElement>(name)!
    const words = [...root.querySelectorAll<HTMLElement>('.statement-line > span')]
    const act = new Press({
      stage: root,
      air: find('.qp-air'),
      overlay: find('.qp-overlay') as HTMLCanvasElement,
      slot: find('.qp-slot'),
      bar: find('.qp-bar'),
      hold: find('.qp-hold'),
      verdict: find('.qp-verdict'),
      words,
      turning: [...words, ...root.querySelectorAll<HTMLElement>('.studio-name, .studio-tools, .qp-bar, .app-line h2, .open-app')],
      stuck: [
        { element: words[1], x: 0.97, y: 0.2 },
        { element: words[3], x: 0.1, y: 0.92 },
        { element: find('.studio-name'), x: 1.06, y: 0.3 },
        { element: find('.qp-slot'), x: 0.99, y: 0.02 },
        { element: find('.open-app'), x: 0.95, y: 0 },
      ],
      changed: (now) => {
        const keyboard = document.activeElement?.matches('.qp-hold')
        setBlocked(now)
        if (!now) setTicked(false)
        if (now && keyboard) requestAnimationFrame(() => box.current?.focus({ preventScroll: true }))
      },
    })
    press.current = act
    return () => { act.dispose(); press.current = null }
  }, [])

  const down = (event: PointerEvent) => {
    if (event.button || (event.target as HTMLElement).closest('.qp-instead')) return
    thumb.current = true
    press.current?.press(event.clientX, event.clientY)
  }
  const up = () => { thumb.current = false; press.current?.release() }
  const keyDown = (event: KeyboardEvent) => {
    if (event.key !== ' ' || event.repeat) return
    event.preventDefault()
    press.current?.press()
  }

  return (
    <div className="studio quiet-press">
      <div ref={stage} className="opening" data-blocked={blocked || undefined} data-ticked={ticked || undefined} data-lifted={lifted || undefined}>
        <div className="qp-air" aria-hidden="true" />
        <StudioHeader />
        <main className="stage">
          <h1 tabIndex={-1} className="statement">
            <span className="statement-line statement-one"><span>Small</span> <span>apps.</span></span>{' '}
            <span className="statement-line statement-two"><span>One</span> <span>job</span> <span>each.</span></span>
          </h1>
          <h2 className="statement qp-verdict" aria-hidden={!blocked || ticked} aria-live="polite">
            <span className="statement-line">Social Feed</span>{' '}
            <span className="statement-line">is blocked</span>
          </h2>
          <div className="act-slot qp-slot" onPointerDown={down} onPointerUp={up} onPointerCancel={up} onPointerLeave={up} onContextMenu={(event) => event.preventDefault()}>
            <p className="qp-bar">Social Feed</p>
            <button type="button" className="qp-hold" aria-label="Hold to block Social Feed" disabled={blocked} onKeyDown={keyDown} onKeyUp={up} onBlur={() => { if (!thumb.current) up() }} onClick={(event) => { if (!event.detail) press.current?.through() }}>Hold</button>
            <div className="qp-instead" inert={!blocked}>
              <label>
                <span className="qp-habit">Water the plants</span>
                <input ref={box} type="checkbox" checked={ticked} onChange={(event) => { setTicked(event.target.checked); press.current?.tickOff(event.target.checked) }} />
                <svg viewBox="0 0 40 40" aria-hidden="true"><path className="qp-faint" d="M11 21l6.5 6.5L30 14" /><path d="M11 21l6.5 6.5L30 14" pathLength="1" /></svg>
              </label>
            </div>
          </div>
          <div className="app-line">
            <span className="app-mark app-mark-letter" style={{ width: 48, height: 48, fontSize: 27 }} aria-hidden="true">M</span>
            <h2><strong>MindShift</strong> blocks the apps you choose.</h2>
            <button type="button" className="icon-button again" aria-label="Let the noise back in" disabled={!blocked} onClick={() => press.current?.again()}>
              <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
                <path d="M5 9h9.5a5 5 0 0 1 0 10H8M5 9l4-4M5 9l4 4" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
            <Link className="open-app" to="/mindshift" aria-label="Open MindShift">Open</Link>
          </div>
        </main>
        <canvas className="qp-overlay" aria-hidden="true" />
      </div>
      <StudioFooter />
    </div>
  )
}
