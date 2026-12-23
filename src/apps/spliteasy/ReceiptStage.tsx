import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import Icon from '../../components/Icon'
import StagePanel from '../../components/StagePanel'
import { theDial } from '../../dial/Dial'
import { still } from '../../travel/transition'
import { appIndex } from '../apps'
import { bill, money, totals } from './bill'
import type { Snapshot } from './ReceiptAct'
import type { ReceiptControl } from './control'
import './receipt.css'

const none: Snapshot = { you: 0, ben: 0, split: 0, done: false }
const fair = totals(bill.dishes, bill.dishes.map(() => 'half'))

/** The words of the name that the receipt can hang from: the whole name on one line, its last word on two. */
const pegs = () => Array.from(theDial()!.el.names[appIndex('spliteasy')].box.querySelectorAll<HTMLElement>('.wo, .w:last-child'))

/** The page is where it was going: no change of page plays and the dial stands. Drawing starts only then. */
async function arrived() {
  await still()
  while (theDial()?.turning) await new Promise(requestAnimationFrame)
}

/**
 * SplitEasy's act: a receipt you tear into shares, hanging from the app's name. This part is
 * the page around the picture: the grip, the words for screen readers, and the finished receipt
 * as plain HTML for visitors whose browser cannot draw the paper.
 */
export default function ReceiptStage() {
  return <StagePanel label="A receipt to tear into two shares" hangs><Receipt /></StagePanel>
}

function Receipt() {
  const backdrop = useRef<HTMLDivElement>(null)
  const slot = useRef<HTMLDivElement>(null)
  const grip = useRef<HTMLDivElement>(null)
  const tape = useRef<HTMLButtonElement>(null)
  const control = useRef<ReceiptControl | null>(null)
  const steering = useRef(false)
  const [state, setState] = useState(none)
  const [drawn, setDrawn] = useState<'soon' | 'yes' | 'never'>('soon')
  const live = drawn === 'yes'
  const [build, setBuild] = useState(0)

  useEffect(() => {
    let gone = false
    let made: ReceiptControl | null = null
    // The other pages never load the drawing code, and a browser that cannot run it keeps the plain receipt.
    import('./control').then(async ({ createReceipt }) => {
      await Promise.all([document.fonts.load('500 16px "Lexend Deca Variable"').catch(() => {}), arrived()])
      if (gone || !backdrop.current || !slot.current || !grip.current) return
      made = createReceipt({
        backdrop: backdrop.current,
        slot: slot.current,
        grip: grip.current,
        pegs: pegs(),
        changed(next) {
          steering.current = document.activeElement === grip.current
          setState(next)
        },
        lost: () => setBuild((n) => n + 1),
      })
      control.current = made
      setDrawn('yes')
    }).catch((error) => {
      console.warn('The receipt stays still:', error)
      if (!gone) setDrawn('never')
    })
    return () => {
      gone = true
      made?.dispose()
      control.current = null
      setDrawn('soon')
    }
  }, [build])

  // The grip goes when the paper is in two, and by now it has lost the focus; a keyboard on it goes on to the tape.
  useLayoutEffect(() => {
    if (state.done && steering.current) tape.current?.focus({ preventScroll: true })
  }, [state.done])

  const press = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return
    event.currentTarget.setPointerCapture(event.pointerId)
    control.current?.press(event.clientX, event.clientY)
  }
  const drag = (event: PointerEvent<HTMLDivElement>) => {
    if (event.currentTarget.hasPointerCapture(event.pointerId)) control.current?.drag(event.clientX, event.clientY)
  }
  const keys = (event: KeyboardEvent) => {
    if (control.current?.key(event.key)) event.preventDefault()
  }

  const shares = `You pay ${money(state.you)}, Ben pays ${money(state.ben)}`

  return (
    <div ref={slot} className="act-slot" data-drawn={drawn}>
      <div ref={backdrop} className="act-air" aria-hidden="true" />
      <div className="plain-receipt">
        {/* Beside the drawn receipt, whose grip says who pays what, only the bill itself. */}
        {drawn !== 'never' ? (
          <dl aria-label={`The bill, ${bill.place}`}>
            {bill.dishes.map(({ name, cents }) => <div key={name}><dt>{name}</dt><dd>{money(cents)}</dd></div>)}
          </dl>
        ) : (['you', 'ben'] as const).map((person) => (
          <dl key={person} aria-label={person === 'you' ? 'You pay half' : 'Ben pays half'}>
            {bill.dishes.map((dish) => (
              <div key={dish.name}>
                <dt>½ {dish.name}</dt>
                <dd>{money(totals([dish], ['half'])[person]).slice(1)}</dd>
              </div>
            ))}
            <div className="plain-sum" data-person={person}>
              <dt>{person === 'you' ? 'You' : 'Ben'}</dt>
              <dd>{money(fair[person])}</dd>
            </div>
          </dl>
        ))}
      </div>
      <div className="act-air act-hand">
        <div
          ref={grip}
          className="grip"
          hidden={!live || state.done}
          role="slider"
          tabIndex={0}
          aria-label="Tear the bill. Up tears, left and right choose who pays."
          aria-orientation="vertical"
          aria-valuemin={0}
          aria-valuemax={bill.dishes.length}
          aria-valuenow={state.split}
          aria-valuetext={`${state.split} of ${bill.dishes.length} dishes split. ${shares}`}
          onPointerDown={press}
          onPointerMove={drag}
          onLostPointerCapture={() => control.current?.release()}
          onKeyDown={keys}
        >
          <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true">
            <path d="M12 19V5.5M6 11l6-6 6 6" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>
      </div>
      <button ref={tape} type="button" data-again className="press ib again" aria-label="Tape it back" disabled={!live || !state.done} onClick={() => control.current?.again()}>
        <span className="vis"><Icon name="mend" weight={2.4} /></span>
      </button>
      <p className="vh" aria-live="polite">{live && state.done ? `The bill is split. ${shares}.` : ''}</p>
    </div>
  )
}
