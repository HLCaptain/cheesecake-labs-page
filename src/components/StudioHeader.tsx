import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { scrollToSection } from '../scroll'
import ThemeMenu from './ThemeMenu'

export default function StudioHeader() {
  const top = useRef<HTMLSpanElement>(null)
  const [over, setOver] = useState(false)

  useEffect(() => {
    const seen = new IntersectionObserver(([entry]) => setOver(!entry.isIntersecting))
    seen.observe(top.current!)
    return () => seen.disconnect()
  }, [])

  return (
    <>
    <span ref={top} className="page-top" aria-hidden="true" />
    <header className="studio-header" data-over={over}>
      {/* The page goes out of focus as it passes under the header, more the higher it gets. */}
      <div className="edge" aria-hidden="true"><i /><i /><i /><i /></div>
      <Link to="/" className="studio-name">CheeseCake Labs</Link>
      <div className="studio-tools">
        {/* A plain #anchor would replace the route when the hash is the route. */}
        <a href="#contact" className="quiet-link" onClick={(event) => { event.preventDefault(); scrollToSection('#contact') }}>Contact</a>
        <ThemeMenu />
      </div>
    </header>
    </>
  )
}
