import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { apps } from '../../apps/apps'
import { useWeeks } from '../../apps/useWeeks'
import { fullDate, weekNumber } from '../../apps/weeks'
import { onChosen, useChosenStop } from '../../dial/chosen'
import { standInWith, theDial } from '../../dial/Dial'
import { dotOf, tintOf } from '../../palette'
import { Jobs } from './Jobs'
import { Scrubber } from './Scrubber'

/** An app's accent, 15 % toward its ink, so the small lines keep 4.5:1 on the lit field too. */
const lineColour = (stop: number) => {
  const tint = tintOf(stop)
  return { '--c': `color-mix(in oklab, ${tint['--acc']} 85%, ${tint['--ink']})` } as CSSProperties
}

/** A job in the two parts it breaks into where it is in focus on a narrow screen: after its second word. */
const halves = (job: string) => {
  const words = job.split(' ')
  return [words.slice(0, 2).join(' '), words.slice(2).join(' ')]
}

/**
 * The landing's second top: what each app does, as lines in the apps' colours, with one in focus,
 * and under them one tile per week. The focus is the dial's own position, so everything that
 * turns the dial moves it, and a choice never scrolls the page.
 */
export default function JobsTop() {
  const weeks = useWeeks()
  const chosen = useChosenStop()
  const app = apps[chosen] ?? apps[apps.length - 1]
  const present = weeks.stops[apps.length]
  const root = useRef<HTMLElement>(null)
  const jobs = useRef<Jobs>(null)
  // The checked line is the one the dial is on or heading to, so it answers a press at once.
  const [picked, setPicked] = useState(chosen)
  useEffect(() => onChosen(() => setPicked(theDial()?.target ?? 0)), [])

  useLayoutEffect(() => {
    const drawn = (jobs.current = new Jobs(root.current!, weeks))
    const scrubber = new Scrubber(root.current!.querySelector('.wt')!, weeks, drawn.pick)
    standInWith(drawn)
    return () => {
      standInWith(null)
      scrubber.dispose()
    }
  }, [weeks])

  return (
    <section ref={root} className="top jobs" aria-labelledby="who">
      <div className="jf"><canvas aria-hidden="true" /></div>
      <div className="jin">
        <h1 className="who" id="who" tabIndex={-1}>CheeseCake Labs is one person making small apps for iPhone and Android.</h1>
        <div className="jl" role="radiogroup" aria-label="What each app does">
          {apps.map(({ id, name, job, date }, stop) => {
            const week = `week ${weekNumber(weeks.stops[stop])}`
            const [one, two] = halves(job)
            return (
              <div key={id} className="jr">
                <label className="press jb" style={lineColour(stop)}>
                  <input type="radio" name="job" className="choice" aria-label={`${name}, ${week}: ${job}`} checked={picked === stop} onChange={() => { setPicked(stop); jobs.current?.pick(stop) }} />
                  <span className="vis" aria-hidden="true">
                    <span className="j1">{job}</span>
                    <span className="j2"><span>{one}</span> <span>{two}</span></span>
                    <span className="jm">{name}<span> · {week}</span></span>
                    <span className="jc"><span>{name}</span> · {week} · {fullDate(date)}</span>
                  </span>
                </label>
              </div>
            )
          })}
        </div>
        <div className="jfoot">
          <p className="wkh">One new app every week.</p>
          <div className="wt" aria-hidden="true" style={{ '--n': Math.max(7, present + 1) } as CSSProperties}>
            {Array.from({ length: present + 1 }, (_, week) => {
              const stop = weeks.stops.indexOf(week)
              if (week === present) return <span key={week} className="nx">{weekNumber(week)}<small>{weeks.current ? 'this' : 'next'} week</small></span>
              return <span key={week} className={stop < 0 ? 'none' : undefined} style={stop < 0 ? undefined : ({ '--c': dotOf(stop) } as CSSProperties)}>{weekNumber(week)}</span>
            })}
            <i />
          </div>
          <p className="wks">Week {weekNumber(present)} is in development.</p>
          <Link className="press btn cue" to={`/${app.id}`} aria-label={`Open app page, ${app.name}`} draggable={false}>
            <span className="vis">Open app page</span>
          </Link>
        </div>
      </div>
    </section>
  )
}
