import { Link } from 'react-router-dom'
import type { Section } from '../documents'

export const privacy: Section[] = [
  {
    title: '1. Introduction',
    body: (
      <>
        <p>
          MindShift ("we", "our", or "us") is a digital wellbeing application designed to help you build healthier
          habits through customizable app blocking and personalized activity suggestions. This Privacy Policy
          explains how we collect, use, and protect your information when you use the MindShift mobile application
          (the "App"), available on the{' '}
          <a
            href="https://play.google.com/store"
            target="_blank"
            rel="noopener noreferrer"
            className="tx"
          >
            Google Play Store
          </a>
          .
        </p>
        <p>
          We are committed to protecting your privacy and complying with the General Data Protection Regulation
          (GDPR) and other applicable data protection laws. Please read this policy carefully to understand how
          we handle your data.
        </p>
      </>
    ),
  },
  {
    title: '2. Data Controller',
    body: (
      <>
        <p>
          The data controller responsible for your personal data is the developer of MindShift. For any
          privacy-related inquiries, please use the contact form on our{' '}
          <Link to="/mindshift" className="tx">
            website
          </Link>
          .
        </p>
      </>
    ),
  },
  {
    title: '3. Data We Collect',
    body: (
      <>
        <h3>
          3.1 Locally Stored Data
        </h3>
        <p>
          MindShift stores all your personal preferences, app blocking schedules, activity suggestions, and usage
          data <strong>locally on your device</strong>. This data never
          leaves your device and is not transmitted to our servers or any third parties. This includes:
        </p>
        <ul>
          <li>App blocking configurations and schedules</li>
          <li>Activity preferences and suggestions</li>
          <li>Usage statistics and habit tracking data</li>
          <li>App settings and customization preferences</li>
        </ul>

        <h3>
          3.2 Crash and Debug Analytics
        </h3>
        <p>
          To improve the stability and performance of MindShift, we collect anonymized crash reports and debug
          analytics. This data may include:
        </p>
        <ul>
          <li>Device type and operating system version</li>
          <li>App version and build number</li>
          <li>Crash logs and error stack traces</li>
          <li>General usage patterns (e.g., which features are used most frequently)</li>
        </ul>
        <p>
          This data is collected in an anonymized form and cannot be used to personally identify you. The legal
          basis for this processing under GDPR is our <strong>legitimate interest</strong> (Article
          6(1)(f) GDPR) in maintaining and improving the App.
        </p>

        <h3>
          3.3 Subscription Data (Future)
        </h3>
        <p>
          In the future, MindShift may offer subscription-based features managed through RevenueCat. If
          subscriptions are introduced, RevenueCat may process:
        </p>
        <ul>
          <li>An anonymous user identifier for subscription management</li>
          <li>Purchase history and subscription status</li>
          <li>Transaction receipts (processed through Google Play)</li>
        </ul>
        <p>
          RevenueCat acts as a data processor on our behalf. You can review RevenueCat's privacy policy at{' '}
          <a
            href="https://www.revenuecat.com/privacy/"
            target="_blank"
            rel="noopener noreferrer"
            className="tx"
          >
            revenuecat.com/privacy
          </a>
          . We will update this Privacy Policy before introducing subscription features.
        </p>
      </>
    ),
  },
  {
    title: '4. How We Use Your Data',
    body: (
      <>
        <p>We use the limited data we collect for the following purposes:</p>
        <ul>
          <li>
            <strong>App improvement:</strong> Analyzing crash reports and
            debug analytics to identify and fix bugs, improve performance, and enhance user experience.
          </li>
          <li>
            <strong>Service delivery:</strong> Processing subscription
            purchases and managing access to premium features (when available).
          </li>
        </ul>
      </>
    ),
  },
  {
    title: '5. Data Sharing and Third Parties',
    body: (
      <>
        <p>
          We do not sell, trade, or rent your personal data. We may share limited anonymized data with the
          following third-party services:
        </p>
        <ul>
          <li>
            <strong>Crash and analytics providers:</strong> To receive
            anonymized crash reports and usage analytics for app improvement.
          </li>
          <li>
            <strong>RevenueCat</strong> (future): To manage subscription
            purchases and entitlements.
          </li>
          <li>
            <strong>Google Play:</strong> For app distribution,
            updates, and purchase processing.
          </li>
        </ul>
      </>
    ),
  },
  {
    title: '6. Your Rights Under GDPR',
    body: (
      <>
        <p>
          If you are located in the European Economic Area (EEA), you have the following rights regarding your
          personal data:
        </p>
        <ul>
          <li>
            <strong>Right of access:</strong> You can request a copy of
            the personal data we hold about you.
          </li>
          <li>
            <strong>Right to rectification:</strong> You can request
            correction of inaccurate personal data.
          </li>
          <li>
            <strong>Right to erasure:</strong> You can request deletion of
            your personal data. Since most data is stored locally, you can delete it by clearing the app data or
            uninstalling the App.
          </li>
          <li>
            <strong>Right to restrict processing:</strong> You can request
            that we limit how we use your data.
          </li>
          <li>
            <strong>Right to data portability:</strong> You can request
            your data in a structured, machine-readable format.
          </li>
          <li>
            <strong>Right to object:</strong> You can object to the
            processing of your data based on our legitimate interests.
          </li>
          <li>
            <strong>Right to withdraw consent:</strong> Where processing
            is based on consent, you may withdraw it at any time.
          </li>
        </ul>
        <p>
          To exercise any of these rights, please contact us through the contact form on our website. We will
          respond to your request within 30 days as required by GDPR.
        </p>
        <p>
          You also have the right to lodge a complaint with your local data protection supervisory authority if
          you believe your rights have been violated.
        </p>
      </>
    ),
  },
  {
    title: '7. Data Retention',
    body: (
      <>
        <p>
          Locally stored data remains on your device until you clear the app data or uninstall MindShift.
          Anonymized crash and analytics data is retained only for as long as necessary to fulfill the purposes
          described in this policy, typically no longer than 24 months.
        </p>
      </>
    ),
  },
  {
    title: '8. Data Security',
    body: (
      <>
        <p>
          We take appropriate technical and organizational measures to protect your data. Since most of your data
          is stored locally on your device, it benefits from your device's built-in security features (e.g.,
          device encryption, screen lock). Anonymized analytics data is transmitted using industry-standard
          encryption (TLS/SSL).
        </p>
      </>
    ),
  },
  {
    title: "9. Children's Privacy",
    body: (
      <>
        <p>
          MindShift is not directed at children under the age of 13 (or 16 in certain EEA jurisdictions). We do
          not knowingly collect personal data from children. If you believe a child has provided us with personal
          data, please contact us and we will take steps to delete such information.
        </p>
      </>
    ),
  },
  {
    title: '10. International Data Transfers',
    body: (
      <>
        <p>
          Anonymized crash and analytics data may be processed in countries outside the EEA. Where such transfers
          occur, we ensure appropriate safeguards are in place, such as Standard Contractual Clauses (SCCs)
          approved by the European Commission, to protect your data in accordance with GDPR requirements.
        </p>
      </>
    ),
  },
  {
    title: '11. Google Play Store',
    body: (
      <>
        <p>
          MindShift is distributed through the{' '}
          <a
            href="https://play.google.com/store"
            target="_blank"
            rel="noopener noreferrer"
            className="tx"
          >
            Google Play Store
          </a>
          . By downloading the App, you also agree to Google Play's{' '}
          <a
            href="https://play.google.com/intl/en_us/about/play-terms/"
            target="_blank"
            rel="noopener noreferrer"
            className="tx"
          >
            Terms of Service
          </a>
          . Google may collect certain data as described in{' '}
          <a
            href="https://policies.google.com/privacy"
            target="_blank"
            rel="noopener noreferrer"
            className="tx"
          >
            Google's Privacy Policy
          </a>
          .
        </p>
      </>
    ),
  },
  {
    title: '12. Changes to This Privacy Policy',
    body: (
      <>
        <p>
          We may update this Privacy Policy from time to time to reflect changes in our practices or legal
          requirements. We will notify you of any material changes by updating the "Last updated" date at the top
          of this page. We encourage you to review this policy periodically. Continued use of the App after
          changes constitutes acceptance of the updated policy.
        </p>
      </>
    ),
  },
  {
    title: '13. Contact Us',
    body: (
      <>
        <p>
          If you have any questions or concerns about this Privacy Policy, or if you wish to exercise your GDPR
          rights, please reach out to us through the{' '}
          <Link
            to="/mindshift"
            className="tx"
          >
            contact form
          </Link>{' '}
          on our website.
        </p>
      </>
    ),
  },
]
