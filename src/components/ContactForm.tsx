import { useEffect, useRef, useState, type FormEvent } from 'react'
import { checks, send, type Message } from '../contact'

const fields: { name: keyof Message; label: string; hint?: string }[] = [
  { name: 'name', label: 'Your name' },
  { name: 'email', label: 'Your email', hint: 'The reply goes to this address.' },
  { name: 'message', label: 'Message', hint: 'Say which app, and which phone you use.' },
]

const elsewhere = 'write on LinkedIn, X or GitHub.'
const says = {
  writing: '',
  sending: 'Sending your message.',
  failed: `It did not send. Your text is still here: try again, or ${elsewhere}`,
  off: `This form cannot send yet, so your message was not sent. Your text is still here: copy it, and ${elsewhere}`,
}

export default function ContactForm() {
  const [state, setState] = useState<keyof typeof says>('writing')
  const [errors, setErrors] = useState<Partial<Message>>({})
  const [sent, setSent] = useState<Message | null>(null)
  const [again, setAgain] = useState(false)
  const thanks = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (sent) thanks.current?.focus()
  }, [sent])

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (state === 'sending') return
    const form = event.currentTarget
    const data = new FormData(form)
    const read = (name: keyof Message) => String(data.get(name)).trim()
    const message: Message = { name: read('name'), email: read('email'), message: read('message') }
    const wrong = fields.map(({ name }) => [name, checks[name](message[name])] as const).filter(([, error]) => error)
    setErrors(Object.fromEntries(wrong))
    if (wrong.length) {
      setState('writing')
      form.querySelector<HTMLElement>(`[name="${wrong[0][0]}"]`)?.focus()
      return
    }
    setState('sending')
    const result = await send(message, import.meta.env.VITE_FORMSPREE_MINDSHIFT_ID)
    if (result === 'sent') setSent(message)
    setState(result === 'sent' ? 'writing' : result)
  }

  if (sent) {
    return (
      <div ref={thanks} className="sent" tabIndex={-1}>
        <h2>Sent</h2>
        <p>Thank you, {sent.name}. The reply goes to {sent.email}.</p>
        <button type="button" className="press btn" onClick={() => { setSent(null); setAgain(true) }}><span className="vis">Write another</span></button>
      </div>
    )
  }

  return (
    <form className="form" noValidate aria-label="Write to CheeseCake Labs" onSubmit={submit}>
      {fields.map(({ name, label, hint }) => {
        const error = errors[name]
        const control = {
          id: `contact-${name}`,
          name,
          required: true,
          readOnly: state === 'sending',
          'aria-invalid': Boolean(error),
          'aria-describedby': [error && `contact-${name}-error`, hint && `contact-${name}-hint`].filter(Boolean).join(' ') || undefined,
          onChange: ({ target }: { target: { value: string } }) => {
            if (error && !checks[name](target.value.trim())) setErrors({ ...errors, [name]: undefined })
          },
        }
        return (
          <div key={name} className="field">
            <label htmlFor={control.id}>{label}</label>
            {name === 'message'
              ? <textarea {...control} rows={6} />
              : <input {...control} type={name === 'email' ? 'email' : 'text'} autoComplete={name} autoFocus={again && name === 'name'} />}
            {error && <p className="field-error" id={`contact-${name}-error`}>{error}</p>}
            {hint && <small id={`contact-${name}-hint`}>{hint}</small>}
          </div>
        )
      })}
      <div className="send">
        <button type="submit" className="press btn" aria-disabled={state === 'sending'}>
          <span className="vis">{state === 'sending' ? 'Sending…' : state === 'failed' ? 'Try again' : 'Send'}</span>
        </button>
        <p role="status">{says[state]}</p>
      </div>
    </form>
  )
}
