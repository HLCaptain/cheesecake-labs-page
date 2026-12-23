import type { ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { theDial } from '../../dial/Dial'
import { dissolve } from '../../travel/transition'
import JobsTop from './JobsTop'
import { setTop, useTop, type Top } from './top'
import './jobs-top.css'

/** The landing's top: the published one (`children`), or the jobs. */
export const LandingTop = ({ children }: { children: ReactNode }) => (useTop() === 'jobs' ? <JobsTop /> : children)

const tops: { value: Top; name: string }[] = [
  { value: 'statement', name: 'Statement' },
  { value: 'jobs', name: 'Jobs' },
]

/** At the very bottom of the footer. A choice shows at once: the page goes to its top. */
export function TopSwitch() {
  const top = useTop()
  const change = (next: Top) =>
    dissolve(() => {
      flushSync(() => setTop(next))
      const dial = theDial()
      if (!dial?.landing) return
      dial.show(dial.view)
      scrollTo(0, 0)
    })
  return (
    <fieldset className="top-switch">
      <legend>Top of the landing</legend>
      {tops.map(({ value, name }) => (
        <label key={value}>
          <input type="radio" name="landing-top" checked={top === value} onChange={() => change(value)} />
          {name}
        </label>
      ))}
    </fieldset>
  )
}
