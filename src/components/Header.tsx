import { Link, NavLink } from 'react-router-dom'
import AppIcon from '../apps/AppIcon'
import LanguageMenu from './LanguageMenu'
import MenuSheet from './MenuSheet'
import ThemeControl from './ThemeControl'

/** The dial (src/dial/Dial.ts) adds and removes .onf, sets --k, and tints it while a field is under it. */
export default function Header() {
  return (
    <header className="bar onf">
      <div className="edge" aria-hidden="true"><i className="veil" /><i className="s8" /><i className="s12" /><i className="s18" /><i className="s24" /></div>
      <Link className="wm" to="/" draggable={false}><AppIcon id="studio" className="mk" size={24} />CheeseCake Labs</Link>
      <nav className="nav" aria-label="Site">
        <NavLink to="/apps" draggable={false}>Apps</NavLink>
        <NavLink to="/contact" draggable={false}>Contact</NavLink>
      </nav>
      <LanguageMenu />
      <ThemeControl />
      <MenuSheet />
    </header>
  )
}
