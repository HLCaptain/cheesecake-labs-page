import { useEffect, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import type { ThemeProps } from './ThemeToggle'

interface LegalProps extends ThemeProps {
  title: string
  /** The other legal page, linked from the footer. */
  other: { to: string; label: string }
  children: ReactNode
}

const footerLinkClass = 'text-xs text-muted hover:text-accent transition-colors duration-200'

/** Page shell for the MindShift legal texts. */
export default function Legal({ title, other, theme, onToggleTheme, children }: LegalProps) {
  useEffect(() => {
    document.title = `${title} — MindShift`
    const link = document.querySelector<HTMLLinkElement>("link[rel='icon']")
    if (link) link.href = '/favicon-mindshift.svg'
  }, [title])

  const year = new Date().getFullYear()

  return (
    <div data-brand="mindshift">
      <header className="sticky top-0 z-50 backdrop-blur-lg border-b border-line" style={{ backgroundColor: 'rgba(10, 10, 15, 0.85)' }}>
        <div className="max-w-4xl mx-auto px-6 h-14 flex items-center justify-between">
          <Link to="/mindshift" className="inline-flex items-center gap-2 group">
            <span className="w-7 h-7 rounded-lg bg-accent/10 border border-accent/20 flex items-center justify-center text-sm">
              🧠
            </span>
            <span className="font-semibold text-sm tracking-tight text-ink">
              Mind<span className="text-accent">Shift</span>
            </span>
          </Link>
          <button
            onClick={onToggleTheme}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-muted hover:bg-accent/10 transition-colors duration-200"
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d={theme === 'dark'
                  ? 'M12 3v1m0 16v1m8.66-13.66l-.71.71M4.05 19.95l-.71.71M21 12h-1M4 12H3m16.95 7.95l-.71-.71M4.05 4.05l-.71-.71M16 12a4 4 0 11-8 0 4 4 0 018 0z'
                  : 'M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z'}
              />
            </svg>
          </button>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-6 py-16">
        <Link to="/mindshift" className="inline-flex items-center gap-1.5 text-sm text-accent hover:text-accent-hover transition-colors duration-200 mb-8">
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
          </svg>
          Back to MindShift
        </Link>

        <h1 className="text-3xl sm:text-4xl font-bold mb-2 text-ink">{title}</h1>
        <p className="text-sm mb-12 text-muted">Last updated: March {year}</p>

        <div className="space-y-10 text-sm leading-relaxed text-muted">{children}</div>
      </main>

      <footer className="border-t border-line">
        <div className="max-w-4xl mx-auto px-6 py-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <p className="text-xs text-muted">&copy; {year} MindShift. All rights reserved.</p>
          <div className="flex items-center gap-6">
            <Link to={other.to} className={footerLinkClass}>{other.label}</Link>
            <Link to="/mindshift" className={footerLinkClass}>Back to MindShift</Link>
          </div>
        </div>
      </footer>
    </div>
  )
}
