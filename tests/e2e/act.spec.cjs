const { test, expect, entry } = require('./helpers.cjs')

// The receipt has left the landing and is on its way to SplitEasy's page.
test.fixme(true, 'no page shows the receipt yet')

// The receipt act, driven by real touch events: a mouse would never show a stolen scroll.
const grip = (page) => page.getByRole('slider', { name: /tear the bill/i })
const again = (page) => page.getByRole('button', { name: 'Tape it back' })
const cents = (text) => [...text.matchAll(/€(\d+)\.(\d\d)/g)].map((m) => Number(m[1]) * 100 + Number(m[2]))

async function finger(page) {
  const client = await page.context().newCDPSession(page)
  const send = (type, x, y) => client.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' || type === 'touchCancel' ? [] : [{ x, y }] })
  return async (points, { cancel = false } = {}) => {
    await send('touchStart', ...points[0])
    for (let i = 1; i < points.length; i++) {
      const [from, to] = [points[i - 1], points[i]]
      const steps = Math.max(1, Math.round(Math.hypot(to[0] - from[0], to[1] - from[1]) / 12))
      for (let s = 1; s <= steps; s++) {
        await send('touchMove', from[0] + ((to[0] - from[0]) * s) / steps, from[1] + ((to[1] - from[1]) * s) / steps)
        await page.waitForTimeout(12)
      }
    }
    await send(cancel ? 'touchCancel' : 'touchEnd')
  }
}

async function open(page) {
  await page.goto(entry('/spliteasy'))
  await expect(page.locator('.act-slot')).toHaveAttribute('data-drawn', 'yes', { timeout: 15_000 })
  await expect(page.locator('.grip')).toHaveAttribute('data-shown', 'true', { timeout: 15_000 })
  // Taking hold stops the act's own performance; wait until the picture has caught up.
  await grip(page).focus()
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('ArrowLeft')
  await page.waitForTimeout(150)
  return grip(page).evaluate((element) => {
    const box = element.getBoundingClientRect()
    return [box.left + box.width / 2, box.top + box.height / 2]
  })
}

test('a straight pull splits the bill fairly, and tape mends it', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch')
  const touch = await finger(page)
  const [x, y] = await open(page)
  await touch([[x, y], [x, 130]])
  await expect(again(page)).toBeEnabled({ timeout: 8000 })
  await expect(page.getByText(/The bill is split/)).toHaveText('The bill is split. You pay €28.50, Ben pays €28.50.')
  await again(page).click()
  await expect(again(page)).toBeDisabled({ timeout: 8000 })
  await expect(grip(page)).toHaveAttribute('aria-valuenow', '1')
})

test('leaning gives whole dishes away, letting go keeps the tear, pulling down heals it', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch')
  const touch = await finger(page)
  const [x, y] = await open(page)
  // Out to the right first, then up past two more dishes.
  const { width, height } = await page.locator('.act-slot').boundingBox()
  await touch([[x, y], [x + width * 0.28, y - height * 0.06], [x + width * 0.28, y - height * 0.34]], { cancel: true })
  await page.waitForTimeout(500)
  const value = await grip(page).getAttribute('aria-valuetext')
  const [you, ben] = cents(value)
  expect(you).toBeGreaterThan(ben)
  await page.waitForTimeout(300)
  expect(await grip(page).getAttribute('aria-valuetext')).toBe(value)
  const at = await grip(page).evaluate((element) => { const box = element.getBoundingClientRect(); return [box.left + 36, box.top + 36] })
  await touch([at, [at[0], at[1] + 200]])
  await expect(grip(page)).toHaveAttribute('aria-valuenow', '1', { timeout: 5000 })
})

test('a vertical swipe on the paper scrolls the page', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch')
  const touch = await finger(page)
  await open(page)
  const slot = await page.locator('.act-slot').boundingBox()
  const before = await grip(page).getAttribute('aria-valuenow')
  await touch([[slot.x + 60, slot.y + slot.height * 0.6], [slot.x + 60, slot.y - 20]])
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(40)
  expect(await grip(page).getAttribute('aria-valuenow')).toBe(before)
})

test('a tap on the grip does the whole job', async ({ page }) => {
  const [x, y] = await open(page)
  await page.mouse.click(x, y)
  await expect(again(page)).toBeEnabled({ timeout: 8000 })
})

test('the keyboard tears, steers, finishes and mends', async ({ page }) => {
  await open(page)
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('ArrowUp')
  await expect(grip(page)).toHaveAttribute('aria-valuenow', '2')
  await page.keyboard.press('End')
  await expect(again(page)).toBeEnabled({ timeout: 8000 })
  await again(page).press('Enter')
  await expect(grip(page)).toBeFocused({ timeout: 8000 })
})

test.describe('reduced motion', () => {
  test.use({ reducedMotion: 'reduce' })
  test('shows the finished act, still', async ({ page }) => {
    await page.goto(entry('/spliteasy'))
    await expect(again(page)).toBeEnabled({ timeout: 15_000 })
    const canvas = page.locator('.backdrop canvas')
    // A headless browser with a graphics card drops its first context after a moment and gives it back a second later.
    await page.waitForTimeout(2000)
    const first = await canvas.screenshot()
    await page.waitForTimeout(500)
    expect(first.equals(await canvas.screenshot())).toBe(true)
  })
})

test('without WebGL the finished receipt is there as text', async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (type, ...rest) { return type.startsWith('webgl') ? null : original.call(this, type, ...rest) }
  })
  await page.goto(entry('/spliteasy'))
  await expect(page.locator('.plain-sum').first()).toBeVisible({ timeout: 15_000 })
  await expect(page.locator('.plain-sum').first()).toHaveText('You€28.50')
})

for (const [width, height] of [[320, 568], [390, 660], [390, 844], [430, 932], [768, 1024], [844, 390], [1280, 800], [1920, 1080], [2560, 1080]]) {
  test(`the opening fits ${width} by ${height}`, async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop-chromium', 'sizes are set here')
    await page.setViewportSize({ width, height })
    await page.goto(entry('/spliteasy'))
    await expect(page.locator('.act-slot')).toHaveAttribute('data-drawn', 'yes', { timeout: 15_000 })
    await page.evaluate(() => document.fonts.ready)
    const found = await page.evaluate(() => {
      const box = (selector) => document.querySelector(selector).getBoundingClientRect()
      const gutter = box('.studio-name').left
      return {
        sideways: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        content: document.documentElement.clientWidth - 2 * gutter,
        lines: ['.statement-one', '.statement-two'].map((line) => {
          const range = document.createRange()
          range.selectNodeContents(document.querySelector(line))
          return range.getBoundingClientRect().width
        }),
        left: [gutter, box('.statement').left + parseFloat(getComputedStyle(document.querySelector('.statement')).paddingLeft)],
        targets: [...document.querySelectorAll('.opening a, .opening button')].map((element) => [element.textContent || element.ariaLabel, element.offsetHeight]),
      }
    })
    expect(found.sideways).toBe(0)
    // Both title lines fill a phone held upright, and never run past the edge anywhere.
    for (const line of found.lines) {
      expect(line).toBeLessThan(found.content * 1.01)
      if (height > width * 1.6) expect(line).toBeGreaterThan(found.content * 0.98)
    }
    expect(Math.abs(found.left[0] - found.left[1])).toBeLessThan(1)
    for (const [name, size] of found.targets) expect(size, name).toBeGreaterThanOrEqual(44)
  })
}
