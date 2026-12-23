const { readdirSync, readFileSync } = require('node:fs')
const { test, expect, entry } = require('./helpers.cjs')

// The landing's second top is in builds made with VITE_TOPS=1 only (src/pages/jobs-top/).
const compared = process.env.VITE_TOPS === '1'
const dist = process.env.TEST_DIST ?? 'dist'

test('a published build holds no second top and no switch', async ({ page }) => {
  test.skip(compared, 'this build is for comparing')
  const files = readdirSync(dist, { recursive: true, encoding: 'utf8' }).filter((file) => /\.(js|css|html)$/.test(file))
  expect(files.length).toBeGreaterThan(2)
  for (const file of files) {
    expect(file).not.toMatch(/jobs|tops/i)
    expect(readFileSync(`${dist}/${file}`, 'utf8'), file).not.toMatch(/top-switch|landing-top|jobs|One new app every week/)
  }
  await page.goto(entry('/?top=jobs'))
  await expect(page.locator('.statement')).toBeVisible()
})

test.describe('the jobs top', () => {
  test.skip(!compared, 'only in a build made with VITE_TOPS=1')
  const line = (page, name) => page.getByRole('radio', { name: new RegExp(`^${name}, `) })
  const open = async (page, path = '/?top=jobs') => {
    await page.clock.setFixedTime(new Date('2026-12-23T12:00:00Z'))
    await page.goto(entry(path))
    await page.evaluate(() => document.fonts.ready)
  }

  test('a press on a line or a tile chooses in place, for the button and the page\'s colour too', async ({ page }) => {
    await open(page)
    await expect(line(page, 'Buszozás')).toBeChecked()
    const accent = () => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--acc'))
    const before = await accent()
    await line(page, 'SplitEasy').click()
    await expect(page.getByRole('link', { name: 'Open app page, SplitEasy' })).toBeVisible()
    expect(await accent()).not.toBe(before)
    await page.locator('.wt span').first().click()
    await expect(line(page, 'MindShift')).toBeChecked()
    await line(page, 'MindShift').press('ArrowDown')
    await expect(line(page, 'SplitEasy')).toBeChecked()
    expect(await page.evaluate(() => scrollY)).toBe(0)
  })

  test('Back from an app opened here returns to the same line', async ({ page }) => {
    await open(page)
    await line(page, 'LexiDash').click()
    await page.getByRole('link', { name: 'Open app page, LexiDash' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'LexiDash' })).toBeAttached()
    await page.getByRole('link', { name: /^Back to/ }).click()
    await expect(line(page, 'LexiDash')).toBeChecked()
  })

  test('the switch in the footer changes the top and the browser remembers it', async ({ page }) => {
    await open(page, '/')
    await expect(page.locator('.statement')).toBeVisible()
    await page.getByRole('radio', { name: 'Jobs' }).click()
    await expect(line(page, 'Buszozás')).toBeInViewport()
    await page.reload()
    await expect(line(page, 'Buszozás')).toBeChecked()
    await page.getByRole('radio', { name: 'Statement' }).click()
    await expect(page.locator('.statement')).toBeInViewport()
    await expect(page.getByRole('slider', { name: 'Week' })).toBeVisible()
  })
})
