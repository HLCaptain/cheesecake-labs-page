import { useEffect, useRef, useState, type FormEvent, type PointerEvent } from 'react'
import { flushSync } from 'react-dom'
import { createBand, type Step } from './control'
import './next-week.css'

const apps = ['SplitEasy', 'MindShift', 'LexiDash']

export default function NextWeek() {
  const [step, setStep] = useState<Step>('rest')
  const [note, setNote] = useState('')
  const [address, setAddress] = useState('')
  const [laid, show] = useState(false)
  const lying = useRef(false)
  const pressing = useRef(false)
  const root = useRef<HTMLDivElement>(null)
  const part = useRef<Record<string, HTMLElement | null>>({})
  const band = useRef<ReturnType<typeof createBand> | null>(null)
  const timers = useRef<number[]>([])
  const set = (name: string) => (element: HTMLElement | null) => { part.current[name] = element }

  useEffect(() => {
    const p = part.current
    band.current = createBand({
      root: root.current!, title: p.title!, names: p.names!, words: p.words!, foot: p.foot!,
    })
    const waiting = timers.current
    return () => { waiting.forEach(clearTimeout); band.current?.dispose(); band.current = null }
  }, [])

  /** Whether the words lie on the band or are still the field's. */
  const setLaid = (now: boolean) => { lying.current = now; show(now) }
  const later = (ms: number, run: () => void) => {
    timers.current.push(window.setTimeout(run, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : ms))
  }
  const middle = (element: HTMLElement) => {
    const box = element.getBoundingClientRect()
    return { x: box.left + box.width / 2, y: box.top + box.height / 2 }
  }

  const open = (x: number, y: number) => {
    const blank = part.current.blank!
    band.current?.go('open', x || y ? { x, y } : middle(blank))
    flushSync(() => setStep('open'))
    part.current.field!.focus({ preventScroll: true })
  }
  const close = () => {
    band.current?.go('rest')
    flushSync(() => setStep('rest'))
    part.current.blank!.focus({ preventScroll: true })
  }
  const ready = () => (part.current.form as HTMLFormElement).checkValidity() && note.trim() !== ''
  const hold = () => {
    if (!ready()) return
    pressing.current = true
    band.current?.lay()
    setLaid(true)
    band.current?.sink(0.45)
  }
  const letGo = () => {
    if (!pressing.current) return
    pressing.current = false
    band.current?.raise()
    setLaid(false)
  }
  const send = (event: FormEvent) => {
    event.preventDefault()
    if (!note.trim()) { setNote(''); part.current.field!.focus(); return }
    if (!lying.current) band.current?.lay()
    setLaid(true)
    ;(document.activeElement as HTMLElement | null)?.blur()
    setStep('sent')
    band.current?.sink(1)
    navigator.vibrate?.(18)
    later(260, () => band.current?.bloom())
    later(620, () => { band.current?.go('sent'); part.current.done!.focus({ preventScroll: true }) })
  }
  const takeOut = () => {
    band.current?.go('open', middle(part.current.after!))
    setStep('open')
    later(520, () => { band.current?.raise(); setLaid(false); part.current.field!.focus({ preventScroll: true }) })
  }
  const down = (event: PointerEvent) => band.current?.press(event.clientX, event.clientY)
  const up = () => band.current?.lift()

  return (
    <div ref={root} className="nw" data-step={step} data-laid={laid} onKeyDown={(event) => { if (event.key === 'Escape' && step === 'open') close() }}>
      <h1 ref={set('title')}>What’s <br />next?</h1>
      <ul ref={set('names')} className="nw-names" aria-label="Apps so far">
        {apps.map((name) => <li key={name}>{name}</li>)}
      </ul>
      <button
        ref={set('blank')} type="button" className="nw-blank" inert={step !== 'rest'}
        onPointerDown={down} onPointerUp={up} onPointerLeave={up} onPointerCancel={up}
        onClick={(event) => open(event.clientX, event.clientY)}
      >
        <span>Write to CheeseCake Labs</span>
      </button>
      <form ref={set('form')} className="nw-form" inert={step !== 'open'} onSubmit={send}>
        <label htmlFor="nw-note">What should the next app do?</label>
        <div className="nw-note">
          <textarea id="nw-note" ref={set('field')} required maxLength={70} rows={4} value={note} onChange={(event) => setNote(event.target.value.replace(/\n/g, ' '))} />
          <p ref={set('words')} aria-hidden="true">{note}</p>
        </div>
        <label htmlFor="nw-address" className="nw-small">Your email, for the answer</label>
        <input id="nw-address" type="email" required autoComplete="email" value={address} onChange={(event) => setAddress(event.target.value)} />
        <div className="nw-keys">
          <button type="submit" onPointerDown={hold} onPointerUp={() => { pressing.current = false }} onPointerLeave={letGo} onPointerCancel={letGo}>Press it in</button>
          <button type="button" className="nw-quiet" onClick={close}>Close</button>
        </div>
      </form>
      <div ref={set('after')} className="nw-after" inert={step !== 'sent'}>
        <p ref={set('done')} tabIndex={-1}><span className="nw-read">Your note: {note}. </span>The answer would go to <b>{address}</b></p>
        <button type="button" onClick={takeOut}>Take it out</button>
      </div>
      <p ref={set('foot')} className="nw-foot">This is a sketch. Nothing is sent.</p>
    </div>
  )
}
