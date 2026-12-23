import { lazy, Suspense, useEffect } from 'react'
import { Route, Routes, useLocation } from 'react-router-dom'
import { LandingTop } from 'virtual:tops'
import { apps } from './apps/apps'
import Footer from './components/Footer'
import Header from './components/Header'
import Stage from './components/Stage'
import Statement from './components/Statement'
import { privacy } from './content/legal/privacy'
import { terms } from './content/legal/terms'
import AllApps from './pages/AllApps'
import AppPage from './pages/AppPage'
import Contact from './pages/Contact'
import Documents from './pages/Documents'
import Landing from './pages/Landing'
import Legal from './pages/Legal'
import NotFound from './pages/NotFound'
import { routeFor, siteOrigin, viewFor } from './site'
import TravelRouter from './travel/TravelRouter'

// Rough ideas, only in builds that ask for them; the constant removes the import from every other build.
const Sketches = import.meta.env.VITE_SKETCHES ? lazy(() => import('./pages/Sketches')) : null

const setAttribute = (selector: string, name: string, value: string) => document.querySelector(selector)?.setAttribute(name, value)

/** Keeps the document head in step with the current route (src/site.ts). */
function RouteEffects() {
  const { pathname } = useLocation()
  useEffect(() => {
    const route = routeFor(pathname)
    const canonical = new URL(route?.canonical ?? pathname, siteOrigin).href
    setAttribute('link[rel="canonical"]', 'href', canonical)
    setAttribute('meta[property="og:url"]', 'content', canonical)
    if (!route) return
    document.title = route.title
    setAttribute('meta[name="description"]', 'content', route.description)
    setAttribute('meta[property="og:title"]', 'content', route.title)
    setAttribute('meta[property="og:description"]', 'content', route.description)
    setAttribute('link[rel="icon"]', 'href', import.meta.env.BASE_URL + route.favicon)
  }, [pathname])
  return null
}

/** The header, the stage and the footer stay while the page between them changes. */
export function Pages() {
  const { pathname } = useLocation()
  return (
    <>
      <RouteEffects />
      {/* A plain #anchor would replace the route when the hash is the route, so focus moves by script. */}
      <a className="skip" href="#content" onClick={(event) => { event.preventDefault(); document.querySelector<HTMLElement>('main h1')?.focus() }}>
        Skip to content
      </a>
      <Header />
      <main>
        {viewFor(pathname).stage === 'landing' && (LandingTop ? <LandingTop><Statement /></LandingTop> : <Statement />)}
        <Stage />
        <div className="vw">
          <Routes>
            <Route path="/" element={<Landing />} />
            <Route path="/cheesecake" element={<Landing />} />
            <Route path="/apps" element={<AllApps />} />
            {apps.map(({ id }) => <Route key={id} path={`/${id}`} element={<AppPage id={id} />} />)}
            <Route path="/contact" element={<Contact />} />
            <Route path="/documents" element={<Documents />} />
            <Route path="/mindshift/privacy" element={<Legal path="/mindshift/privacy" sections={privacy} />} />
            <Route path="/mindshift/terms" element={<Legal path="/mindshift/terms" sections={terms} />} />
            {Sketches && <Route path="/sketch/:name?" element={<Suspense><Sketches /></Suspense>} />}
            <Route path="*" element={<NotFound />} />
          </Routes>
        </div>
      </main>
      <Footer />
    </>
  )
}

export default function App() {
  return (
    <TravelRouter>
      <Pages />
    </TravelRouter>
  )
}
