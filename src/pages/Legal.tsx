import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Lamp } from '../apps/AppIcon'
import BackLink from '../components/BackLink'
import { documents } from '../content/documents'

/** A legal text of MindShift's, at one of the addresses in src/content/documents.ts. */
export default function Legal({ path, children }: { path: string; children: ReactNode }) {
  const own = documents.find((document) => document.path === path)!
  const other = documents.find((document) => document.app === own.app && document !== own)!
  return (
    <article className="doc">
      <header>
        <p className="crumb"><BackLink otherwise="/mindshift" /><Lamp id="mindshift" /><Link className="tx" to="/mindshift">MindShift</Link></p>
        <h1 tabIndex={-1}>{own.title}</h1>
        <p className="doc-date">Last updated: March {new Date().getFullYear()}</p>
      </header>
      <div className="doc-body">{children}</div>
      <p className="doc-next"><Link className="tx" to={other.path}>{other.title}</Link></p>
    </article>
  )
}
