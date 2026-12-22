import { useRef, useState, type FormEvent } from 'react'

type FormErrors = { email?: string; provider?: string }

const labelClass = 'block text-xs font-medium mb-1.5 uppercase tracking-wide'
// 16px text: iOS zooms the page when a smaller field gets focus.
const controlClass = 'w-full px-4 py-3 rounded-xl text-base bg-field text-ink border border-line'
const errorClass = 'mt-1 text-xs text-danger-text'
const required = <span className="text-danger-text" aria-hidden="true">*</span>

function validate(email: string, provider: string): FormErrors {
  const errors: FormErrors = {}
  if (email.length > 320 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    errors.email = 'Enter the email address used for your MindShift account.'
  }
  if (provider !== 'google' && provider !== 'apple') {
    errors.provider = 'Select Google or Apple as your MindShift sign-in provider.'
  }
  return errors
}

/**
 * Starts a support-assisted deletion (docs/account-deletion-support-runbook.md).
 * An email is not proof of ownership, so nothing is deleted by this request itself.
 */
export default function DeleteAccountForm({ formspreeId }: { formspreeId: string | undefined }) {
  const [email, setEmail] = useState('')
  const [provider, setProvider] = useState('')
  const [confirmed, setConfirmed] = useState(false)
  const [errors, setErrors] = useState<FormErrors>({})
  const [formState, setFormState] = useState<'idle' | 'submitting' | 'success' | 'error'>('idle')
  const emailRef = useRef<HTMLInputElement>(null)
  const providerRef = useRef<HTMLSelectElement>(null)

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setFormState('idle')
    const accountEmail = email.trim()
    const newErrors = validate(accountEmail, provider)
    setErrors(newErrors)
    if (newErrors.email || newErrors.provider) {
      (newErrors.email ? emailRef : providerRef).current?.focus()
      return
    }

    if (!formspreeId) {
      console.warn('VITE_FORMSPREE_MINDSHIFT_ID is not set. Account-deletion requests are disabled.')
      setFormState('error')
      return
    }

    setFormState('submitting')
    try {
      const response = await fetch(`https://formspree.io/f/${formspreeId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          requestType: 'MindShift account deletion',
          email: accountEmail,
          signInProvider: provider,
          message: 'Please verify ownership and permanently delete this MindShift account and its account-bound data.',
        }),
      })
      setFormState(response.ok ? 'success' : 'error')
    } catch (error) {
      console.error('Account-deletion request failed:', error)
      setFormState('error')
    }
  }

  if (formState === 'success') {
    return (
      <div role="status" className="rounded-xl p-4 border border-accent/40 bg-accent/10">
        <p className="font-semibold text-accent-text">Request sent</p>
        <p className="mt-1">Support will contact the submitted email address to verify account ownership before deletion.</p>
      </div>
    )
  }

  return (
    <form onSubmit={handleSubmit} noValidate aria-label="Account deletion request" className="space-y-5">
      <div>
        <label htmlFor="deletion-email" className={labelClass}>MindShift account email {required}</label>
        <input
          ref={emailRef}
          id="deletion-email"
          name="email"
          type="email"
          required
          autoComplete="email"
          autoCapitalize="none"
          spellCheck={false}
          maxLength={320}
          value={email}
          onChange={(event) => {
            setEmail(event.target.value)
            setErrors((previous) => ({ ...previous, email: undefined }))
          }}
          className={controlClass}
          aria-invalid={Boolean(errors.email)}
          aria-describedby={errors.email ? 'deletion-email-error deletion-email-help' : 'deletion-email-help'}
        />
        <p id="deletion-email-help" className="mt-1 text-xs">Use the email returned by the same Google or Apple account used in MindShift.</p>
        {errors.email && <p id="deletion-email-error" className={errorClass} role="alert">{errors.email}</p>}
      </div>

      <div>
        <label htmlFor="deletion-provider" className={labelClass}>Sign-in provider {required}</label>
        <select
          ref={providerRef}
          id="deletion-provider"
          name="provider"
          required
          value={provider}
          onChange={(event) => {
            setProvider(event.target.value)
            setErrors((previous) => ({ ...previous, provider: undefined }))
          }}
          className={`${controlClass} cursor-pointer`}
          aria-invalid={Boolean(errors.provider)}
          aria-describedby={errors.provider ? 'deletion-provider-error' : undefined}
        >
          <option value="" disabled>Select Google or Apple</option>
          <option value="google">Google</option>
          <option value="apple">Apple</option>
        </select>
        {errors.provider && <p id="deletion-provider-error" className={errorClass} role="alert">{errors.provider}</p>}
      </div>

      <label className="flex items-start gap-3 cursor-pointer">
        <input
          type="checkbox"
          name="confirmed"
          required
          checked={confirmed}
          onChange={(event) => setConfirmed(event.target.checked)}
          className="mt-0.5 h-5 w-5 shrink-0 accent-red-600"
        />
        <span>
          I request permanent account deletion and consent to support using this email only to verify and complete the
          request. I understand that store subscriptions and device-only data are separate.
        </span>
      </label>

      <button
        type="submit"
        disabled={!provider || !confirmed || formState === 'submitting'}
        className="w-full sm:w-auto min-h-11 px-5 py-3 rounded-lg font-semibold bg-red-600 text-white hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors duration-200"
        aria-busy={formState === 'submitting'}
      >
        {formState === 'submitting' ? 'Sending request…' : 'Request permanent deletion'}
      </button>

      {formState === 'error' && (
        <p role="alert" className="text-danger-text">
          The support request could not be sent. Please try again later or use the in-app deletion flow.
        </p>
      )}
    </form>
  )
}
