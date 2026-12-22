import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import DeleteAccountForm from '../../components/DeleteAccountForm'
import { cardClass } from '../../components/Section'

const helpLinks = [
  { label: 'Apple subscription help', href: 'https://support.apple.com/118428' },
  { label: 'Google Play subscription help', href: 'https://support.google.com/googleplay/answer/7018481' },
  { label: 'Sign in with Apple help', href: 'https://support.apple.com/102571' },
]

const textLinkClass = 'text-accent-text hover:text-accent-text-hover underline underline-offset-2'

const Block = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className={`p-6 ${cardClass}`}>
    <h2 className="text-lg font-semibold mb-3 text-ink">{title}</h2>
    {children}
  </section>
)

export const deleteAccountLead =
  'Use the secure in-app flow when possible. If you no longer have access to the App, submit a support request below. Never send us your password, provider authorization code, or internal user ID.'

export default function DeleteAccountBody() {
  return (
    <>
      <Block title="Delete in MindShift">
        <ol className="list-decimal pl-5 space-y-2">
          <li>Open MindShift and go to Settings → Delete account.</li>
          <li>Read the deletion summary, reauthenticate if requested, and confirm permanent deletion.</li>
          <li>If Apple revocation needs manual follow-up, use your Apple Account's Sign in with Apple settings.</li>
        </ol>
        <p className="mt-4">
          The App sends an authenticated deletion request. The service identifies the account from that session and
          never trusts a caller-supplied user ID.
        </p>
      </Block>

      <Block title="What deletion removes">
        <ul className="list-disc pl-5 space-y-2">
          <li>Your Supabase sign-in account and active sessions.</li>
          <li>Synced block rules, interception history, usage statistics, and the server entitlement snapshot.</li>
          <li>Your RevenueCat customer record used for subscription access and restore.</li>
        </ul>
        <p className="mt-4">
          Device-only goals, activities, journal entries, preferences, and anonymous usage data are not stored in your
          account and cannot be erased by this website. Remove them in the App, clear the App's data, or uninstall
          MindShift on each device.
        </p>
      </Block>

      <Block title="Subscriptions are store-managed">
        <p>
          Deleting your MindShift account does not cancel, refund, or change an App Store or Google Play subscription.
          Cancel it separately with the store account that made the purchase.
        </p>
        <div className="flex flex-wrap gap-3 mt-4">
          {helpLinks.map((link) => (
            <a
              key={link.href}
              href={link.href}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-11 inline-flex items-center px-4 py-2 rounded-lg border border-line text-accent-text hover:bg-accent/10 transition-colors duration-200"
            >
              {link.label}
            </a>
          ))}
        </div>
      </Block>

      <Block title="Request deletion without the App">
        <DeleteAccountForm formspreeId={import.meta.env.VITE_FORMSPREE_MINDSHIFT_ID} />
      </Block>

      <p>
        Read the <Link to="/mindshift/privacy" className={textLinkClass}>Privacy Policy</Link> and{' '}
        <Link to="/mindshift/terms" className={textLinkClass}>Terms &amp; Conditions</Link> for the full data and
        account terms.
      </p>
    </>
  )
}
