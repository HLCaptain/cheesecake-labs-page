import { useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import StudioHeader from '../../components/StudioHeader'
import '../../pages/landing.css'
import { Liquid } from './Liquid'
import './colour-press.css'

/** `lengths`: how wide each line is in the font, so that both fill a phone. */
const apps = [
  { id: 'split', name: 'SplitEasy', does: 'splits the bill.', lengths: [4.4, 6.1] },
  { id: 'shift', name: 'MindShift', does: 'swaps an app for a habit.', lengths: [4.5, 12] },
  { id: 'dash', name: 'LexiDash', does: 'races you to the word.', lengths: [4.4, 10.4] },
  { id: 'bus', name: 'Buszozás', does: 'makes you guess the card.', lengths: [4.4, 12] },
]

export default function ColourPress() {
  const root = useRef<HTMLDivElement>(null)
  const backdrop = useRef<HTMLDivElement>(null)
  const content = useRef<HTMLDivElement>(null)
  const liquid = useRef<Liquid | null>(null)
  const [chosen, setChosen] = useState('')

  useEffect(() => {
    let again = 0
    const build = () => {
      try { liquid.current = new Liquid(root.current!, backdrop.current!, content.current!) } catch { return }
      liquid.current.canvas.addEventListener('webglcontextlost', () => { liquid.current?.dispose(); again = window.setTimeout(build, 300) }, { once: true })
    }
    build()
    return () => { clearTimeout(again); liquid.current?.dispose() }
  }, [])

  const app = apps.find(({ id }) => id === chosen)
  const lines = app ? [app.name, app.does] : ['Small apps.', 'One job each.']
  const lengths = app?.lengths ?? [5.4, 6.4]

  const press = (id: string, event: React.MouseEvent<HTMLElement>) => {
    const box = event.currentTarget.getBoundingClientRect()
    // A key press has no place of its own: the colours come out of the middle of the button.
    const [x, y] = event.detail ? [event.clientX, event.clientY] : [box.left + box.width / 2, box.top + box.height / 2]
    const change = () => flushSync(() => setChosen(id === chosen ? '' : id))
    if (liquid.current) liquid.current.press(x, y, change)
    else change()
  }

  return (
    <div ref={root} className="studio colour-press" data-app={chosen || 'studio'}>
      <div ref={backdrop} className="backdrop" aria-hidden="true" />
      <div ref={content} className="cp-content">
        <StudioHeader />
        <main className="cp-stage">
          <h1 className="statement" aria-live="polite">
            {lines.map((line, i) => <span key={i} className="statement-line" style={{ '--length': lengths[i] } as React.CSSProperties}>{line}{i ? '' : ' '}</span>)}
          </h1>
          <div className="cp-drops">
            {apps.map(({ id, name }) => (
              <button key={id} type="button" className="cp-drop" data-body data-drop={id} aria-pressed={id === chosen} onClick={(event) => press(id, event)}>
                {id === chosen ? 'All apps' : name}
              </button>
            ))}
          </div>
        </main>
      </div>
    </div>
  )
}
