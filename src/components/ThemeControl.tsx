import { useId } from 'react'
import { setTheme, useThemeChoice } from '../theme'
import Icon from './Icon'

const choices = [['system', 'System'], ['light', 'Light'], ['dark', 'Dark']] as const

/** System, Light and Dark: as three icons in the header, as words in the menu. */
export default function ThemeControl({ words = false }: { words?: boolean }) {
  const name = useId()
  const chosen = useThemeChoice()
  return (
    <div className={words ? 'chips' : 'seg'} role="radiogroup" aria-label="Theme">
      {choices.map(([value, label]) => (
        <label key={value} className={words ? 'press chip' : 'press'} title={words ? undefined : label}>
          <input className="choice" type="radio" name={name} value={value} aria-label={label} checked={chosen === value} onChange={() => setTheme(value)} />
          <span className="vis">{words ? label : <Icon name={value} size={20} weight={1.8} />}</span>
        </label>
      ))}
    </div>
  )
}
