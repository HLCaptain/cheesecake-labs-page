import { useEffect, useState } from 'react'
import { BrowserRouter, HashRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom'
import BrandPage from './components/BrandPage'
import Legal from './components/Legal'
import NotFound from './components/NotFound'
import { cheesecake } from './content/cheesecake'
import DeleteAccountBody, { deleteAccountLead } from './content/legal/delete-account'
import PrivacyBody from './content/legal/privacy'
import TermsBody from './content/legal/terms'
import { mindshift } from './content/mindshift'
import { routes, siteOrigin } from './site'

const Router = import.meta.env.VITE_ROUTER_MODE === 'history' ? BrowserRouter : HashRouter

/** The MindShift documents a page links to in its footer: all but itself. */
const otherDocuments = (path: string) => mindshift.legalLinks.filter((link) => link.to !== path)

const setAttribute = (selector: string, name: string, value: string) => document.querySelector(selector)?.setAttribute(name, value)

/** Keeps the document head in step with the current route (src/site.ts). */
function RouteEffects() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo(0, 0)
    const canonical = new URL(pathname, siteOrigin).href
    setAttribute('link[rel="canonical"]', 'href', canonical)
    setAttribute('meta[property="og:url"]', 'content', canonical)

    const route = routes.find((candidate) => candidate.path === pathname.replace(/\/$/, ''))
    if (!route) return
    document.title = route.title
    setAttribute('meta[name="description"]', 'content', route.description)
    setAttribute('meta[property="og:title"]', 'content', route.title)
    setAttribute('meta[property="og:description"]', 'content', route.ogDescription ?? route.description)
    setAttribute('link[rel="icon"]', 'href', import.meta.env.BASE_URL + route.favicon)
  }, [pathname])
  return null
}

function App() {
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    if (typeof window === 'undefined') return 'dark'
    try {
      return window.localStorage.getItem('theme') === 'light' ? 'light' : 'dark'
    } catch {
      return 'dark'
    }
  })

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    try {
      window.localStorage.setItem('theme', theme)
    } catch {
      // Theme changes still work when browser storage is unavailable.
    }
  }, [theme])

  const themeProps = { theme, onToggleTheme: () => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark')) }

  return (
    <Router>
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
          <Route path="/" element={<Navigate to="/mindshift" replace />} />
          <Route path="/mindshift" element={<BrandPage brand={mindshift} {...themeProps} />} />
          <Route
            path="/mindshift/privacy"
            element={<Legal title="Privacy Policy" links={otherDocuments('/mindshift/privacy')} {...themeProps}><PrivacyBody /></Legal>}
          />
          <Route
            path="/mindshift/terms"
            element={<Legal title="Terms & Conditions" links={otherDocuments('/mindshift/terms')} {...themeProps}><TermsBody /></Legal>}
          />
          <Route
            path="/mindshift/delete-account"
            element={<Legal title="Delete your MindShift account" lead={deleteAccountLead} links={otherDocuments('/mindshift/delete-account')} {...themeProps}><DeleteAccountBody /></Legal>}
          />
          <Route path="/cheesecake" element={<BrandPage brand={cheesecake} {...themeProps} />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </div>
    </Router>
  )
}

export default App
