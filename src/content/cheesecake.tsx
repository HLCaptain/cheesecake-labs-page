import type { Brand } from '../brand'
import Icon from '../components/Icon'
import { dotGrid } from '../components/heroScenes'
import { B, G } from './parts'

const bolt = <Icon><path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z" /></Icon>
const eye = (
  <Icon>
    <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7z" />
    <circle cx="12" cy="12" r="3" />
  </Icon>
)

export const cheesecake: Brand = {
  id: 'cheesecake',
  name: ['CheeseCake ', 'Labs'],
  emoji: '🍰',
  title: 'CheeseCake Labs — Next-Gen AI Development',
  favicon: 'favicon.svg',
  nav: [
    { label: 'Features', href: '#features' },
    { label: 'How It Works', href: '#how-it-works' },
    { label: 'Contact', href: '#contact' },
  ],
  footerNav: [
    { label: 'Features', href: '#features' },
    { label: 'How It Works', href: '#how-it-works' },
    { label: 'Our Philosophy', href: '#why-us' },
    { label: 'Contact', href: '#contact' },
  ],
  cta: 'Get in Touch',
  crossLink: { to: '/mindshift', emoji: '🧠', label: 'MindShift' },
  blurb: 'An AI-powered development studio combining intelligent agents with human craft to build interfaces people love.',
  legalLinks: [],
  hero: {
    badge: 'AI-Powered Development Studio',
    title: <>Where AI meets <br className="hidden sm:block" /><G>thoughtful design.</G></>,
    text: (
      <>
        🍰 CheeseCake Labs pairs <B>AI agents</B> with <B>senior human developers</B> to craft polished frontends and
        apps — with an obsessive eye for detail. We also help teams design efficient AI workflows that actually ship.
      </>
    ),
    primary: { label: 'Start a Conversation', href: '#contact' },
    secondary: { label: 'See Our Approach', href: '#why-us' },
    scene: dotGrid,
  },
  features: {
    id: 'features',
    badge: 'What We Do',
    title: <>Built for teams that value <G>craft and momentum</G></>,
    lead: 'We combine AI tooling with experienced developers to help teams ship quality frontend products with steady progress.',
    cards: [
      {
        icon: bolt,
        title: 'Accelerated Development',
        description: 'AI agents handle scaffolding, boilerplate, and research while senior developers focus on architecture and product decisions. Move faster without cutting corners.',
        tag: 'Fast Start',
      },
      {
        icon: eye,
        title: 'Attention to Detail',
        description: 'Thoughtful implementation with careful UX craft. We tune interactions, spacing, and states so products feel polished and reliable in daily use.',
        tag: 'Polished UX',
      },
      {
        icon: (
          <Icon>
            <circle cx="12" cy="12" r="3" />
            <path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 010 2.83 2 2 0 01-2.83 0l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83-2.83l.06-.06A1.65 1.65 0 004.68 15a1.65 1.65 0 00-1.51-1H3a2 2 0 010-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 012.83-2.83l.06.06A1.65 1.65 0 009 4.68a1.65 1.65 0 001-1.51V3a2 2 0 014 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 2.83l-.06.06A1.65 1.65 0 0019.4 9a1.65 1.65 0 001.51 1H21a2 2 0 010 4h-.09a1.65 1.65 0 00-1.51 1z" />
          </Icon>
        ),
        title: 'AI Workflow Consulting',
        description: 'Beyond building products, we help teams design and implement efficient AI workflows — from choosing the right tools to optimizing development pipelines.',
        tag: 'Optimize',
      },
    ],
  },
  steps: {
    id: 'how-it-works',
    badge: 'Process',
    title: <>How it <G>works</G></>,
    lead: 'A straightforward process designed to get from first conversation to first deploy with clarity at every step.',
    steps: [
      {
        number: '01',
        title: 'Discovery',
        description: 'Deep dive into your product',
        detail: 'We analyze your product requirements, technical stack, user needs, and business goals. A thorough discovery sprint ensures we align on vision and constraints before writing a single line of code.',
      },
      {
        number: '02',
        title: 'AI-Augmented Planning',
        description: 'Plan with practical speed',
        detail: 'Our AI agents accelerate architecture design, component planning, and technical documentation. What typically takes weeks of back-and-forth is condensed into days of precise, actionable roadmaps.',
      },
      {
        number: '03',
        title: 'Expert Development',
        description: 'Experienced developers, thoughtful delivery',
        detail: 'Senior human developers execute the build with care — pixel-perfect UI, clean architecture, and thorough code reviews. AI handles repetitive tasks so your team can focus on what makes the product unique.',
      },
      {
        number: '04',
        title: 'Deliver & Optimize',
        description: 'Ship, measure, improve',
        detail: "Regular releases with quality checks and staging previews keep stakeholders aligned. We can also help your team adopt better AI workflows and tooling to maintain momentum long after we're done.",
      },
    ],
  },
  why: {
    id: 'why-us',
    badge: 'Our Philosophy',
    title: <>Why <G>CheeseCake Labs?</G></>,
    lead: "We're building something new — a studio where AI and human craft come together to create interfaces people genuinely enjoy using.",
    cards: [
      {
        icon: (
          <Icon>
            <path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2" />
            <circle cx="9" cy="7" r="4" />
            <path d="M23 21v-2a4 4 0 00-3-3.87M16 3.13a4 4 0 010 7.75" />
          </Icon>
        ),
        title: 'Human + AI Collaboration',
        description: "We don't replace developers with AI — we amplify them. Our AI agents handle the tedious parts while senior humans make the creative decisions that matter.",
      },
      {
        icon: eye,
        title: 'Obsessed with Detail',
        description: 'Every interaction, every pixel, every state. We believe great products are built in the margins — the small touches that make users feel cared for.',
      },
      {
        icon: bolt,
        title: 'Startup Agility, Studio Quality',
        description: "We're a small, focused team that moves fast without sacrificing craft. No layers of management — just direct collaboration and honest communication.",
      },
    ],
    quote: '"We started CheeseCake Labs because we believe the best products come from combining AI\'s speed with human intuition. We\'re not the biggest studio — we\'re the one that cares the most about getting the details right."',
    attribution: '— The CheeseCake Labs Team',
  },
  contact: {
    id: 'contact',
    fieldPrefix: '',
    badge: "Let's Talk",
    title: <>Curious? <G>Let's chat.</G></>,
    lead: "We're an early-stage studio eager to prove ourselves. Tell us what you're working on and we'll share how we might help — no pressure, no sales pitch.",
    bullets: ['Quick response time', 'Free initial consultation', 'NDA available upon request'],
    interests: [
      { value: '', label: 'What are you interested in?' },
      { value: 'app-development', label: 'App Development' },
      { value: 'ai-consulting', label: 'AI Workflow Consulting' },
      { value: 'general', label: 'General Inquiry' },
    ],
    formspreeId: import.meta.env.VITE_FORMSPREE_CHEESECAKE_ID,
    descriptionError: 'Tell us a bit about your project',
    descriptionPlaceholder: 'What are you building? What challenges are you facing?',
    successTitle: 'Message sent!',
    note: 'No spam — ever.',
  },
}
