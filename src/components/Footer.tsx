import { Link } from 'react-router-dom'
import { TopSwitch } from 'virtual:tops'
import AppIcon from '../apps/AppIcon'

const elsewhere = [
  { name: 'LinkedIn', href: 'https://www.linkedin.com/in/balazs-puspok-kiss/' },
  { name: 'X', href: 'https://x.com/hlcaptain' },
  { name: 'GitHub', href: 'https://github.com/HLCaptain' },
]

export const SocialLinks = () => (
  <span className="social">
    {elsewhere.map(({ name, href }) => <a key={name} className="tx" href={href}>{name}</a>)}
  </span>
)

export default function Footer() {
  return (
    <footer className="ft">
      <div>
        <b><AppIcon id="studio" className="mk" size={24} />CheeseCake Labs</b>
        <SocialLinks />
      </div>
      <nav aria-label="Footer">
        <Link className="tx" to="/apps">Apps</Link>
        <Link className="tx" to="/contact">Contact</Link>
      </nav>
      <div>
        <Link className="tx" to="/documents">Documents</Link>
        <small>MindShift’s privacy policy and terms of use.</small>
      </div>
      <p className="ft-l" suppressHydrationWarning>© {new Date().getFullYear()} CheeseCake Labs</p>
      {TopSwitch && <TopSwitch />}
    </footer>
  )
}
