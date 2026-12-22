import { Link } from 'react-router-dom'
import type { Brand } from '../brand'
import { scrollToSection, scrollToTop } from '../scroll'

const socialLinks = [
  {
    label: 'LinkedIn',
    href: 'https://www.linkedin.com/in/balazs-puspok-kiss/',
    path: 'M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 01-2.063-2.065 2.064 2.064 0 112.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z',
  },
  {
    label: 'Twitter / X',
    href: 'https://x.com/hlcaptain',
    path: 'M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z',
  },
  {
    label: 'GitHub',
    href: 'https://github.com/HLCaptain',
    path: 'M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.531 1.032 1.531 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z',
  },
]

const linkClass = 'text-muted hover:text-accent-text transition-colors duration-200'
const headingClass = 'text-xs font-semibold tracking-widest uppercase mb-4 text-ink'

export default function Footer({ brand }: { brand: Brand }) {
  const fullName = brand.name.join('')

  return (
    <footer className="bg-page border-t border-line">
      <div className="max-w-6xl mx-auto px-6 py-16">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-12 mb-12">
          <div className="md:col-span-1">
            <a
              href="#"
              onClick={(e) => { e.preventDefault(); scrollToTop() }}
              className="inline-flex items-center gap-2.5 mb-4 group"
              aria-label={`${fullName} — Home`}
            >
              <span className="w-8 h-8 rounded-lg bg-accent/10 border border-accent/20 flex items-center justify-center text-base">
                {brand.emoji}
              </span>
              <span className="font-semibold text-sm tracking-tight text-ink">
                {brand.name[0]}<span className="text-accent-text">{brand.name[1]}</span>
              </span>
            </a>
            <p className="text-sm leading-relaxed max-w-xs text-muted">{brand.blurb}</p>
          </div>

          <div>
            <h3 className={headingClass}>Navigation</h3>
            <ul className="flex flex-col gap-3" role="list">
              {brand.footerNav.map((link) => (
                <li key={link.href}>
                  <a
                    href={link.href}
                    onClick={(e) => { e.preventDefault(); scrollToSection(link.href) }}
                    className={`text-sm ${linkClass}`}
                  >
                    {link.label}
                  </a>
                </li>
              ))}
              <li>
                <Link to={brand.crossLink.to} className={`text-sm ${linkClass}`}>
                  {brand.crossLink.label}
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className={headingClass}>Developer Contact</h3>
            <div className="flex items-center gap-3">
              {socialLinks.map((social) => (
                <a
                  key={social.label}
                  href={social.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={social.label}
                  className="w-11 h-11 rounded-lg flex items-center justify-center bg-surface border border-line text-muted hover:text-accent-text hover:bg-accent/10 transition-all duration-200"
                >
                  <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path d={social.path} />
                  </svg>
                </a>
              ))}
            </div>
          </div>
        </div>

        <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 border-t border-line">
          <p className="text-xs text-muted">
            &copy; {new Date().getFullYear()} {fullName}. All rights reserved.
          </p>
          {brand.legalLinks.length > 0 && (
            <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-3">
              {brand.legalLinks.map((link) => (
                <Link key={link.to} to={link.to} className={`text-xs ${linkClass}`}>
                  {link.label}
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </footer>
  )
}
