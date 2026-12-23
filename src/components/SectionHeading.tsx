import { useEffect, useRef, useState } from 'react'
import { siteOrigin } from '../site'
import { noteSection } from '../travel/travel'
import Icon from './Icon'

/** A document's section title with a button that copies its address, always on cheesecakelabs.dev. */
export default function SectionHeading({ path, id, title, onRefused }: { path: string; id: string; title: string; onRefused: () => void }) {
  const [copied, setCopied] = useState(false)
  const timer = useRef(0)
  useEffect(() => () => clearTimeout(timer.current), [])

  const copy = async () => {
    noteSection(id)
    try {
      await navigator.clipboard.writeText(`${siteOrigin}${path}#${id}`)
    } catch {
      return onRefused()
    }
    setCopied(true)
    clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setCopied(false), 1400)
  }

  return (
    <h2 id={id} tabIndex={-1}>
      {title}
      <button type="button" className={copied ? 'section-link is-copied' : 'section-link'} title="Copy link" aria-label={`${copied ? 'Copied' : 'Copy'} link to ${title}`} onClick={copy}>
        <Icon name="link" size={20} />
        <Icon name="check" size={20} />
      </button>
    </h2>
  )
}
