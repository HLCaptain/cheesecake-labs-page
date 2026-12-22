import { Link } from 'react-router-dom'
import { apps } from '../apps/apps'
import { AppRow } from '../components/Rows'

/** What stands under the dial on the landing. The statement and the dial are above the routes (src/App.tsx). */
export default function Landing() {
  return (
    <section className="sec sec-ix" aria-labelledby="apps">
      <h2 className="cap" id="apps">Apps</h2>
      <ol className="lst ix">{apps.map((app) => <AppRow key={app.id} app={app} />)}</ol>
      <p className="wk"><Link className="tx" to="/apps">All apps, by month</Link></p>
    </section>
  )
}
