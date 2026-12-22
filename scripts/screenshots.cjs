// Renders every route and the states a CSS change can hide in, plus a text
// snapshot per route, into review/media/<label>-*.png and review/text/<label>/.
// Usage (after a build, same CF_PAGES as the build): node scripts/screenshots.cjs <label>
const { spawn } = require('node:child_process')
const { mkdirSync, writeFileSync } = require('node:fs')
const { chromium } = require('@playwright/test')

const label = process.argv[2]
if (!label) throw new Error('usage: node scripts/screenshots.cjs <label>')
const port = 4319
const origin = `http://127.0.0.1:${port}`
const entry = (path) => origin + (process.env.CF_PAGES === '1' ? path : '/#' + path)
const sizes = { phone: { width: 390, height: 844 }, desktop: { width: 1280, height: 800 } }
const brands = [
  { name: 'mindshift', path: '/mindshift', contact: '#ms-contact', field: '#ms-' },
  { name: 'cheesecake', path: '/cheesecake', contact: '#contact', field: '#' },
]
const legal = [
  { name: 'privacy', path: '/mindshift/privacy' },
  { name: 'terms', path: '/mindshift/terms' },
  { name: 'delete-account', path: '/mindshift/delete-account' },
]

// Same hero canvas on every run: seeded Math.random, and animation frames run
// only when the script pumps them, after fonts and layout have settled.
const freeze = (theme) => {
  let seed = 42
  Math.random = () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  let queue = []
  window.requestAnimationFrame = (cb) => queue.push(cb)
  window.cancelAnimationFrame = () => {}
  window.__pumpFrames = (count) => {
    for (let i = 0; i < count; i++) {
      const run = queue
      queue = []
      run.forEach((cb) => cb(performance.now()))
    }
    frozen = true
  }
  // A full-page capture can resize the viewport; a late canvas reset would leave it blank.
  let frozen = false
  const NativeResizeObserver = window.ResizeObserver
  window.ResizeObserver = class extends NativeResizeObserver {
    constructor(callback) {
      super((...args) => { if (!frozen) callback(...args) })
    }
  }
  try { window.localStorage.setItem('theme', theme) } catch { /* default theme */ }
}

async function open(browser, theme, size, path) {
  const context = await browser.newContext({ viewport: sizes[size], deviceScaleFactor: 1 })
  const page = await context.newPage()
  // Fonts load; the contact form endpoint and analytics do not.
  await page.route('**/*', (route) => {
    const host = new URL(route.request().url()).host
    return host === `127.0.0.1:${port}` || host.startsWith('fonts.g') ? route.continue() : route.abort()
  })
  await page.addInitScript(freeze, theme)
  await page.goto(entry(path))
  await page.locator('h1').first().waitFor()
  await page.evaluate(() => document.fonts.ready)
  // Second load has Inter cached, so the hero is measured with its final font.
  await page.reload()
  await page.locator('h1').first().waitFor()
  await page.evaluate(() => document.fonts.ready)
  if (!(await page.evaluate(() => document.fonts.check('16px Inter')))) console.warn(`Inter not loaded: ${path}`)
  // Scroll through once so every reveal-on-scroll section has fired.
  const height = await page.evaluate(() => document.documentElement.scrollHeight)
  for (let y = 0; y < height; y += sizes[size].height / 2) {
    await page.evaluate((top) => window.scrollTo({ top, behavior: 'instant' }), y)
    await page.waitForTimeout(60)
  }
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }))
  await page.waitForTimeout(900)
  await page.evaluate(() => window.__pumpFrames(30))
  return page
}

async function main() {
  mkdirSync('review/media', { recursive: true })
  mkdirSync(`review/text/${label}`, { recursive: true })
  const server = spawn('npx', ['vite', 'preview', '--host', '127.0.0.1', '--port', String(port), '--strictPort'], { stdio: 'ignore' })
  const browser = await chromium.launch()
  const shot = (target, name, options = {}) =>
    target.screenshot({ path: `review/media/${label}-${name}.png`, animations: 'disabled', ...options })
  try {
    for (let i = 0; ; i++) {
      if (await fetch(origin).then((r) => r.ok, () => false)) break
      if (i > 50) throw new Error('preview server did not start')
      await new Promise((r) => setTimeout(r, 200))
    }
    for (const theme of ['dark', 'light']) {
      for (const size of ['phone', 'desktop']) {
        for (const { name, path } of [...brands, ...legal]) {
          const page = await open(browser, theme, size, path)
          await shot(page, `${name}-${theme}-${size}`, { fullPage: true })
          if (theme === 'dark') writeFileSync(`review/text/${label}/${name}-${size}.txt`, await page.locator('body').innerText())
          await page.context().close()
        }
      }
      for (const { name, path, contact, field } of brands) {
        // Scrolled nav bar, then the open mobile menu.
        let page = await open(browser, theme, 'desktop', path)
        await page.evaluate(() => window.scrollTo({ top: 600, behavior: 'instant' }))
        await page.waitForTimeout(500)
        await shot(page, `${name}-${theme}-desktop-scrolled`)
        await page.context().close()

        page = await open(browser, theme, 'phone', path)
        await page.getByRole('button', { name: 'Open menu' }).click()
        await page.waitForTimeout(500)
        await shot(page, `${name}-${theme}-phone-menu`)
        await page.context().close()

        // Contact form: validation errors with a focused field, then the failed-send panel.
        page = await open(browser, theme, 'desktop', path)
        const section = page.locator(contact)
        await section.scrollIntoViewIfNeeded()
        await section.getByRole('button', { name: 'Send Message' }).click()
        await page.locator(`${field}name`).focus()
        await page.waitForTimeout(300)
        await shot(section, `${name}-${theme}-form-errors`)
        await page.locator(`${field}name`).fill('Jane Smith')
        await page.locator(`${field}email`).fill('jane@example.com')
        await page.locator(`${field}interest`).selectOption({ index: 1 })
        await page.locator(`${field}description`).fill('A message that is longer than twenty characters.')
        await section.getByRole('button', { name: 'Send Message' }).click()
        await section.getByRole('button', { name: 'Try again' }).waitFor()
        await shot(section, `${name}-${theme}-form-failed`)
        await page.context().close()
      }
    }
  } finally {
    await browser.close()
    server.kill()
  }
}

main().catch((error) => { console.error(error); process.exit(1) })
