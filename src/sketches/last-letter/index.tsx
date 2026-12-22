import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react'
import { Scene } from '../../stage/Scene'
import { Race, type Report, type Spot, type Tag } from './Race'
import './lexi.css'

const put = (element: HTMLElement | null, { x, y, angle }: Tag) => {
  if (element) element.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%) rotate(${angle.toFixed(3)}rad)`
}

export default function LastLetter() {
  const backdrop = useRef<HTMLDivElement>(null)
  const you = useRef<HTMLSpanElement>(null)
  const rival = useRef<HTMLSpanElement>(null)
  const go = useRef<HTMLButtonElement>(null)
  const keys = useRef(false)
  const race = useRef<Race | null>(null)
  const touch = useRef({ i: -1, x: 0, y: 0, top: 0, far: 0, speed: 0, at: 0, last: 0 })
  const [report, setReport] = useState<Report | null>(null)
  const [spots, setSpots] = useState<Spot[]>([])
  const [middle, setMiddle] = useState({ top: 0, bottom: 0, edge: 0 })
  const [failed, setFailed] = useState(false)
  const [build, setBuild] = useState(0)

  useEffect(() => {
    let scene: Scene | null = null
    let sizes: ResizeObserver | null = null
    let gone = false
    document.fonts.ready.then(() => {
      if (gone || !backdrop.current) return
      try {
        scene = new Scene(backdrop.current, () => setBuild((n) => n + 1))
        const act = new Race(scene, {
          changed: setReport,
          laid: (next, zone) => { setSpots(next); setMiddle(zone) },
          moved: (mine, theirs) => { put(you.current, mine); put(rival.current, theirs) },
          hit: (force) => { if (touch.current.at) navigator.vibrate?.([12, 24, [30, 40, 30, 40, 30]][force] as number) },
        })
        act.calm = matchMedia('(prefers-reduced-motion: reduce)').matches
        race.current = act
        scene.setAct(act)
        sizes = new ResizeObserver(() => scene?.resize())
        sizes.observe(backdrop.current)
      } catch (error) {
        console.warn('The race cannot be drawn:', error)
        setFailed(true)
      }
    })
    return () => { gone = true; sizes?.disconnect(); scene?.dispose(); race.current = null }
  }, [build])

  const over = report?.phase === 'won' || report?.phase === 'lost'

  // The name tags are as long as the names.
  useEffect(() => {
    if (you.current && rival.current) race.current?.labels(you.current.offsetWidth, rival.current.offsetWidth)
  }, [report?.rival])

  // Letters come from the keyboard too, as they do in the game.
  useEffect(() => {
    const type = (event: globalThis.KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey || (event.target as HTMLElement).closest?.('input, textarea')) return
      keys.current = true
      const i = race.current?.find(event.key.toUpperCase()) ?? -1
      if (i >= 0) race.current?.place(i)
    }
    addEventListener('keydown', type)
    return () => removeEventListener('keydown', type)
  }, [])

  useEffect(() => {
    // The letter that had the keyboard is gone; the next go takes it over.
    if (over && keys.current) go.current?.focus({ preventScroll: true })
  }, [over])

  const press = (event: PointerEvent<HTMLButtonElement>, i: number) => {
    keys.current = false
    if (event.button !== 0) return
    // A letter touched while the word is still rolling in goes as soon as the race is on.
    if (!race.current?.take(i)) return race.current?.place(i)
    event.currentTarget.setPointerCapture(event.pointerId)
    const box = backdrop.current!.getBoundingClientRect()
    touch.current = { i, x: event.clientX, y: event.clientY, top: box.top, far: 0, speed: 0, at: event.timeStamp, last: event.clientY }
    race.current.carry(event.clientX - box.left, event.clientY - box.top)
  }
  const drag = (event: PointerEvent<HTMLButtonElement>) => {
    const t = touch.current
    if (t.i < 0) return
    const box = backdrop.current!.getBoundingClientRect()
    t.far = Math.max(t.far, Math.hypot(event.clientX - t.x, event.clientY - t.y))
    const dt = Math.max(4, event.timeStamp - t.at)
    t.speed += ((event.clientY - t.last) / dt - t.speed) * (1 - Math.exp(-dt / 40))
    t.at = event.timeStamp
    t.last = event.clientY
    race.current?.carry(event.clientX - box.left, event.clientY - box.top)
  }
  const release = (event: PointerEvent<HTMLButtonElement>) => {
    const t = touch.current
    if (t.i < 0) return
    t.i = -1
    if (event.timeStamp - t.at > 90) t.speed = 0
    // A tap, a throw, or a block carried most of the way: the word takes it. Laid back down: it stays.
    race.current?.drop(t.far < 8 || t.speed < -0.25 || t.last < t.y - 60)
  }

  const known = report ? [...report.word].map((letter, i) => (i === report.gap && !over ? 'blank' : letter)).join(' ') : ''

  return (
    <div className="lexi" data-phase={report?.phase} data-failed={failed || undefined} style={{ '--from': `${middle.top}px`, '--to': `${middle.bottom}px`, '--edge': `${middle.edge}px` } as CSSProperties}>
      <div ref={backdrop} className="lexi-stage" aria-hidden="true" />
      <span ref={rival} className="lexi-tag" data-who="rival">{report?.rival ?? 'Kite'}</span>
      <span ref={you} className="lexi-tag" data-who="you">You</span>

      <p className="sr-only">{known}</p>
      <div className="lexi-tray" role="group" aria-label="Letters to choose from">
        {!over && report?.loose.map((slab, i) => spots[i] && (
          <button
            key={`${report.word}${report.gap}${i}`}
            type="button"
            aria-label={slab.mark === 'open' ? slab.letter : `${slab.letter}, not in the word`}
            aria-disabled={slab.mark !== 'open' || slab.placed}
            style={{ left: spots[i].x - spots[i].w / 2, top: spots[i].y - spots[i].h, width: spots[i].w, height: spots[i].h + 14 }}
            onPointerDown={(event) => press(event, i)}
            onPointerMove={drag}
            onPointerUp={release}
            onPointerCancel={release}
            onClick={(event) => { if (event.detail === 0) race.current?.place(i) }}
          />
        ))}
      </div>

      {over && report && (
        <div className="lexi-end">
          {!report.untouched && <h2>{report.phase === 'lost' ? `${report.rival} finished 1st.` : report.calm ? 'You finished 1st.' : `You beat ${report.rival} by\u00a0${report.lead.toFixed(1)}\u00a0s.`}</h2>}
          <button ref={go} type="button" onClick={() => race.current?.again()}>
            {report.phase === 'lost' ? 'One more go' : report.untouched ? `Race ${report.next}` : report.next === report.rival ? `Race ${report.next} again` : `Now race ${report.next}`}
          </button>
        </div>
      )}
      <p className="sr-only" aria-live="polite">{report?.said}</p>

      <div className="lexi-line">
        <span className="lexi-mark" aria-hidden="true">L</span>
        <h1><strong>LexiDash</strong> races you to the word.</h1>
      </div>
    </div>
  )
}
