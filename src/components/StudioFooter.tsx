import { Link } from 'react-router-dom'

const people = [
  { label: 'LinkedIn', href: 'https://www.linkedin.com/in/balazs-puspok-kiss/' },
  { label: 'X', href: 'https://x.com/hlcaptain' },
  { label: 'GitHub', href: 'https://github.com/HLCaptain' },
]

export default function StudioFooter() {
  return (
    <footer className="studio-footer">
      <section id="contact" aria-labelledby="contact-title">
        <h2 id="contact-title">Contact</h2>
        <ul>
          {people.map(({ label, href }) => (
            <li key={label}><a href={href} target="_blank" rel="noopener noreferrer">{label}</a></li>
          ))}
        </ul>
      </section>
      <nav aria-label="MindShift">
        <h2><Link to="/mindshift">MindShift</Link></h2>
        <ul>
          <li><Link to="/mindshift/privacy">Privacy Policy</Link></li>
          <li><Link to="/mindshift/terms">Terms & Conditions</Link></li>
        </ul>
      </nav>
      <p>&copy; {new Date().getFullYear()} CheeseCake Labs</p>
    </footer>
  )
}
