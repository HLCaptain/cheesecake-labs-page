import type { ReactNode } from 'react'

/** Gradient-coloured part of a heading. */
export const G = ({ children }: { children: ReactNode }) => <span className="text-gradient">{children}</span>

/** Emphasised words inside muted body text. */
export const B = ({ children }: { children: ReactNode }) => <span className="font-medium text-ink">{children}</span>
