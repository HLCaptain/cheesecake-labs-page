const { readFileSync } = require('node:fs')
const { test, expect, entry, historyMode } = require('./helpers.cjs')

const origin = 'https://cheesecakelabs.dev'
const routes = [
  { path: '/mindshift', title: 'MindShift — Digital Wellbeing', heading: 'Your time, your choice.' },
  { path: '/mindshift/privacy', title: 'Privacy Policy — MindShift', heading: 'Privacy Policy' },
  { path: '/mindshift/terms', title: 'Terms & Conditions — MindShift', heading: 'Terms & Conditions' },
  { path: '/mindshift/delete-account', title: 'Delete Account — MindShift', heading: 'Delete your MindShift account' },
  { path: '/cheesecake', title: 'CheeseCake Labs — Next-Gen AI Development', heading: 'Where AI meets thoughtful design.' },
]

for (const { path, title, heading } of routes) {
  test(`title, description and heading: ${path}`, async ({ page }) => {
    await page.goto(entry(path))
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(heading)
    await expect(page).toHaveTitle(title)
    await expect(page.locator('meta[property="og:title"]')).toHaveAttribute('content', title)
    await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /\S/)
    const icon = await page.locator('link[rel="icon"]').evaluate((link) => link.href)
    expect((await page.request.get(icon)).ok()).toBe(true)
  })

  test(`built HTML carries the route's metadata without JavaScript: ${path}`, async ({ request }) => {
    test.skip(!historyMode, 'the hash build serves every route from the root page')
    const escaped = title.replace(/&/g, '&amp;')
    for (const html of [readFileSync(`dist${path}.html`, 'utf8'), await (await request.get(path)).text()]) {
      expect(html).toContain(`<title>${escaped}</title>`)
      expect(html).toContain(`<link rel="canonical" href="${origin}${path}" />`)
      expect(html).toContain(`<meta property="og:url" content="${origin}${path}" />`)
      expect(html).toContain(`<meta property="og:title" content="${escaped}" />`)
      expect(html.match(/<meta name="description" content="[^"]+" \/>/g)).toHaveLength(1)
    }
  })
}

test('sitemap lists every route', () => {
  const sitemap = readFileSync('dist/sitemap.xml', 'utf8')
  for (const path of ['/', ...routes.map((route) => route.path)]) expect(sitemap).toContain(`<loc>${origin}${path}</loc>`)
  expect(sitemap.match(/<loc>/g)).toHaveLength(routes.length + 1)
})

test('unknown path shows the not-found page', async ({ page }) => {
  await page.goto(entry('/no-such-page'))
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Page not found')
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex')
  await page.getByRole('link', { name: 'Back to MindShift' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Your time, your choice.')
  await expect(page.locator('meta[name="robots"]')).toHaveCount(0)
})

// Content smoke tests: each page still has its sections, its form and its links.
for (const { path, sections, crossLink } of [
  { path: '/mindshift', sections: ['#ms-features', '#ms-how-it-works', '#ms-who-its-for', '#ms-contact'], crossLink: 'CheeseCake Labs' },
  { path: '/cheesecake', sections: ['#features', '#how-it-works', '#why-us', '#contact'], crossLink: 'MindShift' },
]) {
  test(`brand page has its sections, form and footer: ${path}`, async ({ page }) => {
    await page.goto(entry(path))
    for (const id of sections) await expect(page.locator(`${id} h2`)).toBeVisible()
    await expect(page.locator(`${sections[0]} article`)).toHaveCount(3)
    await expect(page.locator(`${sections[1]} h3`)).toHaveCount(4)

    const form = page.getByRole('form', { name: 'Contact form' })
    for (const label of ['Name', 'Email', 'What are you interested in?', 'Tell us more']) await expect(form.getByLabel(label)).toBeVisible()
    await form.getByRole('button', { name: 'Send Message' }).click()
    await expect(form.getByRole('alert')).toHaveCount(4)

    const footer = page.getByRole('contentinfo')
    await expect(footer.getByRole('link', { name: crossLink, exact: true })).toBeVisible()
    await expect(footer.getByText(`© ${new Date().getFullYear()}`)).toBeVisible()
  })
}

test('contact form reports a failed send when no form endpoint is configured', async ({ page }) => {
  await page.goto(entry('/mindshift'))
  const form = page.getByRole('form', { name: 'Contact form' })
  await form.getByLabel('Name').fill('Jane Smith')
  await form.getByLabel('Email').fill('jane@example.com')
  await form.getByLabel('What are you interested in?').selectOption({ index: 1 })
  await form.getByLabel('Tell us more').fill('A message that is longer than twenty characters.')
  await form.getByRole('button', { name: 'Send Message' }).click()
  await expect(page.getByRole('heading', { name: 'Something went wrong' })).toBeVisible()
})

for (const { path, sections, other } of [
  { path: '/mindshift/privacy', sections: 13, other: 'Terms & Conditions' },
  { path: '/mindshift/terms', sections: 15, other: 'Privacy Policy' },
]) {
  test(`legal page keeps its numbered sections and links: ${path}`, async ({ page }) => {
    await page.goto(entry(path))
    const headings = page.locator('main h2')
    await expect(headings).toHaveCount(sections)
    await expect(headings.first()).toHaveText(/^1\. /)
    await expect(headings.last()).toHaveText(new RegExp(`^${sections}\\. `))
    await expect(page.getByText(/^Last updated: /)).toBeVisible()
    await page.getByRole('contentinfo').getByRole('link', { name: other }).click()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(other)
  })
}

test('footer links reach both legal pages from the MindShift page', async ({ page }) => {
  await page.goto(entry('/mindshift'))
  await page.getByRole('contentinfo').getByRole('link', { name: 'Privacy Policy' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Privacy Policy')
  await page.getByRole('link', { name: 'Back to MindShift' }).first().click()
  await page.getByRole('contentinfo').getByRole('link', { name: 'Terms & Conditions' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Terms & Conditions')
})
