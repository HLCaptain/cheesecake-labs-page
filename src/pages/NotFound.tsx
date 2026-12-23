import { useEffect } from 'react'
import { Link, useLocation } from 'react-router-dom'
import Icon from '../components/Icon'
import PageHead from '../components/PageHead'

export default function NotFound() {
  const { pathname } = useLocation()
  useEffect(() => {
    document.title = 'Not found · CheeseCake Labs'
  }, [])

  return (
    <div className="page nf">
      {/* React moves this into <head> and removes it again on leaving the page. */}
      <meta name="robots" content="noindex" />
      <PageHead title="Not found">There is no page at this address: <code>{pathname}</code>.</PageHead>
      <p className="links">
        <Link className="press btn" to="/" draggable={false}><span className="vis"><Icon name="sideways" size={20} />Back to the apps</span></Link>
        <Link className="tx" to="/apps">All apps</Link>
        <Link className="tx" to="/documents">Documents</Link>
      </p>
    </div>
  )
}
