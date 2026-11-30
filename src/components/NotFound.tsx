import { useEffect } from 'react'
import { Link } from 'react-router-dom'

export default function NotFound() {
  useEffect(() => {
    document.title = 'Page not found'
  }, [])

  return (
    <main className="min-h-screen flex flex-col items-center justify-center gap-6 px-6 text-center">
      {/* React moves this into <head> and removes it again on leaving the page. */}
      <meta name="robots" content="noindex" />
      <h1 tabIndex={-1} className="text-3xl sm:text-4xl font-bold text-ink outline-hidden">Page not found</h1>
      <Link to="/mindshift" className="text-sm text-accent-text hover:text-accent-text-hover underline underline-offset-2">
        Back to MindShift
      </Link>
    </main>
  )
}
