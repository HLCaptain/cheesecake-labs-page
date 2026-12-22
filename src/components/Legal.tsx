import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import ThemeToggle, { type ThemeProps } from './ThemeToggle'

interface LegalProps extends ThemeProps {
  title: string
  /** Replaces the "Last updated" line, on a page that is not a dated legal text. */
  lead?: string
  /** The other MindShift documents, linked from the footer. */
  links: { to: string; label: string }[]
  children: ReactNode
}

const footerLinkClass = 'text-xs text-muted hover:text-accent-text transition-colors duration-200'

/** Page shell for the MindShift legal texts and the account-deletion page. */
export default function Legal({ title, lead, links, children, ...themeProps }: LegalProps) {
  const year = new Date().getFullYear()

  return (
    <div data-brand="mindshift">
      <header className="sticky top-0 z-50 backdrop-blur-lg border-b border-line bg-page/85">
        <div className="max-w-4xl mx-auto px-6 h-14 flex items-center justify-between">
          <Link to="/mindshift" className="inline-flex items-center gap-2 group">
            <span className="w-7 h-7 rounded-lg bg-accent/10 border border-accent/20 flex items-center justify-center text-sm">
              🧠
            </span>
            <span className="font-semibold text-sm tracking-tight text-ink">
              Mind<span className="text-accent-text">Shift</span>
            </span>
          </Link>
          <ThemeToggle {...themeProps} />
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-6 py-16">
        <Link to="/mindshift" className="inline-flex items-center gap-1.5 text-sm text-accent-text hover:text-accent-text-hover transition-colors duration-200 mb-8">
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
          </svg>
          Back to MindShift
        </Link>

        <h1 tabIndex={-1} className="text-3xl sm:text-4xl font-bold mb-2 text-ink outline-hidden">{title}</h1>
        {lead ? (
          <p className="leading-relaxed mb-10 text-muted">{lead}</p>
        ) : (
          <p className="text-sm mb-12 text-muted">Last updated: March {year}</p>
        )}

        <div className="space-y-10 text-sm leading-relaxed text-muted">{children}</div>
      </main>

      <footer className="border-t border-line">
        <div className="max-w-4xl mx-auto px-6 py-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <p className="text-xs text-muted">&copy; {year} MindShift. All rights reserved.</p>
          <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-3">
            {links.map((link) => <Link key={link.to} to={link.to} className={footerLinkClass}>{link.label}</Link>)}
            <Link to="/mindshift" className={footerLinkClass}>Back to MindShift</Link>
          </div>
        </div>
      </footer>
    </div>
  )
}
