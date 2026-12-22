import { useEffect, useRef, useState } from 'react'
import { createTilt } from './control'
import { things } from './things'
import './tilt-light.css'

const Arrow = ({ back = false }) => (
  <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" style={back ? { rotate: '180deg' } : undefined}>
    <path d="M5 12h14M13 6l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)

export default function TiltLight() {
  const [index, setIndex] = useState(0)
  const [tilt, setTilt] = useState<'off' | 'on' | 'none'>('off')
  const root = useRef<HTMLDivElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const control = useRef<ReturnType<typeof createTilt> | null>(null)
  const from = useRef<number | null>(null)

  useEffect(() => {
    const all = (selector: string) => [...root.current!.querySelectorAll<HTMLElement>(selector)]
    control.current = createTilt(root.current!, stage.current!, all('.tl-thing'), all('.tl-job'), setIndex)
    return () => control.current?.dispose()
  }, [])

  const press = async () => {
    const on = tilt !== 'on'
    const works = await control.current!.tilt(on)
    setTilt(!on ? 'off' : works ? 'on' : 'none')
  }
  const drop = () => { from.current = null; control.current?.drop() }

  return (
    <div
      ref={root} className="tl"
      onKeyDown={(event) => {
        const by = { ArrowLeft: -1, ArrowRight: 1 }[event.key]
        if (by) { event.preventDefault(); control.current?.go(by) }
      }}
    >
      <main
        onPointerDown={(event) => { from.current = event.clientX; event.currentTarget.setPointerCapture(event.pointerId) }}
        onPointerMove={(event) => { if (from.current !== null) control.current?.drag(event.clientX - from.current) }}
        onPointerUp={drop} onPointerCancel={drop}
      >
        <div className="tl-jobs" aria-live="polite">
          {things.map(({ name, job }, i) => <h1 key={name} className="tl-job" aria-hidden={i !== index}>{job[0]} <br />{job[1]}</h1>)}
        </div>
        <div ref={stage} className="tl-stage" />
        <div className="tl-things" aria-hidden="true">
          {things.map(({ name, pieces }) => (
            <div key={name} className="tl-thing">
              {pieces.map((p, i) => (
                <div key={i} className={`tl-piece tl-${p.kind.replace(' ', ' tl-')}`} style={{ width: p.w, height: p.h, borderRadius: p.round, transform: `translate(${p.x - p.w / 2}px, ${p.y - p.h / 2}px) rotate(${p.turn}deg)` }}>
                  {p.text && <b>{p.text}</b>}
                  <i className="tl-shade" />
                </div>
              ))}
            </div>
          ))}
        </div>
      </main>
      <div className="tl-line">
        <p><strong>{things[index].name}</strong>{tilt === 'none' && <span role="status">No tilt here. Drag instead.</span>}</p>
        <button type="button" className="tl-round" aria-label="Previous app" aria-disabled={index === 0} onClick={() => control.current?.go(-1)}><Arrow back /></button>
        <button type="button" className="tl-round" aria-label="Next app" aria-disabled={index === things.length - 1} onClick={() => control.current?.go(1)}><Arrow /></button>
        <button type="button" className="tl-tilt" aria-pressed={tilt === 'on'} onClick={press}>Tilt</button>
      </div>
    </div>
  )
}
