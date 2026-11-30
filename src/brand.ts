import type { ReactNode } from 'react'
import type { Scene } from './components/heroScenes'

export interface NavLink {
  label: string
  href: string
}

export interface Card {
  icon: ReactNode
  title: string
  description: string
  tag?: string
}

export interface Step {
  number: string
  title: string
  description: string
  detail: string
}

interface SectionCopy {
  id: string
  badge: string
  title: ReactNode
  lead: string
}

/** Everything that differs between the two brand pages. */
export interface Brand {
  id: 'mindshift' | 'cheesecake'
  /** The second part is drawn in the accent colour. */
  name: [string, string]
  emoji: string
  title: string
  favicon: string
  nav: NavLink[]
  footerNav: NavLink[]
  cta: string
  crossLink: { to: string; emoji: string; label: string }
  blurb: string
  legalLinks: { to: string; label: string }[]
  hero: {
    badge: string
    title: ReactNode
    text: ReactNode
    primary: NavLink
    secondary: NavLink
    scene: () => Scene
  }
  features: SectionCopy & { cards: Card[] }
  steps: SectionCopy & { steps: Step[] }
  why: SectionCopy & { cards: Card[]; quote: string; attribution: string }
  contact: SectionCopy & {
    fieldPrefix: string
    bullets: string[]
    interests: { value: string; label: string }[]
    formspreeId: string | undefined
    descriptionError: string
    descriptionPlaceholder: string
    successTitle: string
    note: ReactNode
  }
}
