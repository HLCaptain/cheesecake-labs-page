const { test: base, expect } = require('@playwright/test')

const historyMode = process.env.CF_PAGES === '1'
/** URL of a route in the build under test: a path in history mode, a hash otherwise. */
const entry = (path) => (historyMode ? path : '/#' + path)

/** Pages that fail on any uncaught error and never reach another origin. */
const test = base.extend({
  page: async ({ page, baseURL }, use) => {
    const errors = []
    page.on('pageerror', (error) => errors.push(error.message))
    await page.route('**/*', (route) => (new URL(route.request().url()).origin === new URL(baseURL).origin ? route.continue() : route.abort()))
    await use(page)
    expect(errors).toEqual([])
  },
})

module.exports = { test, expect, entry, historyMode }
