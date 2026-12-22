import { type CSSProperties, useEffect, useRef, useState } from 'react'
import { createRide, stops, type View } from './Ride'
import './higher-lower.css'

const says = ({ phase, streak }: View) => {
  if (phase === 'right') return streak === 1 ? 'Right. One stop closer.' : `Right. ${streak} in a row.`
  if (phase === 'wrong') return 'Wrong. One penalty point.'
  if (phase === 'home') return 'Five in a row. You are home.'
  return streak ? `${stops - streak} more to get home.` : 'Five right in a row gets you home.'
}

export default function HigherLower() {
  const parts = useRef<Record<string, HTMLElement | null>>({})
  const ride = useRef<ReturnType<typeof createRide> | null>(null)
  const [view, setView] = useState<View>({ phase: 'wait', streak: 0, open: '7 of hearts', turned: null })
  const part = (name: string) => (element: HTMLElement | null) => { parts.current[name] = element }

  useEffect(() => {
    const p = parts.current as Record<string, HTMLElement>
    const made = createRide({
      root: p.root, body: p.body, view: p.view, cards: p.cards as HTMLCanvasElement,
      table: p.table, open: p.open, next: p.next, labels: { higher: p.higher, lower: p.lower }, changed: setView,
    })
    ride.current = made
    return () => made.dispose()
  }, [])

  const home = view.phase === 'home'
  return (
    <main ref={part('root')} className="hl">
      <div ref={part('body')} className="hl-body">
        <ol className="hl-route" data-home={home} aria-label={`${view.streak} of ${stops} stops reached`}>
          {Array.from({ length: stops }, (_, i) => <li key={i} data-lit={i < view.streak} style={{ '--i': i } as CSSProperties} />)}
        </ol>
        <div ref={part('view')} className="hl-view" aria-hidden="true" />
        <div ref={part('table')} className="hl-table" />
        <div className="hl-play">
          <button ref={part('higher')} type="button" className="hl-say hl-higher" hidden={home} onClick={() => ride.current?.guess('higher')}><b lang="hu">Fölé</b> higher</button>
          <div ref={part('open')} className="hl-open" role="img" aria-label={`Face up: ${view.open}`} />
          <div
            ref={part('next')} className="hl-next" role="button" tabIndex={0}
            aria-label={view.turned ? `Turned: ${view.turned}` : 'Face down card. Arrow up guesses higher, arrow down guesses lower.'}
            onPointerDown={(e) => { if (ride.current?.press(e.clientY)) e.currentTarget.setPointerCapture(e.pointerId) }}
            onPointerMove={(e) => ride.current?.drag(e.clientY)}
            onPointerUp={() => ride.current?.release()}
            onPointerCancel={() => ride.current?.release()}
            onKeyDown={(e) => {
              if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return
              e.preventDefault()
              ride.current?.guess(e.key === 'ArrowUp' ? 'higher' : 'lower')
            }}
          />
          <button ref={part('lower')} type="button" className="hl-say hl-lower" hidden={home} onClick={() => ride.current?.guess('lower')}><b lang="hu">Alá</b> lower</button>
          {home && <button type="button" className="hl-again" onClick={() => ride.current?.again()}>Ride again</button>}
          <p className="hl-status" aria-live="polite">{says(view)}</p>
        </div>
        <canvas ref={part('cards')} className="hl-cards" aria-hidden="true" />
        <div className="hl-app">
          <span className="hl-mark" aria-hidden="true">B</span>
          <h1><strong lang="hu">Buszozás</strong> A party card game for 2 to 8 friends on one phone. For adults, also without alcohol.</h1>
        </div>
      </div>
    </main>
  )
}
