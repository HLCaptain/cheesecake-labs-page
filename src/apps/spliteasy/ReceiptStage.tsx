import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type RefObject } from 'react'
import { bill, money, totals } from './bill'
import type { Snapshot } from './ReceiptAct'
import type { ReceiptControl } from './control'

const none: Snapshot = { you: 0, ben: 0, split: 0, done: false }
const fair = totals(bill.dishes, bill.dishes.map(() => 'half'))

/**
 * SplitEasy's act: a receipt you tear into shares. This part is the page around
 * the picture: the grip, the words for screen readers, and the finished receipt
 * as plain HTML for visitors whose browser cannot draw the paper.
 */
export default function ReceiptStage({ backdrop, pegs, children }: {
  /** The element behind the whole opening that receives the canvas. */
  backdrop: RefObject<HTMLElement | null>
  /** The words the receipt hangs from. */
  pegs: RefObject<HTMLElement | null>
  children: (tools: { done: boolean; again: () => void }) => React.ReactNode
}) {
  const slot = useRef<HTMLDivElement>(null)
  const grip = useRef<HTMLDivElement>(null)
  const control = useRef<ReceiptControl | null>(null)
  const [state, setState] = useState(none)
  const [drawn, setDrawn] = useState<'soon' | 'yes' | 'never'>('soon')
  const live = drawn === 'yes'
  const [build, setBuild] = useState(0)

  useEffect(() => {
    let gone = false
    let made: ReceiptControl | null = null
    // Legal pages never load the drawing code, and a browser that cannot run it keeps the plain receipt.
    import('./control').then(async ({ createReceipt }) => {
      await Promise.all([document.fonts.load('600 16px "Instrument Sans Variable"'), document.fonts.load('800 24px "Anybody Variable"')]).catch(() => {})
      if (gone || !backdrop.current || !slot.current || !grip.current) return
      made = createReceipt({
        backdrop: backdrop.current,
        slot: slot.current,
        grip: grip.current,
        pegs: Array.from(pegs.current?.children ?? []) as HTMLElement[],
        changed: setState,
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
  }, [backdrop, pegs, build])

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
    <>
      <div ref={slot} className="act-slot" data-drawn={drawn}>
        <div className="plain-receipt">
          {(['you', 'ben'] as const).map((person) => (
            <dl key={person}>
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
      </div>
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
      <p className="sr-only" aria-live="polite">{live && state.done ? `The bill is split. ${shares}.` : ''}</p>
      {children({ done: live && state.done, again: () => control.current?.again() })}
    </>
  )
}
