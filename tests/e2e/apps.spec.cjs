const { test, expect, entry } = require('./helpers.cjs')

const main = (page) => page.getByRole('main')
const title = (page, name) => expect(page.getByRole('heading', { level: 1, name })).toBeAttached()
const names = (page) => page.locator('.al .n').allTextContents()

const pages = [
  { path: '/mindshift', name: 'MindShift', before: 'All apps', after: 'SplitEasy' },
  { path: '/spliteasy', name: 'SplitEasy', before: 'MindShift', after: 'LexiDash' },
  { path: '/lexidash', name: 'LexiDash', before: 'SplitEasy', after: 'Buszozás' },
  { path: '/buszozas', name: 'Buszozás', before: 'LexiDash', after: 'All apps' },
]

test('all apps by month, in the order the visitor chose, also after Back', async ({ page }) => {
  await page.goto(entry('/apps'))
  await expect(page.locator('.gh')).toHaveText(['December 2026 1 app', 'November 2026 3 apps'])
  expect(await names(page)).toEqual(['Buszozás', 'LexiDash', 'SplitEasy', 'MindShift'])
  await page.getByRole('button', { name: 'Order: newest first. Switch to oldest first' }).click()
  await expect(page.getByRole('button', { name: 'Order: oldest first. Switch to newest first' })).toBeFocused()
  await expect(page.locator('.gh')).toHaveText(['November 2026 3 apps', 'December 2026 1 app'])
  expect(await names(page)).toEqual(['MindShift', 'SplitEasy', 'LexiDash', 'Buszozás'])
  await main(page).getByRole('link', { name: 'LexiDash' }).click()
  await title(page, 'LexiDash')
  await page.getByRole('link', { name: 'Back to All apps' }).click()
  await title(page, 'All apps')
  expect(await names(page)).toEqual(['MindShift', 'SplitEasy', 'LexiDash', 'Buszozás'])
  await expect(main(page).getByRole('link', { name: 'LexiDash' })).toBeFocused()
})

for (const { path, name, before, after } of pages) {
  test(`${name}: what it does, its documents and its neighbours`, async ({ page }) => {
    await page.goto(entry(path))
    await title(page, name)
    await expect(page.locator('.parts > li')).toHaveCount(3)
    await expect(main(page).getByText('Coming to Google Play and the App Store.')).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Documents' })).toHaveCount(name === 'MindShift' ? 1 : 0)
    const neighbours = page.getByRole('navigation', { name: 'Previous and next app' }).getByRole('link')
    await expect(neighbours).toHaveText([`Previous app${before}`, `Next app${after}`])
    await neighbours.last().click()
    await title(page, after)
    await expect.poll(() => page.evaluate(() => scrollY)).toBe(0)
  })
}

test('each panel works', async ({ page }) => {
  await page.goto(entry('/mindshift'))
  const panel = page.getByRole('group', { name: /main screen/ })
  const news = panel.getByRole('switch', { name: 'Block news' })
  await expect(news).not.toBeChecked()
  await news.click()
  await expect(news).toBeChecked()
  await panel.getByRole('button', { name: 'Take a 5-minute break' }).click()
  await expect(panel).toContainText('Then the block comes back')
  await panel.getByRole('button', { name: 'End the break' }).click()
  await expect(panel).toContainText('Until 17:00')
  await page.goto(entry('/buszozas'))
  const guess = page.getByRole('radio', { name: 'The same' })
  await guess.check()
  await expect(guess).toBeChecked()
  await expect(page.getByRole('radio', { name: 'Higher' })).not.toBeChecked()
})

for (const [width, height] of [[1024, 768], [1280, 800], [1920, 1080]]) {
  test(`the page keeps clear of the panel, and the arrows keep their place from app to app, at ${width} by ${height}`, async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop-chromium', 'sizes are set here')
    await page.setViewportSize({ width, height })
    await page.goto(entry('/mindshift'))
    const next = page.locator('.meta a').last()
    const place = await next.boundingBox()
    for (const { name } of pages) {
      await title(page, name)
      await expect(page.locator('.stage')).toHaveCSS('visibility', 'visible')
      await page.waitForFunction(() => !document.querySelector('.act').getAnimations().length)
      const clear = await page.evaluate(() => {
        const panel = [...document.querySelectorAll('.ui, .hang')].find((place) => place.hasChildNodes()).getBoundingClientRect()
        return [...document.querySelectorAll('.lines, .act, .soon, .vw > .sec .parts, .vw > .sec:not(:first-child)')].every((part) => {
          const box = part.getBoundingClientRect()
          return box.right <= panel.left || box.top >= panel.bottom || box.bottom <= panel.top
        })
      })
      expect(clear, name).toBe(true)
      const now = await next.boundingBox()
      expect(Math.abs(now.x - place.x), name).toBeLessThan(1)
      expect(Math.abs(now.y - place.y), name).toBeLessThan(1)
      if (name !== 'Buszozás') await next.click()
    }
  })
}
