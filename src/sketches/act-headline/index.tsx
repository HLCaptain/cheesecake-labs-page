import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { bill, money, totals } from '../../apps/spliteasy/bill'
import StudioHeader from '../../components/StudioHeader'
import '../../pages/landing.css'
import { drum, Play, words, type Word } from './play'
import './headline.css'

const jobs: Record<Word, { name: string; job: string }> = {
  apps: { name: 'MindShift', job: 'blocks the apps you pick and offers a habit instead.' },
  job: { name: 'LexiDash', job: 'is a race to guess the word.' },
  each: { name: 'SplitEasy', job: 'splits the bill, down to the cent.' },
}
const sum = totals(bill.dishes, bill.dishes.map(() => 'half'))

export default function ActHeadline() {
  const root = useRef<HTMLDivElement>(null)
  const play = useRef<Play>(null)
  const [now, setNow] = useState<{ word: Word | null; done: boolean; hint: boolean }>({ word: null, done: false, hint: true })

  useEffect(() => {
    let gone = false
    void document.fonts.load('700 40px "Lexend Deca Variable"').then(() => {
      if (!gone) play.current = new Play(root.current!, (word, done, hint) => setNow({ word, done, hint }))
    })
    return () => { gone = true; play.current?.dispose(); play.current = null }
  }, [])

  const on = (word: Word) => ({
    onPointerDown: (e: PointerEvent) => {
      if (e.button) return
      e.currentTarget.setPointerCapture(e.pointerId)
      play.current?.down(word, e.clientX, e.clientY)
    },
    onPointerMove: (e: PointerEvent) => play.current?.move(e.clientX, e.clientY),
    onPointerUp: () => play.current?.up(),
    onPointerCancel: () => play.current?.up(true),
    onContextMenu: (e: { preventDefault(): void }) => e.preventDefault(),
  })
  const said = now.word && !now.hint ? now.word : null

  return (
    <div ref={root} className="studio ah">
      <div className="ah-backdrop" aria-hidden="true" />
      <StudioHeader />
      <main>
        <div className="ah-board">
          <h1 tabIndex={-1} aria-label="Small apps. One job each.">
            <span className="ah-group">
              <span className="ah-line">Small</span>{' '}
              <span className="ah-line ah-apps" {...on('apps')}>
                {[...'apps.'].map((letter, i) => <i key={i}>{letter}</i>)}
                <span className="ah-base" />
                <span className="ah-habit" aria-hidden="true">walk{' '}<br />outside.</span>
              </span>
            </span>{' '}
            <span className="ah-group">
              <span className="ah-line">
                One{' '}
                <span className="ah-job" {...on('job')}>
                  <span className="ah-known">j</span><span className="ah-known">o</span>
                  <span className="ah-cell">
                    <span className="ah-room">b</span>
                    {drum.map((letter) => <span key={letter} className="ah-stop" aria-hidden="true">{letter}</span>)}
                  </span>
                </span>
              </span>{' '}
              <span className="ah-line">
                <span className="ah-each" {...on('each')}>
                  <span className="ah-whole">each.</span>
                  {[0, 1, 2, 3].map((i) => <span key={i} className="ah-half" aria-hidden="true">each.</span>)}
                  <span className="ah-sum" aria-hidden="true">You {money(sum.you)}</span>
                  <span className="ah-sum" aria-hidden="true">Ben {money(sum.ben)}</span>
                </span>
              </span>
            </span>
          </h1>
        </div>
        <div className="ah-names">
          {words.map((word) => (
            <button
              key={word} type="button" aria-pressed={said === word && now.done} data-now={now.word === word}
              onClick={() => play.current?.toggle(word)}
              onKeyDown={(e) => {
                const way = { ArrowLeft: -1, ArrowRight: 1 }[e.key]
                if (way && word === 'job') { e.preventDefault(); play.current?.step(word, way) }
              }}
            >{jobs[word].name}</button>
          ))}
        </div>
        <p className="ah-says" aria-live="polite" key={said ?? 'studio'}>
          {said ? <><strong>{jobs[said].name}</strong> {jobs[said].job}</> : 'Made by one person, a new one every week.'}
        </p>
      </main>
    </div>
  )
}
