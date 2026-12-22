import { Link } from 'react-router-dom'
import { Lamp } from '../apps/AppIcon'
import { apps } from '../apps/apps'
import PageHead from '../components/PageHead'
import { DocumentRow } from '../components/Rows'
import { documents } from '../content/documents'

export default function Documents() {
  return (
    <div className="page">
      <PageHead title="Documents">Each document has a permanent address.</PageHead>
      <div className="lst al docs">
        {apps.filter(({ id }) => documents.some(({ app }) => app === id)).map(({ id, name, kind }) => (
          <section key={id} className="grp" aria-labelledby={`documents-${id}`}>
            <h2 className="gh" id={`documents-${id}`}><Link className="tx" to={`/${id}`}><Lamp id={id} />{name}</Link><span>{kind}</span></h2>
            <ul>{documents.filter(({ app }) => app === id).map((document) => <DocumentRow key={document.path} {...document} />)}</ul>
          </section>
        ))}
      </div>
    </div>
  )
}
