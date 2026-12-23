import { useCallback, useState } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { Mark } from '../apps/AppIcon'
import Icon from './Icon'
import LanguageMenu from './LanguageMenu'
import MenuSheet from './MenuSheet'
import ThemeControl from './ThemeControl'

/** The dial (src/dial/Dial.ts) adds and removes .onf, sets --k, and tints it while a field is under it. */
export default function Header() {
  const [menu, setMenu] = useState(false)
  const closed = useCallback(() => setMenu(false), [])
  return (
    <>
      <header className="bar onf">
        <div className="edge" aria-hidden="true"><i className="veil" /><i className="s8" /><i className="s12" /><i className="s18" /><i className="s24" /></div>
        <Link className="wm" to="/" draggable={false}><Mark id="studio" className="mk" /><span>CheeseCake Labs</span></Link>
        <nav className="nav" aria-label="Site">
          <NavLink to="/apps" draggable={false}>Apps</NavLink>
          <NavLink to="/contact" draggable={false}>Contact</NavLink>
        </nav>
        <LanguageMenu />
        <ThemeControl />
        <button type="button" className="press mb" aria-haspopup="dialog" aria-expanded={menu} aria-label="Menu" onClick={() => setMenu(true)}>
          <span className="vis"><span>Menu</span><Icon name="menu" /></span>
        </button>
      </header>
      {/* Beside the header, not in it: the sheet wears the page's colours, not the field's. */}
      <MenuSheet open={menu} onClosed={closed} />
    </>
  )
}
