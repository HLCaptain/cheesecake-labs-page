import { lazy, Suspense, useMemo } from 'react'
import { Link, useParams } from 'react-router-dom'
import sketches from 'virtual:sketches'
import StudioHeader from '../components/StudioHeader'
import NotFound from '../components/NotFound'
import './landing.css'

const fates = [['new', 'Not decided'], ['stays', 'Goes on'], ['folds', 'Folded into those'], ['stops', 'Stops here']]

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
        <h1 tabIndex={-1} style={{ font: '700 3rem/0.98 var(--font-display)', letterSpacing: '-0.05em' }}>Sketches</h1>
        {fates.map(([fate, title]) => {
          const items = sketches.filter((item) => (item.then.split(':')[0] || 'new') === fate)
          return items.length > 0 && (
            <section key={fate} style={{ marginTop: '2.5rem' }}>
              <h2 style={{ font: '700 1.75rem/1.1 var(--font-display)', letterSpacing: '-0.04em' }}>{title}</h2>
              <ul>
                {items.map((item) => (
                  <li key={item.name}>
                    <Link to={`/sketch/${item.name}`} style={{ display: 'block', padding: '0.875rem 0' }}>
                      <strong style={{ display: 'block', font: '600 1.25rem/1.3 var(--font-display)' }}>{item.name.replace(/-/g, ' ')}</strong>
                      {item.note}
                      <span style={{ display: 'block', marginTop: '0.25rem', fontWeight: 600 }}>{item.then.replace(/^\w+: /, '')}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )
        })}
      </main>
    </div>
  )
}
