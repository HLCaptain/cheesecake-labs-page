const { AxeBuilder } = require('@axe-core/playwright')
const { test, expect, entry } = require('./helpers.cjs')

// Reduced motion shows every section at once, so axe sees the whole page.
test.use({ reducedMotion: 'reduce' })

const routes = ['/', '/mindshift', '/mindshift/privacy', '/mindshift/terms']

for (const path of routes) {
  for (const theme of ['dark', 'light']) {
    test(`axe finds nothing serious: ${path} (${theme})`, async ({ page }) => {
      await page.addInitScript((value) => window.localStorage.setItem('color-scheme', value), theme)
      await page.goto(entry(path))
      await expect(page.locator('h1').first()).toBeVisible()
      // Let entrance transitions finish.
      await page.waitForFunction(() => document.getAnimations().length === 0)
      const axe = new AxeBuilder({ page })
      const { violations } = await axe.analyze()
      const serious = violations
        .filter((violation) => ['serious', 'critical'].includes(violation.impact))
        .map((violation) => `${violation.id}: ${violation.nodes.map((node) => node.target.join(' ')).join(' | ')}`)
      expect(serious).toEqual([])
    })
  }
}

test('closed mobile menu is out of the tab order and opens on demand', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'the menu button exists only at phone width')
  await page.goto(entry('/mindshift'))
  const closedMenu = page.locator('header > div[inert]')
  await expect(closedMenu.getByRole('link', { name: 'How It Works' })).toHaveCount(1)
  await page.getByRole('button', { name: 'Open menu' }).click()
  await expect(closedMenu).toHaveCount(0)
  await expect(page.getByRole('banner').getByRole('link', { name: 'How It Works' })).toBeVisible()
})

test('skip link moves focus to the page heading', async ({ page }) => {
  await page.goto(entry('/mindshift/privacy'))
  await expect(page.locator('h1')).toBeVisible()
  await page.keyboard.press('Tab')
  await expect(page.getByRole('link', { name: 'Skip to content' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.locator('h1')).toBeFocused()
  expect(page.url()).toContain('/mindshift/privacy')
})

test('reduced motion shows all content without waiting for scroll', async ({ page }) => {
  await page.goto(entry('/mindshift'))
  await expect(page.locator('h1')).toBeVisible()
  const hidden = await page.locator('.animate-on-scroll, .hero-fade-up').evaluateAll((els) => els.filter((el) => getComputedStyle(el).opacity !== '1').length)
  expect(hidden).toBe(0)
})

for (const { path, brand } of [{ path: '/mindshift', brand: 'MindShift — Home' }]) {
  test(`${path} keeps mobile header controls reachable without overlap`, async ({ page, isMobile }) => {
    test.skip(!isMobile, 'the menu button exists only at phone width')
    await page.goto(entry(path))
    const boxes = []
    for (const control of [page.getByRole('banner').getByLabel(brand), page.getByRole('button', { name: 'Theme' }), page.getByRole('button', { name: /open menu/i })]) {
      await expect(control).toBeVisible()
      boxes.push(await control.boundingBox())
    }
    const [brandBox, themeBox, menuBox] = boxes
    for (const box of [themeBox, menuBox]) {
      expect(box.width).toBeGreaterThanOrEqual(44)
      expect(box.height).toBeGreaterThanOrEqual(44)
    }
    expect(brandBox.x + brandBox.width).toBeLessThanOrEqual(themeBox.x)
    expect(themeBox.x + themeBox.width).toBeLessThanOrEqual(menuBox.x)
  })
}

test('theme follows the system until one is pinned', async ({ page }) => {
  const theme = page.locator('html')
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.goto(entry('/'))
  await expect(theme).toHaveAttribute('data-theme', 'dark')
  await page.emulateMedia({ colorScheme: 'light' })
  await expect(theme).toHaveAttribute('data-theme', 'light')
  await page.getByRole('button', { name: 'Theme' }).click()
  await page.getByRole('radio', { name: 'Dark' }).check({ force: true })
  await expect(theme).toHaveAttribute('data-theme', 'dark')
  await page.reload()
  await expect(theme).toHaveAttribute('data-theme', 'dark')
  await page.getByRole('button', { name: 'Theme' }).click()
  await page.getByRole('radio', { name: 'System' }).check({ force: true })
  await expect(theme).toHaveAttribute('data-theme', 'light')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('radio')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Theme' })).toBeFocused()
})
