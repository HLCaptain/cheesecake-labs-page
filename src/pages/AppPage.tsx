import type { AppId } from '../apps/apps'
import { DocumentRow } from '../components/Rows'
import { documents } from '../content/documents'

/** What stands under an app's head. The head itself is the stage. */
export default function AppPage({ id }: { id: AppId }) {
  const own = documents.filter(({ app }) => app === id)
  if (!own.length) return null
  return (
    <section className="sec" aria-labelledby="documents">
      <h2 className="cap" id="documents">Documents</h2>
      <div className="lst al docs"><ul>{own.map((document) => <DocumentRow key={document.path} {...document} />)}</ul></div>
    </section>
  )
}
