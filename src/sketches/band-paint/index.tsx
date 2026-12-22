import { useEffect, useMemo, useRef, useState, type PointerEvent } from 'react'
import StudioHeader from '../../components/StudioHeader'
import '../../pages/landing.css'
import './band.css'
import './paint.css'
import BandWords from './BandWords'
import { createBand } from './control'
import { readWeeks, sentence } from './weeks'

/** A new app every week, as one stroke of paint. Drag it along, or pull its lower edge to see every week. */
export default function BandPaint() {
  const { weeks, extra } = useMemo(readWeeks, [])
  const room = useRef<HTMLDivElement>(null)
  const hand = useRef<HTMLDivElement>(null)
  const grip = useRef<HTMLButtonElement>(null)
  const control = useRef<ReturnType<typeof createBand> | null>(null)
  const [back, setBack] = useState(true)

  useEffect(() => {
    let gone = false
    document.fonts.load('700 16px "Lexend Deca Variable"').catch(() => {}).then(() => {
      if (gone) return
      control.current = createBand({ room: room.current!, hand: hand.current!, grip: grip.current!, weeks, changed: (state) => setBack(state.back) })
    })
    return () => { gone = true; control.current?.dispose(); control.current = null }
  }, [weeks])

  const holds = (kind: 'band' | 'grip') => ({
    onPointerDown: (event: PointerEvent<HTMLElement>) => {
      if (event.button !== 0 || !event.isPrimary) return
      event.currentTarget.setPointerCapture(event.pointerId)
      event.currentTarget.dataset.held = 'true'
      control.current?.press(kind, event.clientX, event.clientY)
    },
    onPointerMove: (event: PointerEvent<HTMLElement>) => { if (event.currentTarget.dataset.held) control.current?.drag(event.clientX, event.clientY) },
    onPointerUp: (event: PointerEvent<HTMLElement>) => { delete event.currentTarget.dataset.held; control.current?.release() },
    onPointerCancel: (event: PointerEvent<HTMLElement>) => { delete event.currentTarget.dataset.held; control.current?.cancel() },
  })

  return (
    <div className="studio band-page">
      <StudioHeader />
      <h1 tabIndex={-1}><span>A new app</span> <span>every week.</span></h1>
      <main ref={room} className="band-room">
        <BandWords weeks={weeks} extra={extra} />
        <div
          ref={hand}
          className="band-hand"
          role="slider"
          tabIndex={0}
          aria-label="Weeks. Left and right move, Enter shows every week."
          aria-valuemin={1}
          aria-valuemax={weeks.length}
          aria-valuenow={weeks.length}
          aria-valuetext={sentence(weeks[weeks.length - 1])}
          onKeyDown={(event) => { if (control.current?.key(event.key)) event.preventDefault() }}
          {...holds('band')}
        />
        <button
          ref={grip}
          type="button"
          className="band-grip"
          aria-label={back ? 'Go back to one week' : 'See every week'}
          onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); control.current?.toggle() } }}
          {...holds('grip')}
        >
          <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true" data-back={back}>
            <path d="M12 5v13.5M6 13l6 6 6-6" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </main>
    </div>
  )
}
