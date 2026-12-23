import type { CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { appIndex, apps, type AppId, type StudioApp } from '../apps/apps'
import { panels } from '../apps/panels'
import ReceiptStage from '../apps/spliteasy/ReceiptStage'
import { DocumentRow } from '../components/Rows'
import StagePanel from '../components/StagePanel'
import { abilities } from '../content/abilities'
import { documents } from '../content/documents'
import { dotOf } from '../palette'

function Panel({ id, name }: { id: Exclude<AppId, 'spliteasy'>; name: string }) {
  const Screen = panels[id]
  return <StagePanel label={`${name}, a piece of its main screen`}><Screen /></StagePanel>
}

/** The app before or after this one; past either end, the way to all of them. */
function Neighbour({ app, word }: { app?: StudioApp; word: string }) {
  const light = app ? `color-mix(in oklab, ${dotOf(appIndex(app.id))} 55%, transparent)` : '#0000'
  return (
    <Link className="press pn2-a" to={app ? `/${app.id}` : '/apps'} style={{ '--c': light } as CSSProperties}>
      <span className="vis"><span className="cap">{word}</span><span className="n">{app?.name ?? 'All apps'}</span></span>
    </Link>
  )
}

/** What stands under an app's head. The head itself is the stage. */
export default function AppPage({ id }: { id: AppId }) {
  const stop = appIndex(id)
  const own = documents.filter(({ app }) => app === id)
  return (
    <>
      {id === 'spliteasy' ? <ReceiptStage /> : <Panel id={id} name={apps[stop].name} />}
      <section className="sec" aria-labelledby="does">
        <h2 className="cap" id="does">What it does</h2>
        <ol className="parts">
          {abilities[id].map(([title, text], k) => (
            <li key={title}><span className="pn" aria-hidden="true">{k + 1}</span><h3>{title}</h3><p>{text}</p></li>
          ))}
        </ol>
      </section>
      {id === 'mindshift' && (
        <section className="sec" aria-labelledby="why">
          <h2 className="cap" id="why">Why MindShift</h2>
          <p className="why">Many people spend more time on social media than they intend to, leaving less room for the activities they actually enjoy.</p>
        </section>
      )}
      {own.length > 0 && (
        <section className="sec" aria-labelledby="documents">
          <h2 className="cap" id="documents">Documents</h2>
          <div className="lst al docs"><ul>{own.map((document) => <DocumentRow key={document.path} {...document} />)}</ul></div>
        </section>
      )}
      <nav className="pn2" aria-label="Previous and next app">
        <Neighbour app={apps[stop - 1]} word="Previous app" />
        <Neighbour app={apps[stop + 1]} word="Next app" />
      </nav>
    </>
  )
}
