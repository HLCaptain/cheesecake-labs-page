import { useEffect, useLayoutEffect, useRef, useState, type MouseEvent, type PointerEvent } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import AppMark from '../../apps/AppMark'
import { apps } from '../../apps/apps'
import { bill, money } from '../../apps/spliteasy/bill'
import StudioFooter from '../../components/StudioFooter'
import ThemeMenu from '../../components/ThemeMenu'
import { Scene } from '../../stage/Scene'
import '../../pages/landing.css'
import { Fold } from './fold'
import './pull.css'

const app = apps.spliteasy
const address = `?app=${app.id}`
const plain = (cents: number) => (cents / 100).toFixed(2)
const total = bill.dishes.reduce((sum, dish) => sum + dish.cents, 0)

/** The part of the page that lies in the folds. It is drawn once for real and once per fold. */
function Middle() {
  return (
    <div className="pp-middle">
      <p>Add a photo or PDF of the receipt and say who had what. Everyone gets their own total, ready to paste.</p>
      <a className="open-app" href={app.open}>Open {app.name}</a>
    </div>
  )
}

export default function PullPage() {
  const root = useRef<HTMLDivElement>(null)
  const fold = useRef<Fold | null>(null)
  const [params] = useSearchParams()
  const location = useLocation()
  const navigate = useNavigate()
  const open = params.get('app') === app.id
  const latest = useRef({ open, came: false })
  latest.current = { open, came: Boolean((location.state as { came?: boolean } | null)?.came) }

  const turn = (next: boolean) => {
    if (next === latest.current.open) return
    if (next) navigate({ search: address }, { state: { came: true } })
    else if (latest.current.came) navigate(-1)
    else navigate({ search: '' }, { replace: true })
  }
  /** The keyboard's place moves along only when the keyboard did the work. */
  const keyed = useRef(false)
  const turning = useRef(turn)
  turning.current = turn

  useLayoutEffect(() => {
    const home = root.current!
    const one = <T extends Element = HTMLElement>(name: string) => home.querySelector<T>(name)!
    const made = new Fold({
      root: home, stage: one('.pp-stage'), statement: one('.statement'), sheet: one('.pp-sheet'), shadow: one('.pp-shadow'),
      slices: Array.from(home.querySelectorAll<HTMLElement>('.pp-slice')), live: one('.pp-live'), receipt: one('.pp-receipt'),
      mark: one('.pp-mark'), name: one('.pp-name'), job: one('.pp-job'), grip: one('.pp-grip'), arrow: one<SVGElement>('.pp-grip svg'), after: one('.pp-after'),
    }, (next) => turning.current(next))
    fold.current = made
    made.calm = matchMedia('(prefers-reduced-motion: reduce)').matches
    const restoring = history.scrollRestoration
    history.scrollRestoration = 'manual'
    made.measure()
    made.go(latest.current.open, true)
    const sizes = new ResizeObserver(() => made.measure())
    sizes.observe(one('.pp-stage'))
    document.fonts.ready.then(() => made.measure())
    let scene: Scene | null = null
    const light = () => {
      scene?.dispose()
      try {
        scene = new Scene(one('.backdrop'), light)
        scene.setAct(made.act)
        scene.resize()
        made.wake = () => scene?.wake()
      } catch { scene = null }
    }
    light()
    const again = new ResizeObserver(() => scene?.resize())
    again.observe(one('.backdrop'))
    const hint = setTimeout(() => made.tug(), 1100)
    home.addEventListener('pointerdown', () => clearTimeout(hint), { once: true })
    return () => {
      clearTimeout(hint)
      history.scrollRestoration = restoring
      sizes.disconnect()
      again.disconnect()
      made.dispose()
      scene?.dispose()
    }
  }, [])

  const top = useRef<HTMLSpanElement>(null)
  const [over, setOver] = useState(false)
  useEffect(() => {
    const seen = new IntersectionObserver(([entry]) => setOver(!entry.isIntersecting))
    seen.observe(top.current!)
    return () => seen.disconnect()
  }, [])

  const first = useRef(true)
  useEffect(() => {
    document.title = open ? `${app.name} by CheeseCake Labs` : 'CheeseCake Labs'
    if (first.current) { first.current = false; return }
    fold.current?.go(open)
    if (keyed.current) root.current?.querySelector<HTMLElement>(open ? '.pp-back' : '.pp-link')?.focus({ preventScroll: true })
  }, [open])

  useEffect(() => {
    const escape = (event: KeyboardEvent) => { keyed.current = true; if (event.key === 'Escape' && !event.defaultPrevented) turning.current(false) }
    const touched = () => { keyed.current = false }
    addEventListener('keydown', escape)
    addEventListener('pointerdown', touched, true)
    return () => { removeEventListener('keydown', escape); removeEventListener('pointerdown', touched, true) }
  }, [])

  const start = useRef({ y: 0, moved: false })
  const down = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return
    event.currentTarget.setPointerCapture(event.pointerId)
    event.currentTarget.dataset.held = 'true'
    start.current = { y: event.clientY, moved: false }
    fold.current?.take(event.clientY)
  }
  const move = (event: PointerEvent<HTMLDivElement>) => {
    if (!event.currentTarget.hasPointerCapture(event.pointerId)) return
    if (Math.abs(event.clientY - start.current.y) > 4) start.current.moved = true
    if (start.current.moved) fold.current?.pull(event.clientY)
  }
  const up = (event: PointerEvent<HTMLDivElement>) => {
    delete event.currentTarget.dataset.held
    fold.current?.drop(!start.current.moved)
  }
  const press = (event: MouseEvent) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey) return
    event.preventDefault()
    turn(!open)
  }

  return (
    <div className="studio pp" ref={root} data-open={open}>
      <span ref={top} className="page-top" aria-hidden="true" />
      <header className="studio-header pp-header" data-over={over}>
        <div className="edge" aria-hidden="true"><i /><i /><i /><i /></div>
        <button type="button" className="icon-button pp-back" aria-label="Back" disabled={!open} onClick={() => turn(false)}>
          <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="M20 12H5M11 5.5 4.5 12l6.5 6.5" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </button>
        <Link to="/sketch/pull-page" className="studio-name" onClick={(event) => { event.preventDefault(); turn(false) }}>CheeseCake Labs</Link>
        <div className="studio-tools"><ThemeMenu /></div>
      </header>
      <main className="pp-stage">
        <div className="backdrop" aria-hidden="true" />
        <h1 tabIndex={-1} className="statement" aria-hidden={open}>
          <span className="statement-line statement-one">Small apps.</span>{' '}
          <span className="statement-line statement-two">One job each.</span>
        </h1>
        <div className="pp-shadow" aria-hidden="true" />
        <article className="pp-sheet">
          <div className="pp-top pp-paper"><i className="pp-lit" /></div>
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="pp-slice" data-i={i} aria-hidden="true" inert>
              <div className="pp-paper"><i className="pp-lit" />{i > 1 && <Middle />}</div>
              <div className="pp-shade" />
            </div>
          ))}
          <div className="pp-live pp-paper"><i className="pp-lit" /><Middle /></div>
          <div className="pp-receipt pp-paper">
            <i className="pp-lit" />
            <div className="pp-share pp-you" aria-hidden="true" />
            <div className="pp-share pp-ben" aria-hidden="true" />
            <table>
              <caption className="sr-only">A bill of {money(total)}, shared by two</caption>
              <tbody>
                {bill.dishes.map((dish) => <tr key={dish.name}><th scope="row">{dish.name}</th><td>{plain(dish.cents)}</td></tr>)}
                <tr className="pp-total"><th scope="row">Total</th><td>{money(total)}</td></tr>
              </tbody>
            </table>
            {(['You', 'Ben'] as const).map((person) => (
              <ul key={person} className={`pp-half pp-${person.toLowerCase()}`} aria-label={person} aria-hidden={!open}>
                {bill.dishes.map((dish) => <li key={dish.name}>{plain(dish.cents / 2)}</li>)}
                <li className="pp-sum"><span>{person}</span>{money(total / 2)}</li>
              </ul>
            ))}
          </div>
          <h2 className="pp-head">
            <Link to={{ search: address }} className="pp-link" draggable={false} tabIndex={open ? -1 : 0} aria-current={open ? 'page' : undefined} onClick={press}>
              <span className="pp-mark"><AppMark id={app.id} size={56} /></span>
              <span className="pp-name">{app.name}</span>{' '}
              <span className="pp-job">{app.job}</span>
            </Link>
          </h2>
        </article>
        <div className="grip pp-grip" data-shown="true" aria-hidden="true" onPointerDown={down} onPointerMove={move} onLostPointerCapture={up}>
          <svg viewBox="0 0 24 24" width="24" height="24"><path d="M12 5v13.5M6 13l6 6 6-6" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </div>
      </main>
      <section className="pp-after" aria-label="Documents" hidden>
        {/* Links without an address until the documents exist. */}
        <ul><li><a>Privacy policy</a></li><li><a>Terms of use</a></li></ul>
      </section>
      <StudioFooter />
    </div>
  )
}
