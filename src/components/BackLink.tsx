import { Link } from 'react-router-dom'
import { backFrom } from '../travel/travel'
import Icon from './Icon'

/** Leads to the page this one was opened from, at the place it was left; without one, to `otherwise`. */
export default function BackLink({ otherwise }: { otherwise: string }) {
  const back = backFrom(otherwise)
  return (
    <Link
      className="tx bk"
      to={back.to}
      aria-label={back.label}
      onClick={(event) => {
        if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
        event.preventDefault()
        back.go()
      }}
    >
      <Icon name="left" size={18} />Back
    </Link>
  )
}
