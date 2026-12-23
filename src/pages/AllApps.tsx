import { useState } from 'react'
import { apps, type StudioApp } from '../apps/apps'
import { monthOf } from '../apps/weeks'
import Icon from '../components/Icon'
import PageHead from '../components/PageHead'
import { AppRow } from '../components/Rows'

const words = { new: 'Newest first', old: 'Oldest first' }
type Order = keyof typeof words
/** Kept while the site is open, so Back finds the list as it was left. */
let kept: Order = 'new'

const count = (n: number) => `${n} ${n === 1 ? 'app' : 'apps'}`

export default function AllApps() {
  const [order, setOrder] = useState(kept)
  const other = order === 'new' ? 'old' : 'new'
  const months = new Map<string, StudioApp[]>()
  for (const app of order === 'new' ? [...apps].reverse() : apps) {
    const month = monthOf(app.date)
    months.set(month, [...(months.get(month) ?? []), app])
  }
  return (
    <div className="page">
      <PageHead title="All apps">Every app with its kind and date, by month.</PageHead>
      <div className="tools">
        <button type="button" className="press chip" aria-label={`Order: ${words[order].toLowerCase()}. Switch to ${words[other].toLowerCase()}`} onClick={() => setOrder((kept = other))}>
          <span className="vis">{words[order]} <Icon name="order" size={18} weight={1.8} /></span>
        </button>
      </div>
      <div className="lst al">
        {[...months].map(([month, own]) => (
          <section key={month} className="grp" aria-label={month}>
            <h2 className="gh">{month} <span>{count(own.length)}</span></h2>
            <ul>{own.map((app) => <AppRow key={app.id} app={app} />)}</ul>
          </section>
        ))}
      </div>
      <p className="count" role="status">All {count(apps.length)}</p>
    </div>
  )
}
