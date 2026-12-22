import { lazy, Suspense, useMemo } from 'react'
import { Link, useParams } from 'react-router-dom'
import sketches from 'virtual:sketches'
import PageHead from '../components/PageHead'
import NotFound from './NotFound'

/** The list of rough ideas, and each of them on its own page. Absent from published builds (scripts/sketches.ts). */
export default function Sketches() {
  const { name } = useParams()
  const sketch = sketches.find((candidate) => candidate.name === name)
  const Page = useMemo(() => sketch && lazy(sketch.load), [sketch])
  if (Page) return <Suspense><Page /></Suspense>
  if (name) return <NotFound />
  return (
    <div className="page">
      <PageHead title="Sketches">Rough ideas.</PageHead>
      <div className="lst al docs">
        <ul>
          {sketches.map((item) => (
            <li key={item.name}>
              <Link className="press row" to={`/sketch/${item.name}`}>
                <span className="vis"><span className="n">{item.name.replace(/-/g, ' ')}</span><span className="l">{item.note}</span></span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
