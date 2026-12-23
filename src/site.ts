import { apps, type AppId } from './apps/apps.ts'

/**
 * Every page of the site. This one table feeds the router's known routes, the stage's head,
 * the per-route metadata, the sitemap and the prerendered HTML (scripts/prerender.ts).
 */
export const siteOrigin = 'https://cheesecakelabs.dev'

/** What the stage above the page shows. */
export type View =
  | { stage: 'landing' }
  /** The app's name on its own field, with the way to its neighbours. */
  | { stage: 'app'; app: AppId }
  /** A band of every app's colour behind the page's own head (PageHead); grey where there is no page. */
  | { stage: 'band'; grey?: boolean }
  /** No stage: a document, in its app's tint. */
  | { stage: 'none'; app: AppId }

export interface RouteMeta {
  path: string
  /** What a Back link to this page calls it. */
  name: string
  title: string
  description: string
  view: View
  /** File in public/. */
  favicon: string
  /** The address search engines should keep, when several show the same page. */
  canonical?: string
  /** Render the whole page into the Cloudflare build's HTML, not only its head. */
  body?: boolean
}

const studioIcon = 'icons/studio.svg'
const mindshiftIcon = 'icons/mindshift.svg'

/** The studio's landing. index.html is its page, so it is not one of `routes`. */
export const home: RouteMeta = {
  path: '/',
  name: 'the home page',
  title: 'CheeseCake Labs: small apps, one job each',
  description: 'CheeseCake Labs makes small apps that do one job each. SplitEasy splits the bill, MindShift blocks the apps you choose during the hours you set.',
  view: { stage: 'landing' },
  favicon: studioIcon,
  body: true,
}

export const routes: RouteMeta[] = [
  {
    path: '/apps',
    name: 'All apps',
    title: 'All apps · CheeseCake Labs',
    description: `Every app by CheeseCake Labs: ${apps.map((app) => app.name).join(', ')}.`,
    view: { stage: 'band' },
    favicon: studioIcon,
  },
  ...apps.map((app): RouteMeta => ({
    path: `/${app.id}`,
    name: app.name,
    title: `${app.name} · CheeseCake Labs`,
    description: `${app.name} by CheeseCake Labs. ${app.line}`,
    view: { stage: 'app', app: app.id },
    favicon: `icons/${app.id}.svg`,
  })),
  {
    path: '/contact',
    name: 'Contact',
    title: 'Contact · CheeseCake Labs',
    description: 'How to reach CheeseCake Labs with a question about an app, a fault, or your data.',
    view: { stage: 'band' },
    favicon: studioIcon,
  },
  {
    path: '/documents',
    name: 'Documents',
    title: 'Documents · CheeseCake Labs',
    description: 'The privacy policies and terms of the apps by CheeseCake Labs.',
    view: { stage: 'band' },
    favicon: studioIcon,
  },
  {
    path: '/mindshift/privacy',
    name: 'the privacy policy',
    title: 'Privacy Policy — MindShift',
    description: 'This Privacy Policy explains how we collect, use, and protect your information when you use the MindShift mobile application.',
    view: { stage: 'none', app: 'mindshift' },
    favicon: mindshiftIcon,
  },
  {
    path: '/mindshift/terms',
    name: 'the terms',
    title: 'Terms & Conditions — MindShift',
    description: 'By downloading, installing, or using the MindShift mobile application, you agree to be bound by these Terms and Conditions.',
    view: { stage: 'none', app: 'mindshift' },
    favicon: mindshiftIcon,
  },
  // An old address of the studio. It shows the landing.
  { ...home, path: '/cheesecake', canonical: '/' },
]

export const routeFor = (pathname: string) => [home, ...routes].find((route) => route.path === (pathname.replace(/\/$/, '') || '/'))

export const viewFor = (pathname: string): View => routeFor(pathname)?.view ?? { stage: 'band', grey: true }
