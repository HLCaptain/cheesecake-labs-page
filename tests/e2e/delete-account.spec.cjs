const { AxeBuilder } = require('@axe-core/playwright')
const { test, expect, entry } = require('./helpers.cjs')

const path = '/mindshift/delete-account'
const controls = (page) => ({
  email: page.getByLabel('MindShift account email'),
  provider: page.getByLabel('Sign-in provider'),
  confirmation: page.getByRole('checkbox'),
  submit: page.getByRole('button', { name: 'Request permanent deletion' }),
})

for (const from of ['/mindshift', '/mindshift/privacy', '/mindshift/terms']) {
  test(`footer of ${from} links to the deletion page`, async ({ page }) => {
    await page.goto(entry(from))
    await page.getByRole('contentinfo').getByRole('link', { name: 'Delete account' }).click()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Delete your MindShift account')
    await expect(page.getByText(/^Last updated: /)).toHaveCount(0)
  })
}

test('controls are required and submit waits for provider and confirmation', async ({ page }) => {
  await page.goto(entry(path))
  const { email, provider, confirmation, submit } = controls(page)
  for (const control of [email, provider, confirmation]) await expect(control).toHaveAttribute('required', '')
  await expect(submit).toBeDisabled()
  await provider.selectOption('google')
  await confirmation.check()
  await expect(submit).toBeEnabled()
  for (const name of ['Apple subscription help', 'Google Play subscription help', 'Sign in with Apple help']) {
    expect((await page.getByRole('link', { name }).boundingBox()).height).toBeGreaterThanOrEqual(44)
  }
})

for (const theme of ['dark', 'light']) {
  test(`without a form endpoint the request fails visibly (${theme})`, async ({ page }) => {
    await page.addInitScript((value) => window.localStorage.setItem('theme', value), theme)
    await page.goto(entry(path))
    const { email, provider, confirmation, submit } = controls(page)
    await provider.selectOption('apple')
    await confirmation.check()
    await submit.click()
    await expect(page.getByRole('alert')).toHaveText('Enter the email address used for your MindShift account.')
    await expect(email).toBeFocused()
    await page.waitForFunction(() => document.getAnimations().length === 0)
    const { violations } = await new AxeBuilder({ page }).include('form').analyze()
    expect(violations.map((violation) => violation.id)).toEqual([])

    await email.fill('person@example.com')
    await expect(page.getByRole('alert')).toHaveCount(0)
    await submit.click()
    await expect(page.getByRole('alert')).toHaveText('The support request could not be sent. Please try again later or use the in-app deletion flow.')
  })
}

test.describe('with a form endpoint', () => {
  test.use({ baseURL: 'http://127.0.0.1:4174' })

  test('only a valid request is sent, and it carries no user id', async ({ page }) => {
    const sent = []
    await page.route('https://formspree.io/f/**', async (route) => {
      sent.push({ url: route.request().url(), body: route.request().postDataJSON() })
      await route.fulfill({ status: 200, contentType: 'application/json', body: '{}' })
    })
    await page.goto(entry(path))
    const { email, provider, confirmation, submit } = controls(page)

    await email.fill('not-an-email')
    await provider.evaluate((select) => select.append(new Option('GitHub', 'github')))
    await provider.selectOption('github')
    await confirmation.check()
    await submit.click()
    await expect(page.getByRole('alert')).toHaveCount(2)
    expect(sent).toEqual([])

    await email.fill(' person@example.com ')
    await provider.selectOption('google')
    await submit.click()
    await expect(page.getByRole('status')).toContainText('Request sent')
    expect(sent).toEqual([{
      url: 'https://formspree.io/f/e2e-test-form',
      body: {
        requestType: 'MindShift account deletion',
        email: 'person@example.com',
        signInProvider: 'google',
        message: 'Please verify ownership and permanently delete this MindShift account and its account-bound data.',
      },
    }])
  })
})
