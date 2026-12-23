import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import react from '@vitejs/plugin-react'
import { createServer, type Plugin } from 'vite'
import { sketches } from './sketches'
import { tops } from './tops'
import { appIndex, apps } from '../src/apps/apps'
import { tintOf } from '../src/palette'
import { home, routes, siteOrigin, type RouteMeta } from '../src/site'

const escapeAttribute = (value: string) => value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')

/** The built index.html with one route's metadata in its head. Throws if a tag is missing. */
function withRouteMeta(html: string, route: RouteMeta): string {
  const url = siteOrigin + (route.canonical ?? route.path)
  const replacements: [RegExp, string][] = [
    [/(<title>)[^<]*(<\/title>)/, route.title],
    [/(<meta name="description" content=")[^"]*(")/, route.description],
    [/(<meta property="og:title" content=")[^"]*(")/, route.title],
    [/(<meta property="og:description" content=")[^"]*(")/, route.description],
    [/(<meta property="og:url" content=")[^"]*(")/, url],
    [/(<link rel="canonical" href=")[^"]*(")/, url],
    [/(<link rel="icon" type="image\/svg\+xml" href=")[^"]*(")/, `/${route.favicon}`],
  ]
  for (const [pattern, value] of replacements) {
    if (!pattern.test(html)) throw new Error(`prerender: index.html has no match for ${pattern}`)
    html = html.replace(pattern, (_, before, after) => before + escapeAttribute(value) + after)
  }
  return html.replace('<html lang="en"', (tag) => tag + tintAttribute(route))
}

/** The page's colours before the script runs: its app's, or on the landing the latest app's. */
function tintAttribute({ view }: RouteMeta) {
  if (view.stage === 'band') return ''
  const tint = tintOf(view.stage === 'landing' ? apps.length - 1 : appIndex(view.app))
  return ` style="${Object.entries(tint).map(([name, value]) => `${name}:${value}`).join(';')}"`
}

const preload = (files: string[], font: string, base: string) => {
  const file = files.find((name) => name.includes(`${font}-`) && name.endsWith('.woff2'))
  if (!file) throw new Error(`prerender: no font file for ${font}`)
  return `\n    <link rel="preload" as="font" type="font/woff2" crossorigin href="${base}${file}" />`
}

/** Renders the pages that asked for it, with the site's own components. */
async function renderBodies(root: string, pages: RouteMeta[]) {
  const server = await createServer({
    root,
    configFile: false,
    logLevel: 'error',
    appType: 'custom',
    server: { middlewareMode: true, hmr: false, ws: false },
    optimizeDeps: { noDiscovery: true },
    define: { 'import.meta.env.VITE_ROUTER_MODE': JSON.stringify('history'), 'import.meta.env.VITE_SKETCHES': 'false' },
    plugins: [react(), sketches(''), tops(false)],
  })
  try {
    const { render } = (await server.ssrLoadModule('/src/prerender-entry.tsx')) as { render: (path: string) => string }
    return new Map(pages.map(({ path }) => [path, render(path)]))
  } finally {
    await server.close()
  }
}

/**
 * Writes the sitemap and, for the history-routing build, one HTML file per route
 * so crawlers and link previews that run no JavaScript see that route's metadata,
 * and the whole landing.
 *
 * Files are `<route>.html`, not `<route>/index.html`: Cloudflare serves the first at
 * `/route` and would redirect the second to `/route/`.
 * The hash build gets no body: every address there is the same file, so a legal
 * page would flash the landing first.
 */
export function prerender(historyRouting: boolean): Plugin {
  let outDir = 'dist'
  let root = '.'
  return {
    name: 'prerender-route-metadata',
    apply: 'build',
    configResolved(config) {
      root = config.root
      outDir = join(config.root, config.build.outDir)
    },
    // The text font starts loading with the page instead of after the styles, so words do not jump.
    transformIndexHtml: {
      order: 'post',
      handler: (html, { bundle }) => html.replace('</title>', () => `</title>${preload(Object.keys(bundle ?? {}), 'lexend-deca-latin-wght', historyRouting ? '/' : './')}`),
    },
    async writeBundle() {
      const pages = [home, ...routes]
      const urls = pages.filter((route) => !route.canonical).map(({ path }) => `  <url><loc>${siteOrigin}${path}</loc></url>`)
      writeFileSync(
        join(outDir, 'sitemap.xml'),
        `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`,
      )
      // The hash build uses relative asset URLs, which only resolve from the root page.
      if (!historyRouting) return
      const shell = readFileSync(join(outDir, 'index.html'), 'utf8')
      const bodies = await renderBodies(root, process.env.VITE_TOPS === '1' ? [] : pages.filter((route) => route.body))
      for (const route of pages) {
        const file = join(outDir, route.path === '/' ? 'index.html' : `${route.path}.html`)
        const body = bodies.get(route.path)
        const html = withRouteMeta(shell, route)
        mkdirSync(dirname(file), { recursive: true })
        writeFileSync(
          file,
          body ? html.replace('<div id="root"></div>', () => `<div id="root" data-page="${route.path}">${body}</div>`) : html,
        )
      }
    },
  }
}
