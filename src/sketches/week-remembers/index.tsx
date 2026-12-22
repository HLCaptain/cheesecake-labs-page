import { useEffect, useRef, useState } from 'react'
import StudioFooter from '../../components/StudioFooter'
import StudioHeader from '../../components/StudioHeader'
import '../../pages/landing.css'
import { createPage } from './page'
import { memories } from './records'
import './weather.css'

type Page = ReturnType<typeof createPage>

export default function WeekRemembers() {
  const root = useRef<HTMLDivElement>(null)
  const sky = useRef<HTMLDivElement>(null)
  const ink = useRef<HTMLCanvasElement>(null)
  const band = useRef<HTMLInputElement>(null)
  const line = useRef<HTMLDivElement>(null)
  const page = useRef<Page | null>(null)
  const [here, setHere] = useState(memories.length - 1)

  useEffect(() => {
    let gone = false
    // The title is measured in its own typeface, at every weight it will wear.
    void document.fonts.load("700 40px 'Lexend Deca Variable'").then(() => {
      if (gone) return
      page.current = createPage({ root: root.current!, sky: sky.current!, ink: ink.current!, band: band.current!, line: line.current!, memories, arrived: setHere })
      root.current!.dataset.ready = 'true'
    })
    return () => { gone = true; page.current?.dispose(); page.current = null }
  }, [])

  const keys = (event: React.KeyboardEvent) => {
    const to = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, Home: -99, End: 99 }[event.key]
    if (!to || !page.current) return
    event.preventDefault()
    page.current.go(page.current.here() + to)
  }

  return (
    <div className="studio remembers">
      <StudioHeader />
      <main
        ref={root}
        className="air"
        onPointerDown={(event) => {
          if (event.button || !event.isPrimary || (event.target as Element).closest('input')) return
          event.currentTarget.setPointerCapture(event.pointerId)
          const box = event.currentTarget.getBoundingClientRect()
          page.current?.press(event.clientX - box.left, event.clientY - box.top)
        }}
        onPointerMove={(event) => {
          const box = event.currentTarget.getBoundingClientRect()
          if (event.isPrimary) page.current?.drag(event.clientX - box.left, event.clientY - box.top)
        }}
        onPointerUp={() => page.current?.release()}
        onPointerCancel={() => page.current?.release()}
      >
        <div ref={sky} className="sky" aria-hidden="true" />
        <canvas ref={ink} className="ink" aria-hidden="true" />
        <h1 tabIndex={-1}>Small apps. One job each.</h1>
        {memories.map(({ id, name, pieces }, m) => (
          <ul key={id} data-pieces={id} aria-label={name} aria-hidden={m !== here}>
            {pieces.map(({ text, more, look }) => (
              <li key={text} className={look}><b>{text}</b>{more && <span>{more}</span>}</li>
            ))}
          </ul>
        ))}
        <div ref={line} className="lines">
          {memories.map(({ id, name, job }, m) => (
            <p key={id} data-line={id} aria-hidden={m !== here}>
              <i className="mark"><span className="app-mark app-mark-letter" aria-hidden="true">{name[0]}</span></i>
              <span><strong><i>{name}</i></strong> {job.split(' ').map((word, i) => <span key={i}><i>{word}</i> </span>)}</span>
            </p>
          ))}
        </div>
        <input
          ref={band} className="band" type="range" min={0} max={memories.length - 1} step="any" defaultValue={memories.length - 1}
          aria-label="App" aria-valuetext={memories[here].name}
          onInput={(event) => page.current?.slide(Number(event.currentTarget.value))}
          onPointerUp={() => page.current?.letGo()} onPointerCancel={() => page.current?.letGo()} onBlur={() => page.current?.letGo()}
          onKeyDown={keys}
        />
      </main>
      <StudioFooter />
    </div>
  )
}
