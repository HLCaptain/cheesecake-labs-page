import { apps } from '../apps/apps'
import PageHead from '../components/PageHead'
import { AppRow } from '../components/Rows'

export default function AllApps() {
  return (
    <div className="page">
      <PageHead title="All apps">Every app with its kind and its week.</PageHead>
      <div className="lst al"><ul>{[...apps].reverse().map((app) => <AppRow key={app.id} app={app} />)}</ul></div>
    </div>
  )
}
