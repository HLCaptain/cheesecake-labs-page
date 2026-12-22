/**
 * Every page of the site. This one table feeds the router's known routes, the
 * per-route metadata, the sitemap and the prerendered HTML (scripts/prerender.ts).
 */
export const siteOrigin = 'https://cheesecakelabs.dev'

export interface RouteMeta {
  path: string
  title: string
  description: string
  /** Link-preview text, when it differs from the description. */
  ogDescription?: string
  /** File in public/. */
  favicon: string
  keywords?: string
}

export const routes: RouteMeta[] = [
  {
    path: '/mindshift',
    title: 'MindShift — Digital Wellbeing',
    description: 'A digital wellbeing app that helps people build healthier habits through customizable app blocking and personalized activity suggestions.',
    favicon: 'favicon-mindshift.svg',
  },
  {
    path: '/mindshift/privacy',
    title: 'Privacy Policy — MindShift',
    description: 'This Privacy Policy explains how we collect, use, and protect your information when you use the MindShift mobile application.',
    favicon: 'favicon-mindshift.svg',
  },
  {
    path: '/mindshift/terms',
    title: 'Terms & Conditions — MindShift',
    description: 'By downloading, installing, or using the MindShift mobile application, you agree to be bound by these Terms and Conditions.',
    favicon: 'favicon-mindshift.svg',
  },
  {
    path: '/mindshift/delete-account',
    title: 'Delete Account — MindShift',
    description: 'Request deletion of your MindShift account and learn what is removed, what remains on your device, and how store subscriptions are handled.',
    favicon: 'favicon-mindshift.svg',
  },
  {
    path: '/cheesecake',
    title: 'CheeseCake Labs — Next-Gen AI Development',
    description: 'CheeseCake Labs — AI-powered outsourcing for enterprise frontend and app development. Ship beautiful products faster with our AI agents and elite developers.',
    ogDescription: 'Accelerate your product development with AI agents and elite human developers.',
    favicon: 'favicon.svg',
    keywords: 'AI development, enterprise software, frontend development, outsourcing, React, mobile apps',
  },
]
