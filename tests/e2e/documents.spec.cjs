const { test, expect, entry, historyMode } = require('./helpers.cjs')

const privacy = '/mindshift/privacy'
const wide = { width: 1280, height: 800 }
const contents = (page) => page.getByRole('navigation', { name: 'On this page' })
const section = (page, title) => page.getByRole('heading', { level: 2, name: title })
const top = (locator) => locator.evaluate((element) => element.getBoundingClientRect().top)
/** Where the page is and which section its address names. */
const place = (page) => {
  const url = new URL(page.url())
  return historyMode ? url.pathname + url.hash : url.hash.slice(1)
}
const allowCopy = (context, baseURL) => context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: baseURL })

for (const [path, title] of [[privacy, '6. Your Rights Under GDPR'], ['/mindshift/terms', '10. Termination']]) {
  test(`a title copies its address on cheesecakelabs.dev: ${path}`, async ({ page, context, baseURL }) => {
    await allowCopy(context, baseURL)
    await page.goto(entry(path))
    const id = title.replace(/^\d+\. /, '').toLowerCase().replaceAll(' ', '-')
    const heading = section(page, title)
    await heading.scrollIntoViewIfNeeded()
    const before = await page.evaluate(() => [scrollY, history.length])
    await heading.hover()
    await heading.getByRole('button', { name: `Copy link to ${title}` }).click()
    await expect(heading.getByRole('button', { name: `Copied link to ${title}` })).toBeVisible()
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(`https://cheesecakelabs.dev${path}#${id}`)
    // The route stays in the address of both builds, and nothing moves.
    expect(place(page)).toBe(`${path}#${id}`)
    expect(await page.evaluate(() => [scrollY, history.length])).toEqual(before)
    await page.reload()
    await expect(page.locator('h1')).toBeVisible()
    expect(place(page)).toBe(`${path}#${id}`)
  })
}

test('without a clipboard the page says where the link is', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', { value: undefined }))
  await page.goto(entry(privacy))
  await section(page, '1. Introduction').getByRole('button').click()
  await expect(page.getByText('The link to this section is in the address bar.')).toBeVisible()
  expect(place(page)).toBe(`${privacy}#introduction`)
})

test('an address with a section opens there, and an unknown section at the top', async ({ page }) => {
  await page.goto(entry(`${privacy}#data-security`))
  const heading = section(page, '8. Data Security')
  await expect(heading).toBeInViewport()
  await expect.poll(() => top(heading)).toBeLessThan(140)
  expect(await top(heading)).toBeGreaterThanOrEqual(56)
  await page.goto('about:blank')
  await page.goto(entry(`${privacy}#no-such-section`))
  await expect(page.getByRole('heading', { level: 1, name: 'Privacy Policy' })).toBeInViewport()
})

test('the link to a section from the old hash address still opens it', async ({ page }) => {
  await page.goto(`/#${privacy}#data-security`)
  await expect(section(page, '8. Data Security')).toBeInViewport()
  expect(place(page)).toBe(`${privacy}#data-security`)
})

test('the contents list follows the reading, and leads to a section', async ({ page }) => {
  await page.setViewportSize(wide)
  await page.goto(entry(privacy))
  const list = contents(page)
  const current = list.locator('a[aria-current]')
  const lineGap = () => list.evaluate((nav) => Math.abs(nav.querySelector('.toc-mark').getBoundingClientRect().top - nav.querySelector('a[aria-current]').getBoundingClientRect().top))
  await expect(list.getByRole('link')).toHaveCount(13)
  await expect(current).toHaveText('1. Introduction')
  await section(page, '4. How We Use Your Data').evaluate((heading) => heading.scrollIntoView())
  await expect(current).toHaveText('4. How We Use Your Data')
  await expect.poll(lineGap).toBeLessThan(1)

  const entries = await page.evaluate(() => history.length)
  for (const title of ['7. Data Retention', '13. Contact Us', '12. Changes to This Privacy Policy']) {
    await list.getByRole('link', { name: title }).click()
    await expect(section(page, title)).toBeFocused()
    await expect(section(page, title)).toBeInViewport()
    await expect(current).toHaveText(title)
    await expect(current).toBeInViewport({ ratio: 1 })
    await expect.poll(lineGap).toBeLessThan(1)
  }
  expect(place(page)).toBe(`${privacy}#changes-to-this-privacy-policy`)
  expect(await page.evaluate(() => history.length)).toBe(entries)
})

test('Back leaves a document in one step, also after its sections were visited', async ({ page }) => {
  await page.setViewportSize(wide)
  await page.goto(entry('/documents'))
  await page.getByRole('main').getByRole('link', { name: 'Privacy Policy' }).click()
  await contents(page).getByRole('link', { name: '9. Children' }).click()
  await page.getByRole('navigation', { name: 'More for MindShift' }).getByRole('link', { name: 'Terms & Conditions' }).click()
  await expect(page.locator('h1')).toHaveText('Terms & Conditions')
  await page.getByRole('link', { name: 'Back to Documents' }).click()
  await expect(page.locator('h1')).toHaveText('Documents')
})

test('the documents page lists what exists, each with its address', async ({ page }) => {
  await page.goto(entry('/documents'))
  const rows = page.locator('.docs li')
  await expect(rows).toHaveCount(2)
  await expect(rows.nth(0)).toContainText('cheesecakelabs.dev/mindshift/privacy')
  await expect(rows.nth(1)).toContainText('cheesecakelabs.dev/mindshift/terms')
})
