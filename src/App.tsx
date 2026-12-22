import { lazy, Suspense, useEffect } from 'react'
import { BrowserRouter, HashRouter, Routes, Route, useLocation } from 'react-router-dom'
import BrandPage from './components/BrandPage'
import Legal from './components/Legal'
import NotFound from './components/NotFound'
import PrivacyBody from './content/legal/privacy'
import TermsBody from './content/legal/terms'
import { mindshift } from './content/mindshift'
import Landing from './pages/Landing'
import { routeFor, siteOrigin } from './site'

// Rough ideas, only in builds that ask for them; the constant removes the import from every other build.
const Sketches = import.meta.env.VITE_SKETCHES ? lazy(() => import('./pages/Sketches')) : null

const Router = import.meta.env.VITE_ROUTER_MODE === 'history' ? BrowserRouter : HashRouter

const setAttribute = (selector: string, name: string, value: string) => document.querySelector(selector)?.setAttribute(name, value)

/** Keeps the document head in step with the current route (src/site.ts). */
function RouteEffects() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo(0, 0)
    const route = routeFor(pathname)
    const canonical = new URL(route?.canonical ?? pathname, siteOrigin).href
    setAttribute('link[rel="canonical"]', 'href', canonical)
    setAttribute('meta[property="og:url"]', 'content', canonical)
    if (!route) return
    document.title = route.title
    setAttribute('meta[name="description"]', 'content', route.description)
    setAttribute('meta[property="og:title"]', 'content', route.title)
    setAttribute('meta[property="og:description"]', 'content', route.ogDescription ?? route.description)
    setAttribute('link[rel="icon"]', 'href', import.meta.env.BASE_URL + route.favicon)
  }, [pathname])
  return null
}

/** Every page, without a router, so the build can render the landing to HTML as well. */
export function Pages() {
  return (
    <>
      <RouteEffects />
      <div className="min-h-screen font-sans bg-page text-ink transition-colors duration-200">
        {/* A plain #anchor would replace the route when the hash is the route, so focus moves by script. */}
        <a
          href="#content"
          onClick={(e) => { e.preventDefault(); document.querySelector('h1')?.focus() }}
          className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[60] focus:px-4 focus:py-2 focus:rounded-lg focus:bg-surface focus:text-ink"
        >
          Skip to content
        </a>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/mindshift" element={<BrandPage brand={mindshift} />} />
          <Route
            path="/mindshift/privacy"
            element={<Legal title="Privacy Policy" other={{ to: '/mindshift/terms', label: 'Terms & Conditions' }}><PrivacyBody /></Legal>}
          />
          <Route
            path="/mindshift/terms"
            element={<Legal title="Terms & Conditions" other={{ to: '/mindshift/privacy', label: 'Privacy Policy' }}><TermsBody /></Legal>}
          />
          <Route path="/cheesecake" element={<Landing />} />
          {Sketches && <Route path="/sketch/:name?" element={<Suspense><Sketches /></Suspense>} />}
          <Route path="*" element={<NotFound />} />
        </Routes>
      </div>
    </>
  )
}

export default function App() {
  return (
    <Router>
      <Pages />
    </Router>
  )
}
