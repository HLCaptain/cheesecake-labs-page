import { Link } from 'react-router-dom'
import type { Brand } from '../brand'
import Icon from '../components/Icon'
import { floatingOrbs } from '../components/heroScenes'
import { B, G } from './parts'

export const mindshift: Brand = {
  id: 'mindshift',
  name: ['Mind', 'Shift'],
  emoji: '🧠',
  title: 'MindShift — Digital Wellbeing',
  favicon: 'favicon-mindshift.svg',
  nav: [
    { label: 'Features', href: '#ms-features' },
    { label: 'How It Works', href: '#ms-how-it-works' },
    { label: 'Contact', href: '#ms-contact' },
  ],
  footerNav: [
    { label: 'Features', href: '#ms-features' },
    { label: 'How It Works', href: '#ms-how-it-works' },
    { label: 'Why MindShift', href: '#ms-who-its-for' },
    { label: 'Contact', href: '#ms-contact' },
  ],
  cta: 'Get Started',
  crossLink: { to: '/cheesecake', emoji: '🍰', label: 'CheeseCake Labs' },
  blurb: 'A digital wellbeing app that helps people build healthier habits through customizable app blocking and personalized activity suggestions.',
  legalLinks: [
    { to: '/mindshift/privacy', label: 'Privacy Policy' },
    { to: '/mindshift/terms', label: 'Terms & Conditions' },
  ],
  hero: {
    badge: 'Coming Soon — Currently in Prototyping',
    title: <>Your time, <br className="hidden sm:block" /><G>your choice.</G></>,
    text: (
      <>
        🧠 MindShift helps you <B>build a healthier daily routine</B> by blocking distracting apps during set times and
        replacing them with <B>personalized activity suggestions</B> — so you can spend your time on what truly matters.
      </>
    ),
    primary: { label: 'Join the Waitlist', href: '#ms-contact' },
    secondary: { label: 'Explore Features', href: '#ms-features' },
    scene: floatingOrbs,
  },
  features: {
    id: 'ms-features',
    badge: 'Core Features',
    title: <>Tools for a <G>balanced digital life</G></>,
    lead: 'MindShift goes beyond generic screen time trackers by combining customizable app blocking with personalized activity recommendations.',
    cards: [
      {
        icon: (
          <Icon>
            <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
            <path d="M7 11V7a5 5 0 0110 0v4" />
          </Icon>
        ),
        title: 'Customizable App Blocking',
        description: 'Choose exactly which social media apps to block and set specific time ranges — block apps at night to encourage sleep, during study hours for focus, or whenever you want a distraction-free window.',
        tag: 'Core Feature',
      },
      {
        icon: (
          <Icon>
            <path d="M18 8A6 6 0 006 8c0 7-3 9-3 9h18s-3-2-3-9" />
            <path d="M13.73 21a2 2 0 01-3.46 0" />
          </Icon>
        ),
        title: 'Smart Activity Prompts',
        description: 'When you try to open a blocked app, MindShift suggests a scheduled activity instead — giving you a positive, engaging alternative right when you need it most.',
        tag: 'Motivate',
      },
      {
        icon: (
          <Icon>
            <circle cx="12" cy="12" r="10" />
            <polyline points="12 6 12 12 16 14" />
          </Icon>
        ),
        title: 'Scheduled Activity Suggestions',
        description: 'Receive and schedule personalized habit recommendations — like working out from 5–7 PM or reading before bed. MindShift fills your free time with activities that feel rewarding, not empty.',
        tag: 'Engage',
      },
    ],
  },
  steps: {
    id: 'ms-how-it-works',
    badge: 'How It Works',
    title: <>Your path to <G>better habits</G></>,
    lead: 'A simple, guided journey from digital chaos to mindful focus — in just four steps.',
    steps: [
      {
        number: '01',
        title: 'Choose Your Apps',
        description: 'Take control of your screen time',
        detail: 'Select which social media apps you want to block. MindShift lets you customize your blocklist so you only restrict the apps you choose — flexible, precise, and fully in your control.',
      },
      {
        number: '02',
        title: 'Set Blocking Schedules',
        description: 'Block apps when it matters most',
        detail: 'Define specific time ranges for blocking — like nighttime to encourage better sleep, study hours for focus, or whenever you tend to lose track of time. Flexible rules that fit your routine.',
      },
      {
        number: '03',
        title: 'Get Activity Suggestions',
        description: 'Discover something better to do',
        detail: 'Receive personalized activity recommendations you can schedule throughout your day — like working out from 5–7 PM, reading, or picking up a hobby. When you try to open a blocked app, MindShift suggests these activities instead.',
      },
      {
        number: '04',
        title: 'Build Better Habits',
        description: 'Make the shift stick',
        detail: 'Over time, MindShift helps you build a healthier lifestyle by replacing screen time with enjoyable, purposeful activities. Track your progress and see how small changes add up to lasting well-being.',
      },
    ],
  },
  why: {
    id: 'ms-who-its-for',
    badge: 'Our Mission',
    title: <>Why <G>MindShift</G>?</>,
    lead: 'We noticed that many people around us wanted to spend less time on social media but struggled to make it happen. MindShift is our answer to that challenge.',
    cards: [
      {
        icon: (
          <Icon>
            <path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2" />
            <circle cx="12" cy="7" r="4" />
          </Icon>
        ),
        title: 'The Challenge',
        description: 'Many people spend more time on social media than they intend to, leaving less room for the activities they actually enjoy. MindShift is here to help you find that balance.',
      },
      {
        icon: (
          <Icon>
            <circle cx="12" cy="12" r="10" />
            <line x1="15" y1="9" x2="9" y2="15" />
            <line x1="9" y1="9" x2="15" y2="15" />
          </Icon>
        ),
        title: 'Why Alternatives Fall Short',
        description: "Existing tools like screen time trackers or browser blockers tend to fade into the background after a few weeks. They don't enforce real habit changes. MindShift is different — it actively blocks apps and takes action when you open them, keeping you on track.",
      },
    ],
    quote: '"We built MindShift because we believe technology should empower people, not hold them back. Our goal is to help everyone regain control of their time and discover activities that truly feel rewarding."',
    attribution: '— The MindShift Team',
  },
  contact: {
    id: 'ms-contact',
    fieldPrefix: 'ms-',
    badge: 'Get In Touch',
    title: <>Interested in <G>MindShift?</G></>,
    lead: "We're currently in the prototyping phase and would love to hear from you. Whether you want early access, have feedback, or are interested in partnering with us — reach out!",
    bullets: ['Early access for beta testers', 'Customizable app blocking from day one', 'Built by developers, for real users'],
    interests: [
      { value: '', label: 'What are you interested in?' },
      { value: 'early-access', label: 'Early Access / Beta Testing' },
      { value: 'feedback', label: 'Share Feedback or Ideas' },
      { value: 'partnership', label: 'Partnership Opportunity' },
      { value: 'general', label: 'General Inquiry' },
    ],
    formspreeId: import.meta.env.VITE_FORMSPREE_MINDSHIFT_ID,
    descriptionError: 'Tell us a bit about your needs',
    descriptionPlaceholder: 'What are your wellbeing goals? How can we help?',
    successTitle: 'We got your message!',
    note: (
      <>
        No spam — ever. See our{' '}
        <Link to="/mindshift/privacy" className="text-accent-text hover:text-accent-text-hover underline underline-offset-2">
          Privacy Policy
        </Link>
        .
      </>
    ),
  },
}
