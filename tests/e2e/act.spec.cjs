const { test, expect, entry } = require('./helpers.cjs')

// The receipt act on SplitEasy's page, driven by real touch events: a mouse would never show a stolen scroll.
const grip = (page) => page.getByRole('slider', { name: /tear the bill/i })
const again = (page) => page.getByRole('button', { name: 'Tape it back' })
// Without a graphics card, as on GitHub's computers, a frame takes a tenth of a second or more. Same checks, more patience.
const patient = { timeout: 25_000 }
test.beforeEach(() => test.slow())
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

const drawn = (page) => expect(page.locator('.act-slot')).toHaveAttribute('data-drawn', 'yes', patient)
const centre = (page) => grip(page).evaluate((element) => {
  const box = element.getBoundingClientRect()
  return [box.left + box.width / 2, box.top + box.height / 2]
})

/** The page with the receipt as it was printed, and where the grip is. */
async function open(page) {
  await page.goto(entry('/spliteasy'))
  await drawn(page)
  await expect(grip(page)).toHaveAttribute('data-shown', 'true', patient)
  // Taking hold stops the act's own performance; Home heals what it has torn.
  await grip(page).focus()
  await page.keyboard.press('Home')
  await expect(grip(page)).toHaveAttribute('aria-valuenow', '1', patient)
  await page.waitForTimeout(400)
  return centre(page)
}

test('untouched it tears a little by itself, once, and then waits', async ({ page }) => {
  await page.goto(entry('/spliteasy'))
  await drawn(page)
  await page.locator('.act-slot').scrollIntoViewIfNeeded()
  await expect(grip(page)).toHaveAttribute('aria-valuenow', '3', patient)
  let place = [0, 0]
  await expect.poll(async () => {
    const before = place
    place = await centre(page)
    return Math.abs(place[1] - before[1])
  }, { intervals: [300], ...patient }).toBeLessThan(1)
  await page.waitForTimeout(1500)
  await expect(grip(page)).toHaveAttribute('aria-valuenow', '3')
  expect(Math.abs((await centre(page))[1] - place[1])).toBeLessThan(2)
  await expect(again(page)).toBeDisabled()
})

test('a straight pull splits the bill fairly, and tape mends it', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch')
  const touch = await finger(page)
  const [x, y] = await open(page)
  const { y: top } = await page.locator('.act-slot').boundingBox()
  await touch([[x, y], [x, top + 90]])
  await expect(again(page)).toBeEnabled(patient)
  await expect(page.getByText(/The bill is split/)).toHaveText('The bill is split. You pay €28.50, Ben pays €28.50.')
  await again(page).click()
  await expect(again(page)).toBeDisabled(patient)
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
  const at = await centre(page)
  await touch([at, [at[0], at[1] + 200]])
  await expect(grip(page)).toHaveAttribute('aria-valuenow', '1', patient)
})

test('a vertical swipe on the paper scrolls the page', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch')
  const touch = await finger(page)
  await open(page)
  const slot = await page.locator('.act-slot').boundingBox()
  const from = await page.evaluate(() => scrollY)
  const before = await grip(page).getAttribute('aria-valuenow')
  await touch([[slot.x + 60, slot.y + slot.height * 0.6], [slot.x + 60, slot.y - 20]])
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(from + 40)
  expect(await grip(page).getAttribute('aria-valuenow')).toBe(before)
})

test('a tap on the grip does the whole job', async ({ page }) => {
  const [x, y] = await open(page)
  await page.mouse.click(x, y)
  await expect(again(page)).toBeEnabled(patient)
})

test('the keyboard tears, steers, finishes and mends', async ({ page }) => {
  await open(page)
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('ArrowUp')
  await expect(grip(page)).toHaveAttribute('aria-valuenow', '2', patient)
  await page.keyboard.press('End')
  await expect(again(page)).toBeFocused(patient)
  await page.keyboard.press('Enter')
  await expect(grip(page)).toBeFocused(patient)
})

test.describe('reduced motion', () => {
  test.use({ reducedMotion: 'reduce' })
  test('shows the finished act, still', async ({ page }) => {
    await page.goto(entry('/spliteasy'))
    await expect(again(page)).toBeEnabled(patient)
    const canvas = page.locator('.act-air canvas')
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
  await expect(page.locator('.plain-sum').first()).toBeVisible(patient)
  await expect(page.locator('.plain-sum').first()).toHaveText('You€28.50')
})

test('the canvas comes and goes with the page, however fast the visitor leaves', async ({ page }) => {
  await page.goto(entry('/apps'))
  const canvas = page.locator('.act-air canvas')
  const row = page.getByRole('main').getByRole('link', { name: 'SplitEasy' })
  await row.click()
  await drawn(page)
  await expect(canvas).toHaveCount(1)
  await page.goBack()
  await expect(page.getByRole('heading', { level: 1, name: 'All apps' })).toBeVisible()
  await expect(page.locator('.act-slot')).toHaveCount(0)
  await expect(canvas).toHaveCount(0)
  // Away again before the drawing code has started.
  await row.click()
  await expect(page.getByRole('heading', { level: 1, name: 'SplitEasy' })).toBeAttached()
  await page.goBack()
  await page.waitForTimeout(1200)
  await expect(canvas).toHaveCount(0)
  // The name it pulled at is whole again.
  expect(await page.locator('.wo, .w').evaluateAll((words) => words.filter((word) => word.getAttribute('style')).length)).toBe(0)
})

for (const [width, height] of [[320, 568], [390, 660], [390, 844], [430, 932], [768, 1024], [844, 390], [1024, 768], [1280, 800], [1920, 1080], [2560, 1080]]) {
  test(`the receipt hangs from the name, in life size, at ${width} by ${height}`, async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop-chromium', 'sizes are set here')
    await page.setViewportSize({ width, height })
    await page.goto(entry('/spliteasy'))
    await drawn(page)
    const found = await page.evaluate(() => {
      const box = (selector) => {
        const { left, right, top, bottom } = document.querySelector(selector).getBoundingClientRect()
        return { left, right, top, bottom }
      }
      const name = document.querySelector('.ly[data-side="whole"]')
      const letters = name.querySelector('.nm').getBoundingClientRect()
      return {
        sideways: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        screen: document.body.clientWidth,
        baseline: name.getBoundingClientRect().bottom,
        size: parseFloat(getComputedStyle(name.querySelector('.nm')).fontSize),
        letters: { left: letters.left, right: letters.right },
        slot: box('.act-slot'),
        words: ['.lines', '.act', '.vw > .sec .parts'].map(box),
      }
    })
    const { slot, letters } = found
    expect(found.sideways).toBeLessThanOrEqual(0)
    expect(slot.right - slot.left).toBeGreaterThanOrEqual(Math.min(400, found.screen - 36))
    expect(slot.bottom - slot.top).toBeGreaterThanOrEqual(299)
    expect(slot.right).toBeLessThanOrEqual(found.screen)
    // Its upper edge lies between the baseline and the end of the y's tail, and under the letters.
    expect(slot.top).toBeGreaterThanOrEqual(found.baseline - 10)
    expect(slot.top).toBeLessThanOrEqual(found.baseline + 0.23 * found.size + 1)
    expect(Math.min(slot.right, letters.right) - Math.max(slot.left, letters.left)).toBeGreaterThan(40)
    for (const word of found.words) expect(word.left >= slot.right || word.right <= slot.left || word.top >= slot.bottom || word.bottom <= slot.top).toBe(true)
  })
}
