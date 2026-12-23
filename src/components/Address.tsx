import { Fragment } from 'react'
import { siteOrigin } from '../site'

/** A page's address as people read it. A narrow screen breaks it after a slash. */
export default function Address({ path }: { path: string }) {
  const [host, ...parts] = (new URL(siteOrigin).host + path).split('/')
  return <>{host}{parts.map((part) => <Fragment key={part}>/<wbr />{part}</Fragment>)}</>
}
