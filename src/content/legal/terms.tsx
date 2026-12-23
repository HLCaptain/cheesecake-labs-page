import { Link } from 'react-router-dom'
import type { Section } from '../documents'

export const terms: Section[] = [
  {
    title: '1. Agreement to Terms',
    body: (
      <>
        <p>
          By downloading, installing, or using the MindShift mobile application (the "App") from the{' '}
          <a
            href="https://play.google.com/store"
            target="_blank"
            rel="noopener noreferrer"
            className="tx"
          >
            Google Play Store
          </a>
          , you agree to be bound by these Terms and Conditions ("Terms"). If you do not agree with any part of
          these Terms, you must not use the App.
        </p>
        <p>
          These Terms constitute a legally binding agreement between you ("User", "you") and the developer of
          MindShift ("we", "our", "us"). We reserve the right to update these Terms at any time. Continued use of
          the App after changes constitutes acceptance of the revised Terms.
        </p>
      </>
    ),
  },
  {
    title: '2. Description of the App',
    body: (
      <>
        <p>
          MindShift is a digital wellbeing application designed to help users build healthier habits by providing:
        </p>
        <ul>
          <li>Customizable app blocking to limit social media and other app usage</li>
          <li>Smart activity prompts as alternatives to blocked apps</li>
          <li>Scheduled activity suggestions based on personal preferences</li>
          <li>Usage tracking and habit-building tools</li>
        </ul>
        <p>
          The App is provided as a tool to assist with digital wellbeing. Results may vary depending on individual
          usage patterns and commitment.
        </p>
      </>
    ),
  },
  {
    title: '3. Eligibility',
    body: (
      <>
        <p>
          You must be at least 13 years old (or 16 in certain EEA jurisdictions) to use MindShift. By using the
          App, you represent and warrant that you meet the minimum age requirement. If you are under the age of
          majority in your jurisdiction, you must have the consent of a parent or legal guardian.
        </p>
      </>
    ),
  },
  {
    title: '4. License and Usage Rights',
    body: (
      <>
        <p>
          We grant you a limited, non-exclusive, non-transferable, revocable license to download and use the App
          on a compatible Android device for your personal, non-commercial use, subject to these Terms.
        </p>
        <p>You agree <strong>not</strong> to:</p>
        <ul>
          <li>Copy, modify, distribute, or create derivative works of the App</li>
          <li>Reverse engineer, decompile, or disassemble the App</li>
          <li>Attempt to extract the source code of the App</li>
          <li>Remove or alter any proprietary notices or labels on the App</li>
          <li>Use the App for any unlawful or unauthorized purpose</li>
          <li>Interfere with or disrupt the integrity or performance of the App</li>
        </ul>
      </>
    ),
  },
  {
    title: '5. User Data and Privacy',
    body: (
      <>
        <p>
          Your use of the App is also governed by our{' '}
          <Link
            to="/mindshift/privacy"
            className="tx"
          >
            Privacy Policy
          </Link>
          , which is incorporated into these Terms by reference. By using the App, you consent to the data
          practices described in the Privacy Policy.
        </p>
        <p>
          All personal data (preferences, schedules, activity suggestions) is stored locally on your device. We
          collect anonymized crash reports and debug analytics to improve the App. Please refer to our Privacy
          Policy for full details.
        </p>
      </>
    ),
  },
  {
    title: '6. Subscriptions and Purchases (Future)',
    body: (
      <>
        <p>
          MindShift may offer premium features through in-app subscriptions in the future. If subscriptions are
          introduced:
        </p>
        <ul>
          <li>
            Subscriptions will be processed through{' '}
            <a
              href="https://play.google.com/store"
              target="_blank"
              rel="noopener noreferrer"
              className="tx"
            >
              Google Play
            </a>{' '}
            and managed via RevenueCat.
          </li>
          <li>
            Payment will be charged to your Google Play account upon confirmation of purchase.
          </li>
          <li>
            Subscriptions will automatically renew unless canceled at least 24 hours before the end of the current
            billing period.
          </li>
          <li>
            You can manage or cancel subscriptions through Google Play Store settings.
          </li>
          <li>
            Refunds are subject to Google Play's refund policies.
          </li>
        </ul>
        <p>
          We will update these Terms before introducing any paid features or subscriptions.
        </p>
      </>
    ),
  },
  {
    title: '7. Intellectual Property',
    body: (
      <>
        <p>
          The App and its original content, features, and functionality are owned by the developer of MindShift
          and are protected by international copyright, trademark, and other intellectual property laws. The
          MindShift name, logo, and all related names, logos, product and service names, designs, and slogans are
          our trademarks or trade dress.
        </p>
      </>
    ),
  },
  {
    title: '8. Disclaimers',
    body: (
      <>
        <p>
          The App is provided on an <strong>"as is"</strong> and{' '}
          <strong>"as available"</strong> basis without warranties of any
          kind, whether express or implied, including but not limited to implied warranties of merchantability,
          fitness for a particular purpose, and non-infringement.
        </p>
        <p>We do not warrant that:</p>
        <ul>
          <li>The App will function uninterrupted, securely, or error-free</li>
          <li>The results obtained from the App will be accurate or reliable</li>
          <li>Any defects in the App will be corrected</li>
          <li>The App will be compatible with all devices or operating system versions</li>
        </ul>
        <p>
          MindShift is not a medical or mental health tool. It is not intended to diagnose, treat, cure, or
          prevent any condition. If you are experiencing mental health difficulties, please seek help from a
          qualified professional.
        </p>
      </>
    ),
  },
  {
    title: '9. Limitation of Liability',
    body: (
      <>
        <p>
          To the fullest extent permitted by applicable law, the developer of MindShift shall not be liable for
          any indirect, incidental, special, consequential, or punitive damages, or any loss of profits, data,
          use, goodwill, or other intangible losses, resulting from:
        </p>
        <ul>
          <li>Your access to, use of, or inability to use the App</li>
          <li>Any unauthorized access to or alteration of your data</li>
          <li>Any third-party content or conduct in connection with the App</li>
          <li>Any loss of data stored on your device</li>
        </ul>
      </>
    ),
  },
  {
    title: '10. Termination',
    body: (
      <>
        <p>
          You may stop using the App at any time by uninstalling it from your device. We may terminate or suspend
          your access to the App at any time, without prior notice, for conduct that we believe violates these
          Terms or is harmful to other users, us, or third parties, or for any other reason at our sole
          discretion.
        </p>
        <p>
          Upon termination, all locally stored data can be removed by clearing the app data or uninstalling the App.
        </p>
      </>
    ),
  },
  {
    title: '11. Google Play Store Terms',
    body: (
      <>
        <p>
          In addition to these Terms, your use of the App is subject to the{' '}
          <a
            href="https://play.google.com/intl/en_us/about/play-terms/"
            target="_blank"
            rel="noopener noreferrer"
            className="tx"
          >
            Google Play Terms of Service
          </a>
          . You acknowledge that Google is not responsible for the App or its content, and Google has no obligation
          to provide maintenance or support services for the App.
        </p>
        <p>
          In the event of a conflict between these Terms and the Google Play Terms of Service, the Google Play
          Terms of Service shall prevail with respect to your use of Google Play.
        </p>
      </>
    ),
  },
  {
    title: '12. Governing Law',
    body: (
      <>
        <p>
          These Terms shall be governed by and construed in accordance with applicable laws. For users in the
          European Economic Area (EEA), nothing in these Terms affects your statutory rights as a consumer under
          the applicable consumer protection laws in your country of residence.
        </p>
      </>
    ),
  },
  {
    title: '13. Severability',
    body: (
      <>
        <p>
          If any provision of these Terms is held to be invalid, illegal, or unenforceable, the remaining
          provisions shall continue in full force and effect. The invalid provision shall be modified to the
          minimum extent necessary to make it valid and enforceable.
        </p>
      </>
    ),
  },
  {
    title: '14. Changes to These Terms',
    body: (
      <>
        <p>
          We reserve the right to modify these Terms at any time. We will notify you of material changes by
          updating the "Last updated" date at the top of this page. Your continued use of the App after changes
          are posted constitutes your acceptance of the revised Terms.
        </p>
      </>
    ),
  },
  {
    title: '15. Contact Us',
    body: (
      <>
        <p>
          If you have any questions about these Terms, please reach out to us through the{' '}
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
