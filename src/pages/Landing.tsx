import { useRef } from 'react'
import AppMark from '../apps/AppMark'
import { apps } from '../apps/apps'
import ReceiptStage from '../apps/spliteasy/ReceiptStage'
import StudioFooter from '../components/StudioFooter'
import StudioHeader from '../components/StudioHeader'
import './landing.css'

export default function Landing() {
  const backdrop = useRef<HTMLDivElement>(null)
  const pegs = useRef<HTMLSpanElement>(null)
  const app = apps.spliteasy

  return (
    <div className="studio">
      <div className="opening">
        <div ref={backdrop} className="backdrop" aria-hidden="true" />
        <StudioHeader />
        <main className="stage">
          <h1 tabIndex={-1} className="statement">
            <span className="statement-line statement-one">Small apps.</span>{' '}
            <span ref={pegs} className="statement-line statement-two">
              <span>One</span> <span>job</span> <span>each.</span>
            </span>
          </h1>
          <ReceiptStage backdrop={backdrop} pegs={pegs}>
            {({ done, again }) => (
              <div className="app-line">
                <AppMark id={app.id} />
                <h2><strong>{app.name}</strong> {app.job}</h2>
                <button type="button" data-again className="icon-button again" aria-label="Tape it back" disabled={!done} onClick={again}>
                  <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
                    <path d="M5 9h9.5a5 5 0 0 1 0 10H8M5 9l4-4M5 9l4 4" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </button>
                <a className="open-app" href={app.open} aria-label={`Open ${app.name}`}>Open</a>
              </div>
            )}
          </ReceiptStage>
        </main>
      </div>
      <StudioFooter />
    </div>
  )
}
