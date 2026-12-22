import { useEffect, useLayoutEffect, useRef, useState, type MouseEvent } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { fade } from '../motion/fade'
import { reducedMotion } from '../motion/reduced'
import { Spring } from '../motion/spring'
import Icon from './Icon'
import ThemeControl from './ThemeControl'

/** The menu on a phone: a bottom sheet that comes on the 380 spring and leaves on 800, without a bounce. */
export default function MenuSheet() {
  const { pathname } = useLocation()
  const dialog = useRef<HTMLDialogElement>(null)
  const sheet = useRef<HTMLDivElement>(null)
  const scrim = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  // How far it is up, 0 to 1. The scrim reads the same value.
  const [spring] = useState(() => new Spring(0, (x) => {
    if (sheet.current) sheet.current.style.transform = `translateY(${((1 - x) * 100).toFixed(2)}%)`
    if (scrim.current) scrim.current.style.opacity = (0.32 * Math.min(Math.max(x, 0), 1)).toFixed(3)
  }))

  const show = () => {
    dialog.current!.showModal()
    setOpen(true)
    if (reducedMotion()) {
      spring.set(1)
      fade(dialog.current!, 0, 1)
    } else {
      spring.set(0)
      spring.to(1, 380, 2e-3)
    }
  }
  const close = () => {
    const end = () => dialog.current?.close()
    if (reducedMotion()) fade(dialog.current!, 1, 0, end)
    else spring.to(0, 800, 2e-3, end)
  }
  const closed = () => {
    spring.set(0)
    setOpen(false)
  }

  // A link in the menu: the sheet is gone in the first picture of the next page.
  useLayoutEffect(() => dialog.current?.close(), [pathname])
  useEffect(() => () => spring.stop(), [spring])

  const pressed = (event: MouseEvent) => {
    const link = (event.target as Element).closest('a')
    if (event.target === scrim.current || link?.getAttribute('aria-current')) close()
  }

  return (
    <>
      <button type="button" className="press mb" aria-haspopup="dialog" aria-expanded={open} aria-label="Menu" onClick={show}>
        <span className="vis"><span>Menu</span><Icon name="menu" /></span>
      </button>
      <dialog
        ref={dialog}
        className="menu"
        aria-label="Menu"
        onClick={pressed}
        onCancel={(event) => {
          event.preventDefault()
          close()
        }}
        onClose={closed}
      >
        <div ref={scrim} className="scrim" />
        <div ref={sheet} className="sheet">
          <div className="sh">
            <h2>Menu</h2>
            <button type="button" className="press ib" aria-label="Close the menu" onClick={close}><span className="vis"><Icon name="close" /></span></button>
          </div>
          <nav className="mnav" aria-label="Sections">
            <NavLink to="/" end>Home</NavLink>
            <NavLink to="/apps">Apps</NavLink>
            <NavLink to="/contact">Contact</NavLink>
          </nav>
          <div className="mth"><span>Theme</span><ThemeControl words /></div>
        </div>
      </dialog>
    </>
  )
}
