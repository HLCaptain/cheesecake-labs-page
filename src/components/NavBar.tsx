import { useEffect, useState, type MouseEvent } from 'react'
import { Link } from 'react-router-dom'
import type { Brand } from '../brand'
import { scrollToSection, scrollToTop } from '../scroll'
import ThemeToggle, { type ThemeProps } from './ThemeToggle'

const linkClass = 'text-sm text-muted hover:text-accent-text transition-colors duration-200'
const underline = <span className="absolute -bottom-0.5 left-0 w-0 h-px bg-accent transition-all duration-300 group-hover:w-full" />
const ctaClass = 'px-4 py-2 text-sm font-medium rounded-lg bg-accent text-on-accent hover:bg-accent-hover transition-all duration-200'

export default function NavBar({ brand, ...themeProps }: { brand: Brand } & ThemeProps) {
  const [scrolled, setScrolled] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const contact = `#${brand.contact.id}`

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const go = (href: string) => (e: MouseEvent) => {
    e.preventDefault()
    setMenuOpen(false)
    scrollToSection(href)
  }

  return (
    <header
      className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
        scrolled ? 'backdrop-blur-md shadow-xs bg-page/90 border-b border-line' : 'bg-transparent'
      }`}
    >
      <nav className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
        <a
          href="#"
          onClick={(e) => { e.preventDefault(); scrollToTop() }}
          className="flex min-w-0 items-center gap-2.5 group"
          aria-label={`${brand.name.join('')} — Home`}
        >
          <span
            className="w-8 h-8 rounded-lg bg-accent/10 border border-accent/20 flex items-center justify-center text-base transition-all duration-300 group-hover:bg-accent/20 group-hover:border-accent/40"
            aria-hidden="true"
          >
            {brand.emoji}
          </span>
          <span className="truncate font-semibold text-sm tracking-tight text-ink">
            {brand.name[0]}<span className="text-accent-text">{brand.name[1]}</span>
          </span>
        </a>

        {/* Desktop nav */}
        <ul className="hidden md:flex items-center gap-8" role="list">
          {brand.nav.map((link) => (
            <li key={link.href}>
              <a href={link.href} onClick={go(link.href)} className={`${linkClass} relative group`}>
                {link.label}
                {underline}
              </a>
            </li>
          ))}
          <li>
            <Link to={brand.crossLink.to} className={`${linkClass} relative group`}>
              {brand.crossLink.emoji} {brand.crossLink.label}
              {underline}
            </Link>
          </li>
        </ul>

        <div className="hidden md:flex items-center gap-3">
          <ThemeToggle {...themeProps} />
          <a href={contact} onClick={go(contact)} className={`${ctaClass} motion-safe:active:scale-95`}>
            {brand.cta}
          </a>
        </div>

        {/* Mobile controls */}
        <div className="md:hidden flex shrink-0 items-center gap-2">
          <ThemeToggle {...themeProps} />
          <button
            className="flex h-11 w-11 flex-col items-center justify-center gap-1.5 rounded-md transition-colors"
            onClick={() => setMenuOpen(!menuOpen)}
            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={menuOpen}
          >
            <span className={`w-5 h-0.5 bg-ink transition-all duration-300 ${menuOpen ? 'rotate-45 translate-y-2' : ''}`} />
            <span className={`w-5 h-0.5 bg-ink transition-all duration-300 ${menuOpen ? 'opacity-0' : ''}`} />
            <span className={`w-5 h-0.5 bg-ink transition-all duration-300 ${menuOpen ? '-rotate-45 -translate-y-2' : ''}`} />
          </button>
        </div>
      </nav>

      {/* Mobile menu */}
      <div
        inert={!menuOpen}
        className={`md:hidden bg-surface border-t border-line transition-all duration-300 overflow-hidden ${
          menuOpen ? 'max-h-80 opacity-100' : 'max-h-0 opacity-0'
        }`}
      >
        <ul className="flex flex-col px-6 py-4 gap-4" role="list">
          {brand.nav.map((link) => (
            <li key={link.href}>
              <a href={link.href} onClick={go(link.href)} className={`${linkClass} block py-1`}>
                {link.label}
              </a>
            </li>
          ))}
          <li>
            <Link to={brand.crossLink.to} className={`${linkClass} block py-1`} onClick={() => setMenuOpen(false)}>
              {brand.crossLink.emoji} {brand.crossLink.label}
            </Link>
          </li>
          <li>
            <a href={contact} onClick={go(contact)} className={`${ctaClass} inline-block mt-2`}>
              {brand.cta}
            </a>
          </li>
        </ul>
      </div>
    </header>
  )
}
