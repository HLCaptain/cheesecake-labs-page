import { lazy, Suspense, useMemo } from 'react'
import { Link, useParams } from 'react-router-dom'
import sketches from 'virtual:sketches'
import StudioHeader from '../components/StudioHeader'
import NotFound from '../components/NotFound'
import './landing.css'

/** The list of rough ideas, and each of them on its own page. Absent from published builds (scripts/sketches.ts). */
export default function Sketches() {
  const { name } = useParams()
  const sketch = sketches.find((candidate) => candidate.name === name)
  const Page = useMemo(() => sketch && lazy(sketch.load), [sketch])
  if (Page) return <Suspense><Page /></Suspense>
  if (name) return <NotFound />
  return (
    <div className="studio">
      <StudioHeader />
      <main style={{ padding: '1rem var(--gutter) 4rem', maxWidth: '44rem' }}>
        <h1 tabIndex={-1} style={{ font: '800 3rem/0.95 var(--font-display)' }}>Sketches</h1>
        <ul style={{ marginTop: '1.5rem' }}>
          {sketches.map((item) => (
            <li key={item.name}>
              <Link to={`/sketch/${item.name}`} style={{ display: 'block', padding: '0.875rem 0' }}>
                <strong style={{ display: 'block', font: '800 1.375rem/1.2 var(--font-display)' }}>{item.name.replace(/-/g, ' ')}</strong>
                {item.note}
              </Link>
            </li>
          ))}
        </ul>
      </main>
    </div>
  )
}
