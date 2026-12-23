import { Link } from 'react-router-dom'
import ContactForm from '../components/ContactForm'
import { SocialLinks } from '../components/Footer'
import PageHead from '../components/PageHead'

export default function Contact() {
  return (
    <div className="page contact">
      <PageHead title="Contact">For a question about an app, a fault, or your data.</PageHead>
      <ContactForm />
      <div className="alt">
        <h2 className="cap">Or elsewhere</h2>
        <SocialLinks />
        <p>MindShift’s Privacy Policy and Terms & Conditions: <Link className="tx" to="/documents">Documents</Link></p>
      </div>
    </div>
  )
}
