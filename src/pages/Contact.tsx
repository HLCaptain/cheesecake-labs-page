import { SocialLinks } from '../components/Footer'
import PageHead from '../components/PageHead'

export default function Contact() {
  return (
    <div className="page">
      <PageHead title="Contact">For a question about an app, a fault, or your data.</PageHead>
      <div className="links"><SocialLinks /></div>
    </div>
  )
}
