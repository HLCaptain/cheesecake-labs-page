import { useLayoutEffect, useRef, type MouseEvent } from 'react'
import { Link } from 'react-router-dom'
import { sectionId, type Section } from '../content/documents'
import { followReading } from '../motion/reading'
import { currentLocation, showSection } from '../travel/travel'

/** A document's sections beside its text, with a line that moves to the one being read. */
export default function Contents({ path, sections }: { path: string; sections: Section[] }) {
  const list = useRef<HTMLElement>(null)
  const reading = useRef<ReturnType<typeof followReading>>(undefined)
  useLayoutEffect(() => {
    reading.current = followReading(list.current!, sections.map(({ title }) => sectionId(title)), currentLocation().hash.slice(1))
    return reading.current.stop
  }, [sections])

  const show = (event: MouseEvent, id: string) => {
    if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    reading.current?.glideTo(id)
    showSection(id)
  }

  return (
    <nav ref={list} className="toc" aria-label="On this page">
      <p className="cap">On this page</p>
      <ol>
        {sections.map(({ title }) => {
          const id = sectionId(title)
          return <li key={id}><Link to={`${path}#${id}`} onClick={(event) => show(event, id)}>{title}</Link></li>
        })}
      </ol>
      <i className="toc-mark" aria-hidden="true" />
    </nav>
  )
}
