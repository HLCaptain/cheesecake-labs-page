import { useEffect, useRef, useState } from 'react'
import StudioHeader from '../../components/StudioHeader'
import '../../pages/landing.css'
import { Band } from './Band'
import type { JobId } from './jobs'
import './hold-band.css'

const jobs: { id: JobId; name: string; does: string }[] = [
  { id: 'split', name: 'SplitEasy', does: 'splits the bill.' },
  { id: 'quiet', name: 'MindShift', does: 'swaps a noisy app for a habit.' },
  { id: 'word', name: 'LexiDash', does: 'races you to the word.' },
  { id: 'card', name: 'Buszozás', does: 'has you guess the next card.' },
]

export default function HoldBand() {
  const backdrop = useRef<HTMLDivElement>(null)
  const zone = useRef<HTMLButtonElement>(null)
  const band = useRef<Band | null>(null)
  const [at, setAt] = useState(0)
  const [done, setDone] = useState(false)
  const now = useRef(0)

  useEffect(() => {
    // A phone may take the graphics away; the light is built again where it was.
    let again = 0
    const build = () => {
      try { band.current = new Band(backdrop.current!, zone.current!, setDone) } catch { return }
      if (now.current) band.current.to(jobs[now.current].id)
      if (band.current.full) setDone(true)
      band.current.canvas.addEventListener('webglcontextlost', () => { band.current?.dispose(); again = window.setTimeout(build, 300) }, { once: true })
    }
    build()
    return () => { clearTimeout(again); band.current?.dispose() }
  }, [])

  const go = (next: number) => {
    now.current = (next + jobs.length) % jobs.length
    setAt(now.current)
    band.current?.to(jobs[now.current].id)
  }
  // A hold on finished light brings the next light first, so four holds in a row show all four.
  const start = (share: number) => {
    if (band.current?.full) go(now.current + 1)
    band.current?.start(share)
  }
  const stop = () => band.current?.stop()
  const job = jobs[at]

  return (
    <div className="studio hold-band">
      <StudioHeader />
      <div className="opening">
        <div ref={backdrop} className="backdrop" aria-hidden="true" />
        <main className="hb-stage">
          <h1 className="statement">
            <span className="statement-line statement-one">Small apps.</span>{' '}
            <span className="statement-line statement-two">One job each.</span>
          </h1>
          <button ref={zone} type="button" className="hb-zone" aria-label={`Hold: ${job.name} ${job.does}`} aria-pressed={done}
            onPointerDown={(event) => { if (event.button) return; const box = event.currentTarget.getBoundingClientRect(); start((event.clientX - box.left) / box.width) }}
            onPointerUp={stop} onPointerCancel={stop} onPointerLeave={stop} onBlur={stop}
            onContextMenu={(event) => event.preventDefault()}
            onKeyDown={(event) => {
              if (event.key === ' ' || event.key === 'Enter') { event.preventDefault(); if (!event.repeat) start(0.5) }
              if (event.key === 'ArrowRight') go(now.current + 1)
              if (event.key === 'ArrowLeft') go(now.current - 1)
            }}
            onKeyUp={(event) => { if (event.key === ' ' || event.key === 'Enter') { event.preventDefault(); stop() } }} />
          <div className="hb-foot">
            <h2 aria-live="polite"><strong>{job.name}</strong> {job.does}</h2>
            <p>{done ? 'Hold again for the next app' : 'Hold the light'}</p>
          </div>
        </main>
      </div>
    </div>
  )
}
