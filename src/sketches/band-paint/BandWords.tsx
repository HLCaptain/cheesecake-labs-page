import type { Week } from './weeks'

/** The words on the band: real text, one entry per week that has something to say. */
export default function BandWords({ weeks, extra }: { weeks: Week[]; extra: number }) {
  const named = weeks.filter((week) => week.name)
  return (
    <>
      <ol className="band-words">
        {named.map((week) => <li key={week.name}><strong>{week.name}</strong> {week.job}</li>)}
      </ol>
      <div className="band-words" aria-hidden="true">
        {named.map((week) => <span key={week.name} className="band-spine">{week.name}</span>)}
        <span className="band-flag" />
      </div>
      {extra > 0 && <p className="band-test">Test: {extra} plain stripes added, no apps in them.</p>}
    </>
  )
}
