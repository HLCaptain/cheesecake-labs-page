import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { bill, money, totals } from '../../apps/spliteasy/bill'
import StudioFooter from '../../components/StudioFooter'
import StudioHeader from '../../components/StudioHeader'
import '../../pages/landing.css'
import { Lid, type Inside } from './lid'
import './lid.css'

const jobs: Record<Inside, { name: string; job: string }> = {
  spliteasy: { name: 'SplitEasy', job: 'splits the bill.' },
  mindshift: { name: 'MindShift', job: 'blocks the apps you pick and offers a habit instead.' },
  lexidash: { name: 'LexiDash', job: 'is a race to guess the word.' },
}
const sum = totals(bill.dishes, bill.dishes.map(() => 'half'))
/** Scored by the game's own rule against TIGER: g in its place, p elsewhere in the word, a not in it. */
const guesses = [['TRAIN', 'gpapa'], ['TIMER', 'ggagg'], ['TIGER', 'ggggg']]
const posts = [0, 1, 2, 3]

export default function TitleLid() {
  const root = useRef<HTMLDivElement>(null)
  const lid = useRef<Lid>(null)
  const [now, setNow] = useState<Inside | null>(null)

  useEffect(() => {
    let gone = false
    void document.fonts.load('700 40px "Lexend Deca Variable"').then(() => { if (!gone) lid.current = new Lid(root.current!, setNow) })
    return () => { gone = true; lid.current?.dispose(); lid.current = null }
  }, [])

  const hand = {
    onPointerDown: (e: PointerEvent) => {
      if (e.button) return
      e.currentTarget.setPointerCapture(e.pointerId)
      lid.current?.press(e.clientY)
    },
    onPointerMove: (e: PointerEvent) => lid.current?.move(e.clientY),
    onPointerUp: () => lid.current?.release(),
    onPointerCancel: () => lid.current?.release(),
  }

  return (
    <div ref={root} className="studio tl">
      <div className="tl-opening">
        <div className="tl-backdrop" aria-hidden="true" />
        <StudioHeader />
        <main className="tl-board"><div className="tl-stack">
          <div className="tl-band" aria-hidden="true">
            <div className="tl-inner">
              <div className="tl-thing"><div className="tl-receipt">
                {[0, 1].map((side) => (
                  <div key={side} className="tl-half">
                    {bill.dishes.map((dish) => <p key={dish.name}><span>{dish.name}</span><span>{money(dish.cents)}</span></p>)}
                    <p className="tl-foot">
                      <span className="tl-total">Total</span><span className="tl-total">{money(sum.you + sum.ben)}</span>
                      <span className="tl-sum">{side ? <>Ben<b>{money(sum.ben)}</b></> : <>You<b>{money(sum.you)}</b></>}</span>
                    </p>
                  </div>
                ))}
              </div></div>
              <div className="tl-thing tl-mind">
                <div className="tl-feed"><div className="tl-strip">
                  {[...posts, ...posts].map((post, i) => <div key={i} className="tl-post" data-kind={post}><i /><b /><b /><em /></div>)}
                </div></div>
                <p className="tl-habit">
                  <svg viewBox="0 0 24 24"><rect x="1.5" y="1.5" width="21" height="21" rx="7" /><path className="tl-tick" d="M6.5 12.5l4 4 7.5-8.5" pathLength="1" /></svg>
                  Walk outside
                </p>
              </div>
              <div className="tl-thing"><div className="tl-word">
                {guesses.map(([word, marks]) => (
                  <div key={word} className="tl-row">{[...word].map((letter, i) => <span key={i} data-mark={marks[i]}>{letter}</span>)}</div>
                ))}
              </div></div>
            </div>
          </div>
          <h1 tabIndex={-1}><span className="tl-upper">Small apps.</span>{' '}<span className="tl-lower" {...hand} onPointerDown={(e) => e.pointerType === 'mouse' && hand.onPointerDown(e)}>One job each.</span></h1>
          <div className="tl-low">
            <p aria-live="polite" key={now ?? 'studio'}>
              {now ? <><strong>{jobs[now].name}</strong>{jobs[now].job}</> : 'Made by one person, a new one every week.'}
            </p>
            <button
              type="button" className="tl-grip" aria-label="Open the next app" {...hand}
              onKeyDown={(e) => {
                if (['Enter', ' ', 'ArrowDown'].includes(e.key)) { e.preventDefault(); lid.current?.pull() }
                if (['Escape', 'ArrowUp'].includes(e.key)) { e.preventDefault(); lid.current?.empty() }
              }}
            >
              <svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true"><path d="M12 4v15M5.5 12.5L12 19l6.5-6.5" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /></svg>
            </button>
          </div>
        </div></main>
      </div>
      <StudioFooter />
    </div>
  )
}
