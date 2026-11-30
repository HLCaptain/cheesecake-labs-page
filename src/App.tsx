import { useEffect, useState } from 'react'
import { BrowserRouter, HashRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom'
import BrandPage from './components/BrandPage'
import Legal from './components/Legal'
import { cheesecake } from './content/cheesecake'
import PrivacyBody from './content/legal/privacy'
import TermsBody from './content/legal/terms'
import { mindshift } from './content/mindshift'

const Router = import.meta.env.VITE_ROUTER_MODE === 'history' ? BrowserRouter : HashRouter

function RouteEffects() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo(0, 0)
    const canonical = new URL(pathname, 'https://cheesecakelabs.dev').href
    document.querySelector<HTMLLinkElement>('link[rel="canonical"]')?.setAttribute('href', canonical)
    document.querySelector<HTMLMetaElement>('meta[property="og:url"]')?.setAttribute('content', canonical)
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
        <Routes>
          <Route path="/" element={<Navigate to="/mindshift" replace />} />
          <Route path="/mindshift" element={<BrandPage brand={mindshift} {...themeProps} />} />
          <Route
            path="/mindshift/privacy"
            element={<Legal title="Privacy Policy" other={{ to: '/mindshift/terms', label: 'Terms & Conditions' }} {...themeProps}><PrivacyBody /></Legal>}
          />
          <Route
            path="/mindshift/terms"
            element={<Legal title="Terms & Conditions" other={{ to: '/mindshift/privacy', label: 'Privacy Policy' }} {...themeProps}><TermsBody /></Legal>}
          />
          <Route path="/cheesecake" element={<BrandPage brand={cheesecake} {...themeProps} />} />
        </Routes>
      </div>
    </Router>
  )
}

export default App
