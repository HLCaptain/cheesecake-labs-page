const { AxeBuilder } = require('@axe-core/playwright')
const { test, expect, entry } = require('./helpers.cjs')

// With reduced motion nothing drifts, so axe sees a page at rest.
test.use({ reducedMotion: 'reduce' })

const routes = ['/', '/apps', '/mindshift', '/spliteasy', '/lexidash', '/buszozas', '/contact', '/documents', '/mindshift/privacy', '/mindshift/terms', '/no-such-page']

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

test('the menu opens as a dialog, keeps the focus, and gives it back', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'the menu button exists only at phone width')
  await page.goto(entry('/mindshift'))
  const button = page.getByRole('button', { name: 'Menu', exact: true })
  const menu = page.getByRole('dialog', { name: 'Menu' })
  await button.click()
  await expect(menu.getByRole('link', { name: 'Apps' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(menu).toBeHidden()
  await expect(button).toBeFocused()
  await button.click()
  await menu.getByRole('link', { name: 'Contact' }).click()
  await expect(menu).toBeHidden()
  await expect(page.getByRole('heading', { level: 1, name: 'Contact' })).toBeFocused()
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

for (const [width, height] of [[320, 568], [390, 844], [844, 390], [1280, 800]]) {
  test(`no page scrolls sideways at ${width} by ${height}, and the header's controls do not overlap`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    for (const path of routes) {
      await page.goto(entry(path))
      await expect(page.locator('h1').first()).toBeAttached()
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0)
    }
    const boxes = await page.getByRole('banner').locator('> a, > nav a, > .seg, > .mb').evaluateAll((controls) => controls.map((control) => control.getBoundingClientRect()).filter(({ width }) => width).map(({ left, right, height }) => ({ left, right, height })))
    expect(boxes.length).toBeGreaterThan(1)
    boxes.forEach((box, k) => {
      expect(box.height).toBeGreaterThanOrEqual(44)
      if (k) expect(box.left).toBeGreaterThanOrEqual(boxes[k - 1].right)
    })
  })
}

test('theme follows the system until one is pinned', async ({ page, isMobile }) => {
  const theme = page.locator('html')
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.goto(entry('/'))
  await expect(theme).toHaveAttribute('data-theme', 'dark')
  await page.emulateMedia({ colorScheme: 'light' })
  await expect(theme).toHaveAttribute('data-theme', 'light')
  const pin = async (name) => {
    if (isMobile) await page.getByRole('button', { name: 'Menu', exact: true }).click()
    const choice = page.getByRole('radio', { name })
    await choice.click({ force: true })
    await expect(choice).toBeChecked()
    if (isMobile) await page.keyboard.press('Escape')
  }
  await pin('Dark')
  await expect(theme).toHaveAttribute('data-theme', 'dark')
  await page.reload()
  await expect(theme).toHaveAttribute('data-theme', 'dark')
  await pin('System')
  await expect(theme).toHaveAttribute('data-theme', 'light')
})
