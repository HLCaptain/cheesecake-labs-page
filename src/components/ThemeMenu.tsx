import { useEffect, useId, useRef, useState } from 'react'
import { setTheme, useThemeChoice, type ThemeChoice } from '../theme'

const options: { value: ThemeChoice; label: string }[] = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
]

/** One small button that opens a drop-down with the three themes. */
export default function ThemeMenu() {
  const choice = useThemeChoice()
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const name = useId()

  useEffect(() => {
    if (!open) return
    const outside = (event: Event) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false)
    }
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      setOpen(false)
      root.current?.querySelector('button')?.focus()
    }
    root.current?.querySelector<HTMLInputElement>('input:checked')?.focus()
    document.addEventListener('pointerdown', outside)
    document.addEventListener('focusin', outside)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('focusin', outside)
      document.removeEventListener('keydown', escape)
    }
  }, [open])

  return (
    <div ref={root} className="theme-menu">
      <button type="button" className="icon-button" aria-label="Theme" aria-expanded={open} onClick={() => setOpen(!open)}>
        <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
          <circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" strokeWidth="2" />
          <path d="M12 3.5a8.5 8.5 0 0 1 0 17z" fill="currentColor" />
        </svg>
      </button>
      {open && (
        <fieldset className="theme-options">
          <legend className="sr-only">Theme</legend>
          {options.map(({ value, label }) => (
            <label key={value}>
              <input type="radio" name={name} value={value} checked={choice === value} onChange={() => setTheme(value)} />
              <span>{label}</span>
            </label>
          ))}
        </fieldset>
      )}
    </div>
  )
}
