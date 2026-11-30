import type { ReactNode } from 'react'
import { useReveal } from '../hooks/useReveal'

export function Badge({ className = 'mb-4', children }: { className?: string; children: ReactNode }) {
  return (
    <span className={`inline-block px-3 py-1 rounded-full text-xs font-medium bg-accent/10 border border-accent/20 text-accent-text tracking-wide uppercase ${className}`}>
      {children}
    </span>
  )
}

/** Card surface shared by feature, step, reason and form cards. */
export const cardClass = 'rounded-2xl bg-surface border border-line'
/** Accent-tinted square that holds a card's icon. */
export const iconBoxClass = 'w-12 h-12 rounded-xl bg-accent/10 border border-accent/15 flex items-center justify-center text-accent-text group-hover:bg-accent/15 group-hover:border-accent/25 transition-all duration-300'

interface SectionProps {
  id: string
  /** Share of the section that must be visible before it reveals. */
  threshold?: number
  /** Use the alternate page background. */
  alt?: boolean
  width?: string
  children: ReactNode
}

export function Section({ id, threshold, alt, width = 'max-w-6xl', children }: SectionProps) {
  const ref = useReveal<HTMLElement>(threshold)
  return (
    <section id={id} ref={ref} className={`py-28 px-6 relative ${alt ? 'bg-alt' : ''}`}>
      <div className={`${width} mx-auto`}>{children}</div>
    </section>
  )
}

/** Centred badge, heading and lead paragraph. */
export function SectionHeader({ badge, title, lead }: { badge: string; title: ReactNode; lead: string }) {
  return (
    <div className="text-center mb-16">
      <div className="animate-on-scroll delay-100">
        <Badge>{badge}</Badge>
      </div>
      <h2 className="animate-on-scroll delay-200 text-4xl sm:text-5xl font-bold tracking-tight mb-4 text-ink">{title}</h2>
      <p className="animate-on-scroll delay-300 max-w-xl mx-auto text-lg leading-relaxed text-muted">{lead}</p>
    </div>
  )
}
