import type { ReactNode } from 'react'

/** The head of a page that belongs to no app. The stage lays its band of colour behind it. */
export default function PageHead({ title, children }: { title: string; children: ReactNode }) {
  return (
    <header className="phd">
      <h1 className="t1" tabIndex={-1}>{title}</h1>
      <p className="sub">{children}</p>
    </header>
  )
}
