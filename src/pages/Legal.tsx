import { Fragment, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Lamp } from '../apps/AppIcon'
import Address from '../components/Address'
import BackLink from '../components/BackLink'
import Contents from '../components/Contents'
import SectionHeading from '../components/SectionHeading'
import { documents, sectionId, type Section } from '../content/documents'

/** A legal text of MindShift's, at one of the addresses in src/content/documents.ts. */
export default function Legal({ path, sections }: { path: string; sections: Section[] }) {
  const own = documents.find((document) => document.path === path)!
  const others = documents.filter((document) => document.app === own.app && document !== own)
  const [refused, setRefused] = useState(0)
  useEffect(() => {
    if (!refused) return
    const timer = setTimeout(() => setRefused(0), 2600)
    return () => clearTimeout(timer)
  }, [refused])

  return (
    <>
      <i className="doc-wash" aria-hidden="true" />
      <article className="doc">
        <header>
          <p className="crumb"><BackLink otherwise="/mindshift" /><Lamp id="mindshift" /><Link className="tx" to="/mindshift">MindShift</Link></p>
          <h1 tabIndex={-1}>{own.title}</h1>
          <dl className="doc-facts">
            <div><dt>App</dt><dd>MindShift</dd></div>
            <div><dt>Last updated</dt><dd>March 2026</dd></div>
            <div className="wide"><dt>Address</dt><dd><Address path={path} /></dd></div>
          </dl>
        </header>
        <Contents path={path} sections={sections} />
        <div className="doc-body">
          {sections.map(({ title, body }) => (
            <Fragment key={title}>
              <SectionHeading path={path} id={sectionId(title)} title={title} onRefused={() => setRefused((count) => count + 1)} />
              {body}
            </Fragment>
          ))}
        </div>
        <nav className="more" aria-label="More for MindShift">
          <p className="cap">Also for MindShift</p>
          <ul>
            {others.map(({ path: to, title }) => <li key={to}><Link className="tx" to={to}>{title}</Link></li>)}
            <li><Link className="tx" to="/mindshift">App page</Link></li>
          </ul>
        </nav>
      </article>
      <p className={refused ? 'toast on' : 'toast'} role="status">{refused > 0 && 'The link to this section is in the address bar.'}</p>
    </>
  )
}
