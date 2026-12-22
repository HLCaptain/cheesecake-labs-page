import { useEffect, useMemo, useRef, type PointerEvent } from 'react'
import StudioHeader from '../../components/StudioHeader'
import '../../pages/landing.css'
import '../band-paint/band.css'
import './speed.css'
import BandWords from '../band-paint/BandWords'
import { readWeeks, sentence } from '../band-paint/weeks'
import { createSpeedBand } from './control'

/** Every week in one stroke across the screen. How fast the thumb goes decides how many weeks you see. */
export default function BandSpeed() {
  const { weeks, extra } = useMemo(readWeeks, [])
  const room = useRef<HTMLDivElement>(null)
  const hand = useRef<HTMLDivElement>(null)
  const control = useRef<ReturnType<typeof createSpeedBand> | null>(null)

  useEffect(() => {
    let gone = false
    document.fonts.load('700 16px "Lexend Deca Variable"').catch(() => {}).then(() => {
      if (!gone) control.current = createSpeedBand({ room: room.current!, hand: hand.current!, weeks })
    })
    return () => { gone = true; control.current?.dispose(); control.current = null }
  }, [weeks])

  const drop = (event: PointerEvent<HTMLElement>) => { delete event.currentTarget.dataset.held; control.current?.release() }

  return (
    <div className="studio band-page speed-page">
      <StudioHeader />
      <h1 tabIndex={-1}><span>A new app</span> <span>every week.</span></h1>
      <main ref={room} className="band-room">
        <BandWords weeks={weeks} extra={extra} />
        <div
          ref={hand}
          className="band-hand"
          role="slider"
          tabIndex={0}
          aria-label="Weeks"
          aria-valuemin={1}
          aria-valuemax={weeks.length}
          aria-valuenow={weeks.length}
          aria-valuetext={sentence(weeks[weeks.length - 1])}
          onKeyDown={(event) => { if (control.current?.key(event.key)) event.preventDefault() }}
          onPointerDown={(event) => {
            if (event.button !== 0 || !event.isPrimary) return
            event.currentTarget.setPointerCapture(event.pointerId)
            event.currentTarget.dataset.held = 'true'
            control.current?.press(event.clientX, event.clientY)
          }}
          onPointerMove={(event) => { if (event.currentTarget.dataset.held) control.current?.drag(event.clientX, event.clientY) }}
          onPointerUp={drop}
          onPointerCancel={drop}
        />
        <p className="speed-hint">Drag slowly for one week, fast for all.</p>
      </main>
    </div>
  )
}
