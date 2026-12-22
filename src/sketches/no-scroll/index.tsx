import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { bill, money, totals } from '../../apps/spliteasy/bill'
import ThemeMenu from '../../components/ThemeMenu'
import { apps, createFold, type AppId, type Fold } from './fold'
import './no-scroll.css'

const sum = totals(bill.dishes, bill.dishes.map(() => 'half'))

const about: Record<AppId, { name: string; job: string; shown: ReactNode; open?: ReactNode }> = {
  spliteasy: {
    name: 'SplitEasy', job: 'Splits the bill.', open: <a href="https://spliteasy.hu" draggable={false}>Open</a>,
    shown: <dl className="ns-split"><div><dt>You</dt><dd>{money(sum.you)}</dd></div><div><dt>Ben</dt><dd>{money(sum.ben)}</dd></div></dl>,
  },
  mindshift: {
    name: 'MindShift', job: 'Quiets a noisy feed.', open: <Link to="/mindshift" draggable={false}>Open</Link>,
    shown: <div className="ns-noise" aria-hidden="true">{Array.from({ length: 7 }, (_, i) => <i key={i} />)}</div>,
  },
  lexidash: {
    name: 'LexiDash', job: 'A race on words.',
    shown: <div className="ns-word" aria-hidden="true">{[...'TIGER'].map((letter) => <i key={letter}>{letter}</i>)}</div>,
  },
  buszozas: {
    name: 'Buszozás', job: 'A drinking game.', open: <a href="https://buszozas.hu" draggable={false}>Open</a>,
    shown: <div className="ns-cards" aria-hidden="true"><i /><i><b /></i></div>,
  },
}

const Paper = () => <div className="ns-surface" aria-hidden="true"><div className="ns-shade" /></div>
const names = ['home', 'app', 'all']

export default function NoScroll() {
  const root = useRef<HTMLDivElement>(null), sheet = useRef<HTMLElement>(null)
  const fold = useRef<Fold | null>(null)
  const [now, setNow] = useState(() => {
    const at = new URLSearchParams(location.search).get('at')
    const open = apps.indexOf(at as AppId)
    return { state: at === 'all' ? 2 : open >= 0 ? 1 : 0, open: Math.max(0, open) }
  })

  useEffect(() => {
    let made: Fold | null = null, gone = false
    document.fonts.load('700 100px "Lexend Deca Variable"').catch(() => {}).then(() => {
      if (gone) return
      made = createFold(root.current!, sheet.current!, now, (state, open) => {
        setNow({ state, open })
        history.replaceState(history.state, '', `${location.pathname}${state ? `?at=${state === 1 ? apps[open] : 'all'}` : ''}${location.hash}`)
      })
      fold.current = made
      root.current!.dataset.ready = 'true'
    })
    return () => { gone = true; made?.dispose() }
    // The address only decides how the sheet lies at first.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    const keys = (event: KeyboardEvent) => {
      const onControl = event.target instanceof Element && event.target.closest('a, button, input')
      const by = { ArrowDown: 1, PageDown: 1, ' ': event.shiftKey ? -1 : 1, ArrowUp: -1, PageUp: -1, Home: -2, End: 2, Escape: -1 }[event.key]
      if (!by || (event.key === ' ' && onControl) || (event.target instanceof Element && event.target.closest('.theme-menu'))) return
      event.preventDefault()
      fold.current?.step(by)
    }
    addEventListener('keydown', keys)
    return () => removeEventListener('keydown', keys)
  }, [])

  return (
    <div ref={root} className="ns" data-at={names[now.state]}>
      <header className="ns-header">
        <a href="?" className="ns-studio" draggable={false} onClick={(event) => { event.preventDefault(); fold.current?.to(0) }}>CheeseCake Labs</a>
        <ThemeMenu />
      </header>
      <main ref={sheet} className="ns-sheet" tabIndex={-1}>
        <section className="ns-pleat ns-statement" onClick={() => now.state && fold.current?.to(0)}>
          <Paper />
          <h1><span data-line>Small apps.</span> <span data-line>One job each.</span></h1>
        </section>
        {apps.map((id, i) => {
          const { name, job, shown, open } = about[id], isOpen = now.state === 1 && now.open === i
          return (
            <section key={id} className={`ns-pleat ns-${id}`} data-app={i} onClick={(event) => { if (!isOpen && !(event.target as Element).closest('a')) fold.current?.to(1, i) }}>
              <Paper />
              <h2><button type="button" data-line aria-expanded={isOpen}>{name}</button></h2>
              <p className="ns-job">{job}</p>
              <div className="ns-detail" inert={!isOpen}>{shown}{open}</div>
            </section>
          )
        })}
        <section className="ns-pleat ns-next"><Paper /><p data-line>A new one every week.</p></section>
        {[0, 1, 2].map((i) => <div key={i} className="ns-pleat ns-next" aria-hidden="true"><Paper /></div>)}
        <footer className="ns-pleat ns-end"><Paper />
          <nav className="ns-foot" aria-label="Contact and legal" inert={now.state !== 2}>
            <Link to="/#contact" draggable={false}>Contact</Link><Link to="/mindshift/privacy" draggable={false}>Privacy</Link><Link to="/mindshift/terms" draggable={false}>Terms</Link>
          </nav>
        </footer>
      </main>
    </div>
  )
}
