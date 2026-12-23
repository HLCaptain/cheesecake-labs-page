import { useId, useState, type ReactNode } from 'react'
import type { AppId } from './apps'

/** A small working piece of each app's main screen, for its field. SplitEasy shows its receipt instead. */

const kinds = [['Social media', true], ['Video', true], ['News', false], ['Games', true]] as const

function MindShift() {
  const [resting, setResting] = useState(false)
  return (
    <>
      <p className="ui-cap"><span className={resting ? 'pill off' : 'pill'}>{resting ? 'On a break' : 'Blocking now'}</span><span>Weekdays</span></p>
      <p className="ui-big">{resting ? '5 minutes' : 'Until 17:00'}</p>
      <p className="ui-sub">{resting ? 'Then the block comes back' : 'Blocked from 9:00 to 17:00'}</p>
      <ul className="ui-list">
        {kinds.map(([kind, blocked]) => (
          <li key={kind}><label>{kind}<input className="sw" type="checkbox" role="switch" aria-label={`Block ${kind.toLowerCase()}`} defaultChecked={blocked} /></label></li>
        ))}
      </ul>
      <button type="button" className="press ui-btn" onClick={() => setResting(!resting)}><span className="vis">{resting ? 'End the break' : 'Take a 5-minute break'}</span></button>
    </>
  )
}

const racers = [['You', 2], ['Nova', 2], ['Zephyr', 1], ['Kite', 1]] as const

function LexiDash() {
  return (
    <>
      <p className="ui-cap"><span>Race against 3 bots</span><span>Grid 3 of 3</span></p>
      <p className="ui-big">0:42</p>
      <div className="tiles" role="img" aria-label="Last guess: tiger. T, E and R are in their place.">
        {[...'TIGER'].map((letter) => <span key={letter} className={'TER'.includes(letter) ? undefined : 'off'} aria-hidden="true">{letter}</span>)}
      </div>
      <ul className="ui-list">{racers.map(([name, solved]) => <li key={name}><span>{name}</span><span>{solved} solved</span></li>)}</ul>
    </>
  )
}

function Buszozas() {
  const name = useId()
  return (
    <>
      <p className="ui-cap"><span>Points mode</span><span>4 players</span></p>
      <p className="ui-big">7 ♠</p>
      <p className="ui-sub">Anna, is the next card higher, lower or the same?</p>
      <div className="chips" role="radiogroup" aria-label="Guess">
        {['Higher', 'Lower', 'The same'].map((guess, k) => (
          <label key={guess} className="press chip"><input className="choice" type="radio" name={name} aria-label={guess} defaultChecked={!k} /><span className="vis">{guess}</span></label>
        ))}
      </div>
    </>
  )
}

export const panels: Record<Exclude<AppId, 'spliteasy'>, () => ReactNode> = { mindshift: MindShift, lexidash: LexiDash, buszozas: Buszozas }
