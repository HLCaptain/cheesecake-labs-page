import { useState, type ChangeEvent, type FocusEvent, type FormEvent, type ReactNode } from 'react'
import type { Brand } from '../brand'
import Icon from './Icon'
import { Badge, Section, cardClass } from './Section'

const INITIAL_FORM = { name: '', email: '', interest: '', description: '' }
type FormData = typeof INITIAL_FORM
type FieldName = keyof FormData
type FormErrors = Partial<Record<FieldName, string>>
type FieldEvent = ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>

function validate(data: FormData, descriptionError: string): FormErrors {
  const errors: FormErrors = {}
  if (!data.name.trim()) errors.name = 'Name is required'
  if (!data.email.trim()) {
    errors.email = 'Email is required'
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) {
    errors.email = 'Enter a valid email address'
  }
  if (!data.interest) errors.interest = 'Please select an option'
  const description = data.description.trim()
  if (!description) {
    errors.description = descriptionError
  } else if (description.length < 20) {
    errors.description = 'Please provide at least 20 characters'
  }
  return errors
}

const softButtonClass = 'mt-4 px-5 py-2.5 text-sm font-medium rounded-lg bg-accent/10 border border-accent/20 text-accent-text hover:bg-accent/20 transition-colors duration-200'

/** Shown in place of the form after a send succeeded or failed. */
function Result({ ok, title, text, action, onReset }: { ok: boolean; title: string; text: string; action: string; onReset: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center py-12 text-center gap-4">
      <div className={`w-16 h-16 rounded-full border flex items-center justify-center mb-2 ${ok ? 'bg-accent/10 border-accent/20 text-accent-text' : 'bg-red-500/10 border-red-500/20 text-red-400'}`}>
        <Icon className="w-8 h-8">
          {ok ? <path d="M20 6L9 17l-5-5" /> : (
            <>
              <circle cx="12" cy="12" r="10" />
              <line x1="15" y1="9" x2="9" y2="15" />
              <line x1="9" y1="9" x2="15" y2="15" />
            </>
          )}
        </Icon>
      </div>
      <h3 className="text-xl font-semibold text-ink">{title}</h3>
      <p className="text-sm max-w-xs text-muted">{text}</p>
      <button onClick={onReset} className={softButtonClass}>{action}</button>
    </div>
  )
}

export default function Contact({ id, badge, title, lead, fieldPrefix, bullets, interests, formspreeId, descriptionError, descriptionPlaceholder, successTitle, note }: Brand['contact']) {
  const [formData, setFormData] = useState(INITIAL_FORM)
  const [errors, setErrors] = useState<FormErrors>({})
  const [touched, setTouched] = useState<Partial<Record<FieldName, boolean>>>({})
  const [formState, setFormState] = useState<'idle' | 'submitting' | 'success' | 'error'>('idle')

  const handleChange = (e: FieldEvent) => {
    const name = e.target.name as FieldName
    const next = { ...formData, [name]: e.target.value }
    setFormData(next)
    if (touched[name]) setErrors((prev) => ({ ...prev, [name]: validate(next, descriptionError)[name] }))
  }

  const handleBlur = (e: FocusEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const name = e.target.name as FieldName
    setTouched((prev) => ({ ...prev, [name]: true }))
    setErrors((prev) => ({ ...prev, [name]: validate(formData, descriptionError)[name] }))
  }

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setTouched({ name: true, email: true, interest: true, description: true })
    const newErrors = validate(formData, descriptionError)
    setErrors(newErrors)
    if (Object.keys(newErrors).length > 0) return

    setFormState('submitting')
    if (!formspreeId) {
      console.warn(`No Formspree ID is set for the ${id} form. Form submission disabled.`)
      setFormState('error')
      return
    }

    try {
      const res = await fetch(`https://formspree.io/f/${formspreeId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(formData),
      })
      if (res.ok) {
        setFormState('success')
        setFormData(INITIAL_FORM)
        setTouched({})
        setErrors({})
      } else {
        setFormState('error')
      }
    } catch (err) {
      console.error('Form submission failed:', err)
      setFormState('error')
    }
  }

  /** Props every form control shares. */
  const control = (name: FieldName, extraClass = '') => {
    const invalid = touched[name] && !!errors[name]
    return {
      id: fieldPrefix + name,
      name,
      value: formData[name],
      onChange: handleChange,
      onBlur: handleBlur,
      className: `w-full px-4 py-3 rounded-xl text-sm bg-field text-ink border border-line transition-all duration-200 ${invalid ? 'ring-1 ring-red-500/50' : ''} ${extraClass}`,
      'aria-describedby': errors[name] ? `${fieldPrefix}${name}-error` : undefined,
      'aria-invalid': invalid,
    }
  }

  const field = (name: FieldName, label: string, input: ReactNode, className?: string) => (
    <div className={className}>
      <label htmlFor={fieldPrefix + name} className="block text-xs font-medium mb-1.5 uppercase tracking-wide text-muted">
        {label} <span className="text-accent-text">*</span>
      </label>
      {input}
      {touched[name] && errors[name] && (
        <p id={`${fieldPrefix}${name}-error`} className="mt-1 text-xs text-red-400" role="alert">{errors[name]}</p>
      )}
    </div>
  )

  return (
    <Section id={id} threshold={0.05} alt>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-16 items-start">
        <div>
          <div className="animate-on-scroll delay-100">
            <Badge className="mb-6">{badge}</Badge>
          </div>
          <h2 className="animate-on-scroll delay-200 text-4xl sm:text-5xl font-bold tracking-tight mb-6 leading-tight sm:leading-none text-ink">{title}</h2>
          <p className="animate-on-scroll delay-300 text-lg leading-relaxed mb-10 text-muted">{lead}</p>

          <ul className="animate-on-scroll delay-400 flex flex-col gap-4" role="list">
            {bullets.map((item) => (
              <li key={item} className="flex items-center gap-3 text-sm text-muted">
                <span className="w-5 h-5 rounded-full bg-accent/10 border border-accent/20 flex items-center justify-center shrink-0" aria-hidden="true">
                  <svg className="w-2.5 h-2.5 text-accent-text" viewBox="0 0 10 10" fill="none">
                    <path d="M1.5 5l2.5 2.5 4.5-4.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </span>
                {item}
              </li>
            ))}
          </ul>
        </div>

        <div className="animate-on-scroll delay-300">
          <div className={`relative p-8 ${cardClass}`}>
            {formState === 'success' ? (
              <Result ok title={successTitle} text="Thanks for reaching out. We'll get back to you soon." action="Send another message" onReset={() => setFormState('idle')} />
            ) : formState === 'error' ? (
              <Result ok={false} title="Something went wrong" text="Please try again later or reach out via social media." action="Try again" onReset={() => setFormState('idle')} />
            ) : (
              <form onSubmit={handleSubmit} noValidate aria-label="Contact form">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
                  {field('name', 'Name', <input type="text" placeholder="Jane Smith" {...control('name')} />)}
                  {field('email', 'Email', <input type="email" placeholder="jane@example.com" {...control('email')} />)}
                </div>

                {field('interest', 'What are you interested in?', (
                  <select {...control('interest', 'cursor-pointer')}>
                    {interests.map((option) => (
                      <option key={option.value} value={option.value} disabled={option.value === ''}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                ), 'mb-4')}

                {field('description', 'Tell us more', <textarea rows={4} placeholder={descriptionPlaceholder} {...control('description', 'resize-none')} />, 'mb-6')}

                <button
                  type="submit"
                  disabled={formState === 'submitting'}
                  className="w-full py-3.5 px-6 rounded-xl font-semibold text-sm bg-accent text-on-accent hover:bg-accent-hover disabled:opacity-60 disabled:cursor-not-allowed transition-all duration-200 flex items-center justify-center gap-2"
                  aria-busy={formState === 'submitting'}
                >
                  {formState === 'submitting' ? (
                    <>
                      <svg className="w-4 h-4 motion-safe:animate-spin" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
                      </svg>
                      Sending…
                    </>
                  ) : (
                    'Send Message'
                  )}
                </button>

                <p className="mt-4 text-xs text-center text-muted">{note}</p>
              </form>
            )}
          </div>
        </div>
      </div>
    </Section>
  )
}
