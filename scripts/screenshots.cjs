// Renders every page in both themes on a phone and a desktop, and the phone's menu, into
// review/media/<label>-*.png. Usage (after a build, same CF_PAGES as the build): node scripts/screenshots.cjs <label>
const { spawn } = require('node:child_process')
const { mkdirSync } = require('node:fs')
const { chromium } = require('@playwright/test')

const label = process.argv[2]
if (!label) throw new Error('usage: node scripts/screenshots.cjs <label>')
const port = 4319
const origin = `http://127.0.0.1:${port}`
const entry = (path) => origin + (process.env.CF_PAGES === '1' ? path : '/#' + path)
const sizes = { phone: { width: 390, height: 844 }, desktop: { width: 1280, height: 800 } }
const paths = ['/', '/apps', '/mindshift', '/spliteasy', '/lexidash', '/buszozas', '/contact', '/documents', '/mindshift/privacy', '/mindshift/terms', '/no-such-page']
const nameOf = (path) => path.slice(1).replace(/\//g, '-') || 'landing'

async function main() {
  mkdirSync('review/media', { recursive: true })
  const server = spawn('node_modules/.bin/vite', ['preview', '--host', '127.0.0.1', '--port', String(port), '--strictPort', '--bypass-lock'], { stdio: 'ignore' })
  const browser = await chromium.launch()
  try {
    for (let i = 0; ; i++) {
      if (await fetch(origin).then((response) => response.ok, () => false)) break
      if (i > 50) throw new Error('preview server did not start')
      await new Promise((resolve) => setTimeout(resolve, 200))
    }
    for (const colorScheme of ['light', 'dark']) {
      for (const [size, viewport] of Object.entries(sizes)) {
        // With reduced motion the fields stand still, so two runs give the same picture.
        const context = await browser.newContext({ viewport, colorScheme, reducedMotion: 'reduce' })
        const page = await context.newPage()
        await page.clock.setFixedTime(new Date('2026-12-23T12:00:00Z'))
        const shot = (name, options) => page.screenshot({ path: `review/media/${label}-${name}-${colorScheme}-${size}.png`, ...options })
        for (const path of paths) {
          await page.goto(entry(path))
          await page.reload() // a new hash alone would not load the page again
          await page.locator('h1').first().waitFor({ state: 'attached' })
          await page.evaluate(() => document.fonts.ready)
          await page.waitForTimeout(300)
          await shot(nameOf(path), { fullPage: true })
        }
        if (size === 'phone') {
          await page.getByRole('button', { name: 'Menu', exact: true }).click()
          await page.waitForTimeout(300)
          await shot('menu')
        }
        await context.close()
      }
    }
  } finally {
    await browser.close()
    server.kill()
  }
}

main().catch((error) => { console.error(error); process.exit(1) })
