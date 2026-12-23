import type { CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { Lamp } from '../apps/AppIcon'
import { appIndex, type StudioApp } from '../apps/apps'
import { fullDate, weekNumber, weekOf } from '../apps/weeks'
import type { StudioDocument } from '../content/documents'
import { dotOf } from '../palette'
import Address from './Address'

const tint = (stop: number) => ({ '--c': dotOf(stop) }) as CSSProperties

/** One app in a list; the list around it is an element with the class `lst` and `ix` or `al`. */
export function AppRow({ app }: { app: StudioApp }) {
  const stop = appIndex(app.id)
  return (
    <li>
      <Link className="press row" to={`/${app.id}`} data-stop={stop} style={tint(stop)}>
        <span className="vis">
          <Lamp id={app.id} />
          <span className="n">{app.name}</span>
          <span className="l"><span className="lj">{app.job}</span><span className="ll">{app.line}</span></span>
          <span className="m">
            <span className="wn">Week {weekNumber(weekOf(app.date))}</span>
            <span className="k">{app.kind}</span>
            <span className="d">{fullDate(app.date)}</span>
          </span>
        </span>
      </Link>
    </li>
  )
}

/** One document in a list with the classes `lst al docs`. */
export function DocumentRow({ app, path, title }: StudioDocument) {
  return (
    <li>
      <Link className="press row" to={path} style={tint(appIndex(app))}>
        <span className="vis"><span className="n">{title}</span><span className="l"><Address path={path} /></span></span>
      </Link>
    </li>
  )
}
