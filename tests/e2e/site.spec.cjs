const { readFileSync, readdirSync } = require('node:fs')
const { test, expect, entry, historyMode } = require('./helpers.cjs')

const dist = process.env.TEST_DIST ?? 'dist'
const origin = 'https://cheesecakelabs.dev'
const landing = 'A new app every week.'
const formId = process.env.VITE_FORMSPREE_MINDSHIFT_ID || undefined
const routes = [
  { path: '/apps', title: 'All apps · CheeseCake Labs', heading: 'All apps' },
  { path: '/mindshift', title: 'MindShift · CheeseCake Labs', heading: 'MindShift' },
  { path: '/spliteasy', title: 'SplitEasy · CheeseCake Labs', heading: 'SplitEasy' },
  { path: '/lexidash', title: 'LexiDash · CheeseCake Labs', heading: 'LexiDash' },
  { path: '/buszozas', title: 'Buszozás · CheeseCake Labs', heading: 'Buszozás' },
  { path: '/contact', title: 'Contact · CheeseCake Labs', heading: 'Contact' },
  { path: '/documents', title: 'Documents · CheeseCake Labs', heading: 'Documents' },
  { path: '/mindshift/privacy', title: 'Privacy Policy — MindShift', heading: 'Privacy Policy' },
  { path: '/mindshift/terms', title: 'Terms & Conditions — MindShift', heading: 'Terms & Conditions' },
  { path: '/cheesecake', canonical: '/', title: 'CheeseCake Labs: small apps, one job each', heading: landing },
]
const studio = { path: '/', title: 'CheeseCake Labs: small apps, one job each', heading: landing }

for (const { path, title, heading } of [studio, ...routes]) {
  test(`title, description and heading: ${path}`, async ({ page }) => {
    await page.goto(entry(path))
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(heading)
    await expect(page).toHaveTitle(title)
    await expect(page.locator('meta[property="og:title"]')).toHaveAttribute('content', title)
    await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /\S/)
    const icon = await page.locator('link[rel="icon"]').evaluate((link) => link.href)
    expect((await page.request.get(icon)).ok()).toBe(true)
  })

}

for (const { path, canonical = path, title } of routes) {
  test(`built HTML carries the route's metadata without JavaScript: ${path}`, async ({ request }) => {
    test.skip(!historyMode, 'the hash build serves every route from the root page')
    const escaped = title.replace(/&/g, '&amp;')
    for (const html of [readFileSync(`${dist}${path}.html`, 'utf8'), await (await request.get(path)).text()]) {
      expect(html).toContain(`<title>${escaped}</title>`)
      expect(html).toContain(`<link rel="canonical" href="${origin}${canonical}" />`)
      expect(html).toContain(`<meta property="og:url" content="${origin}${canonical}" />`)
      expect(html).toContain(`<meta property="og:title" content="${escaped}" />`)
      expect(html.match(/<meta name="description" content="[^"]+" \/>/g)).toHaveLength(1)
    }
  })
}

test('sitemap lists every route', () => {
  const sitemap = readFileSync(`${dist}/sitemap.xml`, 'utf8')
  const listed = ['/', ...routes.filter((route) => !route.canonical).map((route) => route.path)]
  for (const path of listed) expect(sitemap).toContain(`<loc>${origin}${path}</loc>`)
  expect(sitemap.match(/<loc>/g)).toHaveLength(listed.length)
})

test('unknown path shows the not-found page', async ({ page }) => {
  await page.goto(entry('/no-such-page'))
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Not found')
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex')
  await page.getByRole('link', { name: 'Back to the apps' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(landing)
  await expect(page.locator('meta[name="robots"]')).toHaveCount(0)
})

for (const { path, sections, other } of [
  { path: '/mindshift/privacy', sections: 13, other: 'Terms & Conditions' },
  { path: '/mindshift/terms', sections: 15, other: 'Privacy Policy' },
]) {
  test(`legal page keeps its numbered sections and links: ${path}`, async ({ page }) => {
    await page.goto(entry(path))
    const headings = page.locator('main article h2')
    await expect(headings).toHaveCount(sections)
    await expect(headings.first()).toHaveText(/^1\. /)
    await expect(headings.last()).toHaveText(new RegExp(`^${sections}\\. `))
    await expect(page.getByText('Last updated', { exact: true })).toBeVisible()
    await expect(page.getByText('March 2026', { exact: true })).toBeVisible()
    await page.getByRole('main').getByRole('link', { name: other, exact: true }).last().click()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(other)
  })
}

const write = async (page) => {
  await page.getByLabel('Your name').fill('Ada')
  await page.getByLabel('Your email').fill('ada@example.com')
  await page.getByLabel('Message').fill('The receipt does not open.')
}

test('the contact form names what is missing, and takes it back once it is right', async ({ page }) => {
  await page.goto(entry('/contact'))
  await page.getByRole('button', { name: 'Send' }).click()
  const email = page.getByLabel('Your email')
  await expect(page.getByLabel('Your name')).toBeFocused()
  await expect(email).toHaveAttribute('aria-invalid', 'true')
  await expect(email).toHaveAccessibleDescription(/Write your email address, so the reply can reach you\./)
  await write(page)
  await email.fill('ada@example')
  await page.getByRole('button', { name: 'Send' }).click()
  await expect(email).toBeFocused()
  await expect(page.getByText('Check the email address.')).toBeVisible()
  await email.fill('ada@example.com')
  await expect(page.getByText('Check the email address.')).toHaveCount(0)
  await expect(email).toHaveAttribute('aria-invalid', 'false')
})

test('without a form ID the contact form says that nothing was sent, and keeps the text', async ({ page }) => {
  test.skip(formId !== undefined, 'this build can send')
  await page.goto(entry('/contact'))
  await write(page)
  await page.getByRole('button', { name: 'Send' }).click()
  await expect(page.getByRole('status')).toContainText('your message was not sent')
  await expect(page.getByLabel('Message')).toHaveValue('The receipt does not open.')
  await expect(page.getByRole('heading', { name: 'Sent' })).toHaveCount(0)
  await expect(page.getByRole('main').getByRole('link', { name: 'GitHub' })).toBeVisible()
})

test('with a form ID the contact form sends, and keeps the text when that fails', async ({ page }) => {
  test.skip(formId === undefined, 'needs a build with VITE_FORMSPREE_MINDSHIFT_ID, and the same value here')
  const sent = []
  let status = 500
  await page.route(`https://formspree.io/f/${formId}`, (route) => {
    sent.push(route.request().postDataJSON())
    return route.fulfill({ status, json: {}, headers: { 'Access-Control-Allow-Origin': '*' } })
  })
  await page.goto(entry('/contact'))
  await write(page)
  await page.getByRole('button', { name: 'Send' }).click()
  await expect(page.getByRole('status')).toContainText('It did not send.')
  await expect(page.getByLabel('Message')).toHaveValue('The receipt does not open.')
  status = 200
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(page.getByText('Thank you, Ada. The reply goes to ada@example.com.')).toBeVisible()
  expect(sent).toEqual(Array(2).fill({ name: 'Ada', email: 'ada@example.com', message: 'The receipt does not open.' }))
  await page.getByRole('button', { name: 'Write another' }).click()
  await expect(page.getByLabel('Your name')).toBeFocused()
  await expect(page.getByLabel('Message')).toHaveValue('')
})

test('every page leads to the documents, and MindShift to its own', async ({ page }) => {
  await page.goto(entry('/'))
  await page.getByRole('contentinfo').getByRole('link', { name: 'Documents' }).click()
  await page.getByRole('main').getByRole('link', { name: 'Terms & Conditions' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Terms & Conditions')
  await page.goto(entry('/mindshift'))
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('MindShift')
  await page.getByRole('main').getByRole('link', { name: 'Privacy Policy' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Privacy Policy')
  await page.getByRole('link', { name: 'Back to MindShift' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('MindShift')
})

test('nothing on the site says that a phone app is out', async ({ page }) => {
  for (const { path } of [studio, ...routes.filter(({ path }) => !/privacy|terms/.test(path))]) {
    await page.goto(entry(path))
    await expect(page.locator('h1').first()).toBeVisible()
    expect(await page.locator('body').innerText()).not.toMatch(/released|out now|available|to be supplied|late\b/i)
    await expect(page.locator('a[href*="play.google"], a[href*="apps.apple"]')).toHaveCount(0)
  }
})

test('the built landing is whole without JavaScript, and is not shown for other addresses', async ({ browser, baseURL }) => {
  test.skip(!historyMode, 'the hash build serves every route from one neutral page')
  const context = await browser.newContext({ javaScriptEnabled: false, baseURL })
  const page = await context.newPage()
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(landing)
  await expect(page.locator('.nm', { hasText: 'Buszozás' })).toBeVisible()
  await expect(page.getByRole('list').getByRole('link', { name: 'SplitEasy' })).toBeVisible()
  await context.close()
  for (const path of ['/mindshift.html', '/mindshift/privacy.html']) expect(readFileSync(dist + path, 'utf8')).not.toContain('id="root" data-page')
})

for (const path of ['/#/mindshift/privacy', '/no-such-page']) {
  test(`the landing never flashes at ${path}`, async ({ page }) => {
    await page.addInitScript(() => {
      new MutationObserver(() => {
        const title = document.querySelector('h1.statement')
        if (title && getComputedStyle(title).visibility === 'visible') window.__flashed = true
      }).observe(document, { childList: true, subtree: true })
    })
    await page.goto(path)
    if (historyMode || path.includes('#')) await expect(page.locator('h1')).not.toHaveText(landing)
    expect(await page.evaluate(() => window.__flashed ?? false)).toBe(!historyMode && !path.includes('#'))
  })
}

test('a published build holds no sketches', () => {
  for (const file of readdirSync(`${dist}/assets`)) {
    expect(file).not.toMatch(/sketch/i)
    if (file.endsWith('.js')) expect(readFileSync(`${dist}/assets/${file}`, 'utf8')).not.toContain('/sketch')
  }
})
