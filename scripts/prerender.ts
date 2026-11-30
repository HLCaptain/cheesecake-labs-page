import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import type { Plugin } from 'vite'
import { routes, siteOrigin, type RouteMeta } from '../src/site'

const escapeAttribute = (value: string) => value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')

/** The built index.html with one route's metadata in its head. Throws if a tag is missing. */
function withRouteMeta(html: string, route: RouteMeta): string {
  const url = siteOrigin + route.path
  const replacements: [RegExp, string][] = [
    [/(<title>)[^<]*(<\/title>)/, route.title],
    [/(<meta name="description" content=")[^"]*(")/, route.description],
    [/(<meta property="og:title" content=")[^"]*(")/, route.title],
    [/(<meta property="og:description" content=")[^"]*(")/, route.ogDescription ?? route.description],
    [/(<meta property="og:url" content=")[^"]*(")/, url],
    [/(<link rel="canonical" href=")[^"]*(")/, url],
    [/(<link rel="icon" type="image\/svg\+xml" href=")[^"]*(")/, `/${route.favicon}`],
  ]
  for (const [pattern, value] of replacements) {
    if (!pattern.test(html)) throw new Error(`prerender: index.html has no match for ${pattern}`)
    html = html.replace(pattern, (_, before, after) => before + escapeAttribute(value) + after)
  }
  // index.html carries the studio's keywords; other pages get their own or none.
  const keywords = route.keywords ? `<meta name="keywords" content="${escapeAttribute(route.keywords)}" />` : ''
  return html.replace(/<meta name="keywords"[^>]*>/, keywords)
}

/**
 * Writes the sitemap and, for the history-routing build, one HTML file per route
 * so crawlers and link previews that run no JavaScript see that route's metadata.
 *
 * Files are `<route>.html`, not `<route>/index.html`: Cloudflare serves the first at
 * `/route` and would redirect the second to `/route/`.
 * shortcut: only the head is prerendered, the body still needs JavaScript; render
 * the React tree here when a crawler must read the page text.
 */
export function prerender(historyRouting: boolean): Plugin {
  let outDir = 'dist'
  return {
    name: 'prerender-route-metadata',
    apply: 'build',
    configResolved(config) {
      outDir = join(config.root, config.build.outDir)
    },
    writeBundle() {
      const urls = ['/', ...routes.map((route) => route.path)].map((path) => `  <url><loc>${siteOrigin}${path}</loc></url>`)
      writeFileSync(
        join(outDir, 'sitemap.xml'),
        `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`,
      )
      // The hash build uses relative asset URLs, which only resolve from the root page.
      if (!historyRouting) return
      const html = readFileSync(join(outDir, 'index.html'), 'utf8')
      for (const route of routes) {
        const file = join(outDir, `${route.path}.html`)
        mkdirSync(dirname(file), { recursive: true })
        writeFileSync(file, withRouteMeta(html, route))
      }
    },
  }
}
