export interface Message {
  name: string
  email: string
  message: string
}

/** What is wrong with a field, or nothing. */
export const checks: Record<keyof Message, (value: string) => string> = {
  name: (value) => (value ? '' : 'Write your name.'),
  email: (value) => {
    if (!value) return 'Write your email address, so the reply can reach you.'
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) ? '' : 'Check the email address. It looks like name@example.com.'
  },
  message: (value) => (value ? '' : 'Write your message.'),
}

/** Sends a message through Formspree. `off`: this build has no form to send it to. */
export async function send(message: Message, formId: string | undefined): Promise<'sent' | 'failed' | 'off'> {
  if (!formId) return 'off'
  try {
    const answer = await fetch(`https://formspree.io/f/${formId}`, {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify(message),
      signal: AbortSignal.timeout(20_000),
    })
    return answer.ok ? 'sent' : 'failed'
  } catch {
    return 'failed'
  }
}
