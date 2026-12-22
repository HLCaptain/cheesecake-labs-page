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
  /** The address search engines should keep, when several show the same page. */
  canonical?: string
  /** Render the whole page into the Cloudflare build's HTML, not only its head. */
  body?: boolean
}

/** The studio's landing. index.html is its page, so it is not one of `routes`. */
export const home: RouteMeta = {
  path: '/',
  title: 'CheeseCake Labs: small apps, one job each',
  description: 'CheeseCake Labs makes small apps that do one job each. SplitEasy splits the bill, MindShift gives you your time back.',
  favicon: 'favicon.svg',
  body: true,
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
  // An old address of the studio. It shows the landing.
  { ...home, path: '/cheesecake', canonical: '/' },
]

export const routeFor = (pathname: string) => [home, ...routes].find((route) => route.path === (pathname.replace(/\/$/, '') || '/'))
