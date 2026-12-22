import { Link } from 'react-router-dom'
import { scrollToSection } from '../scroll'
import ThemeMenu from './ThemeMenu'

export default function StudioHeader() {
  return (
    <header className="studio-header">
      <Link to="/" className="studio-name">CheeseCake Labs</Link>
      <div className="studio-tools">
        {/* A plain #anchor would replace the route when the hash is the route. */}
        <a href="#contact" className="quiet-link" onClick={(event) => { event.preventDefault(); scrollToSection('#contact') }}>Contact</a>
        <ThemeMenu />
      </div>
    </header>
  )
}
