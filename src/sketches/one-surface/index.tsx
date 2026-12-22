import { useEffect, useRef } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { bill, money, totals } from '../../apps/spliteasy/bill'
import ThemeMenu from '../../components/ThemeMenu'
import { Camera } from './Camera'
import { isPlace, mark, things, type Place, type Thing, type ThingId } from './things'
import './one-surface.css'

const sum = totals(bill.dishes, bill.dishes.map(() => 'half'))
const guesses = ['MOTOR', 'TOWER', 'TIGER']

function Face({ id }: { id: ThingId }) {
  if (id === 'spliteasy') return (
    <div className="os-bill">
      <p>{bill.place}</p>
      <dl>{bill.dishes.map(({ name, cents }) => <div key={name}><dt>{name}</dt><dd>{money(cents).slice(1)}</dd></div>)}</dl>
      <dl className="os-halves"><div><dt>You</dt><dd>{money(sum.you)}</dd></div><div><dt>Ben</dt><dd>{money(sum.ben)}</dd></div></dl>
    </div>
  )
  if (id === 'lexidash') return (<>
    <ol className="os-rows">{guesses.map((guess) => { const marks = mark(guess, 'TIGER'); return <li key={guess} aria-label={guess}>{[...guess].map((letter, i) => <span key={i} data-mark={marks[i]} aria-hidden="true">{letter}</span>)}</li> })}</ol>
    <p className="os-more">Three words in a row, against Nova, Zephyr and Kite.</p></>
  )
  if (id === 'mindshift') return <div className="os-hush" aria-hidden="true"><i /><i /><i /><i /></div>
  return <div className="os-pips" aria-hidden="true"><i /><i /><i /><i /><i /></div>
}

function Card({ thing, here, set, away }: { thing: Thing; here: boolean; set: (element: HTMLElement | null) => void; away: boolean }) {
  const { id, name, job, open, width, height } = thing
  return (
    <article ref={set} className={`os-thing os-${id}`} data-thing={id} data-here={here} inert={away} style={{ width, height }}>
      <div className="os-body">
        <header><h2 tabIndex={-1}>{name}</h2><p>{job}</p></header>
        <Face id={id} />
        {open && (open.inside ? <Link className="os-open" to={open.href} draggable={false} inert={!here}>Open</Link> : <a className="os-open" href={open.href} draggable={false} inert={!here}>Open</a>)}
      </div>
      {!here && <a className="os-way" href={`?at=${id}`} data-go={id} draggable={false} aria-label={`${name} ${job}`} />}
    </article>
  )
}

export default function OneSurface() {
  const root = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), title = useRef<HTMLHeadingElement>(null)
  const objects = useRef({} as Record<ThingId, HTMLElement>)
  const camera = useRef<Camera | null>(null)
  const location = useLocation(), navigate = useNavigate()
  const wanted = new URLSearchParams(location.search).get('at')
  const place: Place = isPlace(wanted) ? wanted : 'home'
  const state = location.state as { from?: Place } | null
  const from = state?.from

  // Going to the place you just came from is going back, not one more step.
  const go = useRef<(to: Place) => void>(() => {})
  useEffect(() => {
    go.current = (to) => {
      if (to === place) return
      if (to === from) navigate(-1)
      else navigate(to === 'home' ? '?' : `?at=${to}`, { state: { from: place } })
    }
  })

  useEffect(() => {
    const made = new Camera({ root: root.current!, canvas: canvas.current!, title: title.current!, objects: objects.current, went: (to) => go.current(to) }, place)
    camera.current = made
    return () => made.dispose()
    // The first place only decides where the camera starts.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const arrived = useRef(place)
  useEffect(() => {
    camera.current?.go(place, from ?? 'home')
    document.title = place === 'home' ? 'CheeseCake Labs' : `${place === 'apps' ? 'All apps' : things.find(({ id }) => id === place)!.name} | CheeseCake Labs`
    if (arrived.current === place) return
    const before = arrived.current
    arrived.current = place
    const heading = place === 'home' ? title.current : objects.current[place as ThingId]?.querySelector('h2')
    if (place === 'home' && things.some(({ id }) => id === before)) objects.current[before as ThingId].querySelector<HTMLElement>('.os-way')?.focus({ preventScroll: true })
    else heading?.focus({ preventScroll: true })
  }, [place, from])

  return (
    <div ref={root} className="os" data-at={place}
      onPointerDown={(event) => { event.currentTarget.dataset.keys = 'false' }}
      onKeyDown={(event) => { event.currentTarget.dataset.keys = 'true'; if (event.key === 'Escape' && place !== 'home') go.current(from ?? 'home') }}
      onClick={(event) => {
        const link = (event.target as Element).closest<HTMLElement>('[data-go]')
        if (!link || event.metaKey || event.ctrlKey || event.shiftKey) return
        event.preventDefault()
        go.current(link.dataset.go as Place)
      }}>
      <canvas ref={canvas} aria-hidden="true" />
      <header className="os-header">
        <div className="os-edge" aria-hidden="true"><i /><i /><i /></div>
        <a href="?" data-go="home" className="os-studio" draggable={false}>CheeseCake Labs</a>
        <a href="?at=apps" data-go="apps" className="os-all" draggable={false} aria-current={place === 'apps' ? 'page' : undefined}>All apps</a>
        <ThemeMenu />
      </header>
      <main>
        <h1 ref={title} tabIndex={-1} className="os-title" data-go="home"><span>Small apps.</span> <span>One job each.</span></h1>
        {things.map((thing) => (
          <Card key={thing.id} thing={thing} here={place === thing.id} away={things.some(({ id }) => id === place) && place !== thing.id}
            set={(element) => { if (element) objects.current[thing.id] = element }} />
        ))}
      </main>
    </div>
  )
}
