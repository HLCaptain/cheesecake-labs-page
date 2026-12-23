import { Fragment, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { Link, useLocation } from 'react-router-dom'
import AppIcon, { Lamp } from '../apps/AppIcon'
import { appIndex, apps, type StudioApp } from '../apps/apps'
import { useWeeks } from '../apps/useWeeks'
import { fullDate, shortDate, weekDays, weekNumber, weekOf, type Weeks } from '../apps/weeks'
import { useChosenStop } from '../dial/chosen'
import { Dial, mountDial, theDial } from '../dial/Dial'
import { viewFor } from '../site'
import BackLink from './BackLink'
import Icon from './Icon'

const latest = apps.length - 1
/** The classes here stay as they are rendered; the dial moves `on` from the latest app to the chosen one. */
const first = (name: string, stop: number) => (stop === latest ? `${name} on` : name)

/** f before t gets a hair of room, so the two crossbars do not meet in a step. */
const kern = (word: string) => word.split(/(f(?=t))/).map((part, k) => (part === 'f' ? <span key={k} className="kf">f</span> : part))

/** A name in the size of the screen, on one line and in its parts. Headings for screen readers stand beside it. */
function Name({ name, words, stop }: { name: string; words: string[]; stop: number }) {
  return (
    <div className={first('ly', stop)}>
      <div className="nm">
        <span className="nmv one">{words.map((word, k) => <Fragment key={word}>{k > 0 && name.includes(' ') && ' '}<span className="wo">{kern(word)}</span></Fragment>)}<i className="bl" /></span>
        <span className="nmv two">
          {words.map((word, k) => <span key={word} className="w">{kern(word)}{k === words.length - 1 && <i className="bl" />}</span>)}
        </span>
      </div>
    </div>
  )
}

const weekWords = ({ stops, current }: Weeks, stop: number) =>
  `Week ${weekNumber(stops[stop])}, ${apps[stop]?.name ?? `in development, ${current ? 'this' : 'next'} week`}`

function Ruler({ weeks, chosen }: { weeks: Weeks; chosen: number }) {
  const { stops, quiet, current } = weeks
  const present = stops[apps.length]
  const at = (week: number) => {
    const skipped = quiet.filter((other) => other < week).length
    return { '--r': week - skipped, '--s': skipped } as CSSProperties
  }
  return (
    <div
      className="dial"
      role="slider"
      tabIndex={0}
      aria-label="Week"
      aria-orientation="horizontal"
      aria-valuemin={1}
      aria-valuemax={stops.length}
      aria-valuenow={chosen + 1}
      aria-valuetext={weekWords(weeks, chosen)}
    >
      <div className="tape">
        <div className="trk">
          {apps.map((app, stop) => (
            <span key={app.id} className={first('st', stop)} data-stop={stop} style={at(stops[stop])} title={`Week ${weekNumber(stops[stop])}, ${app.name}`}>
              <b><AppIcon id={app.id} size={72} /></b>
              <small>{weekNumber(stops[stop])}</small>
            </span>
          ))}
          <span className="st now" data-stop={apps.length} style={at(present)} title={`Week ${weekNumber(present)}, in development`}>
            <b><i>{current ? 'this' : 'next'}<br /> week</i></b>
            <small>{weekNumber(present)}</small>
          </span>
          {quiet.map((week) => (
            <span key={week} className="quiet" style={at(week)} title={`Week ${weekNumber(week)}`}><small>{weekNumber(week)}</small></span>
          ))}
        </div>
      </div>
      <i className="needle" />
    </div>
  )
}

/** The way to an app's neighbours, from its page. */
function Neighbour({ app, side }: { app?: StudioApp; side: 'left' | 'right' }) {
  const { pathname } = useLocation()
  const word = side === 'left' ? 'Previous app' : 'Next app'
  return (
    <Link className="press ib" to={app ? `/${app.id}` : pathname} aria-label={app ? `${word}, ${app.name}` : word} aria-disabled={!app} draggable={false}>
      <span className="vis"><Icon name={side} /></span>
    </Link>
  )
}

/**
 * The stage above every page. It never unmounts: a change of page changes its view (src/site.ts),
 * and src/dial/ draws and moves it.
 */
export default function Stage() {
  const { pathname } = useLocation()
  const view = viewFor(pathname)
  const weeks = useWeeks()
  const chosen = useChosenStop()
  const root = useRef<HTMLElement>(null)
  /** The stop an arrow beside the name was asked for: said aloud once the dial is there. The ruler speaks for itself. */
  const [asked, setAsked] = useState<number>()
  const step = (by: number) => {
    const dial = theDial()!
    dial.step(by)
    setAsked(dial.target)
  }
  const landing = view.stage === 'landing'
  const stop = view.stage === 'app' ? appIndex(view.app) : chosen
  const app = apps[stop] as StudioApp | undefined
  const present = weekNumber(weeks.stops[apps.length])
  const names = [...apps, { id: 'present', name: `Week ${present}`, words: ['Week', present], job: 'In development', line: 'In development' }]

  useLayoutEffect(() => {
    const dial = new Dial(root.current!, weeks, viewFor(pathname))
    mountDial(dial)
    return () => {
      mountDial(null)
      dial.dispose()
    }
    // Later changes of page reach the dial through src/travel/, inside their view transition.
  }, [weeks])

  return (
    <section
      ref={root}
      className={`stage ${{ landing: 'is-land', app: 'is-app', band: 'is-page', none: '' }[view.stage]}`}
      hidden={view.stage === 'none'}
      aria-label={landing ? 'The apps, one at a time' : undefined}
      data-present={landing && !app ? '' : undefined}
      data-waiting=""
    >
      <div className="fld"><canvas aria-hidden="true" /></div>
      <div className="fg">
        <p className="tll">
          {apps.map((each, k) => (
            <span key={each.id} className={first('wd', k)}><b>Week {weekNumber(weekOf(each.date))}</b> · {shortDate(each.date)}</span>
          ))}
          <span className="wd"><b>{weeks.current ? 'This' : 'Next'} week</b> · {weekDays(weeks.stops[apps.length])}</span>
        </p>
        {view.stage === 'app' && app && (
          <p className="crumb"><BackLink otherwise="/apps" /><span><Lamp id={app.id} />{app.kind} · {fullDate(app.date)}</span></p>
        )}
        <div className="hero">
          {view.stage === 'app' && app && <AppIcon id={app.id} className="aic" />}
          {view.stage === 'app' && app && <h1 className="vh" tabIndex={-1}>{app.name}</h1>}
          {landing && <h2 className="vh">{names[stop].name}</h2>}
          <div className="dip" aria-hidden="true">
            <div className="stack">{names.map(({ id, name, words }, k) => <Name key={id} name={name} words={words} stop={k} />)}</div>
          </div>
          <div className="hang" />
          <div className="lines">
            {names.map(({ id, job, line }, k) => (
              <p key={id} className={first('ln', k)}>
                <span className="lj">{job}</span><span className="ll">{line}</span>
                {k === apps.length && <span className="ln2">Its page opens here when it is ready.</span>}
              </p>
            ))}
          </div>
          <div className="act">
            <span className="stores">{app?.web && <a className="tx" href={app.web} aria-label={`Open on the web, ${app.name}`} draggable={false}>Open on the web</a>}</span>
            {landing && (
              <Link className="press btn open" to={`/${(app ?? apps[latest]).id}`} aria-label={`Open app page, ${(app ?? apps[latest]).name}`} draggable={false}>
                <span className="vis">Open app page</span>
              </Link>
            )}
            {view.stage === 'app' && <p className="soon">Coming to Google Play and the App Store.</p>}
            <p className="meta">
              {view.stage === 'app' ? (
                <>
                  <span>{stop + 1} of {apps.length}</span>
                  <Neighbour side="left" app={apps[stop - 1]} />
                  <Neighbour side="right" app={apps[stop + 1]} />
                </>
              ) : (
                <>
                  <button type="button" className="press ib" aria-label="Previous app" aria-disabled={stop === 0} onClick={() => step(-1)}><span className="vis"><Icon name="left" /></span></button>
                  <button type="button" className="press ib" aria-label="Next app" aria-disabled={stop === apps.length} onClick={() => step(1)}><span className="vis"><Icon name="right" /></span></button>
                </>
              )}
            </p>
          </div>
        </div>
        {landing && <p className="vh" role="status">{asked === chosen && weekWords(weeks, chosen)}</p>}
        <Ruler weeks={weeks} chosen={chosen} />
        <div className="ui" />
        <i className="seam" aria-hidden="true" />
      </div>
    </section>
  )
}
