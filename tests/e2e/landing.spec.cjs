const { test, expect, entry } = require('./helpers.cjs')

// The dial, driven by a real mouse and real touches. The clock is fixed: the current week has no app yet, and the week before it had none.
const today = new Date('2026-12-23T12:00:00Z')
const dial = (page) => page.getByRole('slider', { name: 'Week' })
const status = (page) => page.locator('.wd.on')
/** The names on screen: one at rest, two in a turn. */
const names = (page) => page.locator('.ly').evaluateAll((all) => all.filter((name) => getComputedStyle(name).visibility === 'visible').map((name) => name.querySelector('.one').textContent))
const shows = (page, name) => expect.poll(() => names(page)).toEqual([name])
const middle = async (locator) => {
  const box = await locator.boundingBox()
  return [box.x + box.width / 2, box.y + box.height / 2]
}
const week = (page, stop) => page.locator(`.st[data-stop="${stop}"] b`)

async function open(page, path = '/') {
  await page.clock.setFixedTime(today)
  await page.goto(entry(path))
  await page.evaluate(() => document.fonts.ready)
  await expect(page.locator('.stage')).not.toHaveAttribute('data-waiting')
}

async function pull(page, [x, y], dx, { release = true } = {}) {
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + dx, y, { steps: 12 })
  if (release) await page.mouse.up()
}

/** A place on the stage beside the names, over nothing that can be pressed. */
const besideTheName = async (page) => {
  const box = await page.locator('.hero').first().evaluate((hero) => {
    const name = [...hero.querySelectorAll('.ly')].find((each) => getComputedStyle(each).visibility === 'visible').querySelector('.nm').getBoundingClientRect()
    return { x: name.right + 30, y: name.top + name.height / 2 }
  })
  return [box.x, box.y]
}

test('the ruler starts on the latest app and holds a quiet week and the one in development', async ({ page }) => {
  await open(page)
  await shows(page, 'Buszozás')
  await expect(status(page)).toHaveText('Week 04 · 7 Dec')
  await expect(page.locator('.quiet')).toHaveText(['05'])
  await expect(page.locator('.st.now small')).toHaveText('06')
  await week(page, 4).click()
  await shows(page, 'Week 06')
  await expect(status(page)).toHaveText('This week · 21 to 27 Dec')
  await expect(page.getByRole('link', { name: /Open app page/ })).toBeHidden()
  await expect(page.getByRole('button', { name: 'Next app' })).toHaveAttribute('aria-disabled', 'true')
})

test('a press on a week goes there, and the page takes its app\'s colour', async ({ page }) => {
  await open(page)
  const accent = () => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--acc'))
  const before = await accent()
  await week(page, 1).click()
  await shows(page, 'SplitEasy')
  await expect(page.getByRole('link', { name: 'Open app page, SplitEasy' })).toHaveAttribute('href', /\/spliteasy$/)
  expect(await accent()).not.toBe(before)
})

test('the names follow the mouse, can be held half-way and go back', async ({ page }) => {
  await open(page)
  const from = await besideTheName(page)
  await pull(page, from, 90, { release: false })
  expect(await names(page)).toEqual(['LexiDash', 'Buszozás'])
  await page.mouse.move(from[0], from[1], { steps: 6 })
  await page.waitForTimeout(150)
  await page.mouse.up()
  await shows(page, 'Buszozás')
  await pull(page, from, 150)
  await shows(page, 'LexiDash')
})

test('a drag along the ruler passes several weeks', async ({ page }) => {
  await open(page)
  const [x1] = await middle(week(page, 1))
  const [x3, y] = await middle(week(page, 3))
  await pull(page, [x1, y], x3 - x1, { release: false })
  await page.waitForTimeout(150)
  await page.mouse.up()
  await shows(page, 'SplitEasy')
})

test('keys turn the dial, on the ruler and on the page', async ({ page }) => {
  await open(page)
  await dial(page).focus()
  for (const [key, name] of [['Home', 'MindShift'], ['ArrowRight', 'SplitEasy'], ['PageUp', 'LexiDash'], ['End', 'Week 06'], ['ArrowLeft', 'Buszozás']]) {
    await page.keyboard.press(key)
    await shows(page, name)
  }
  await expect(dial(page)).toHaveAttribute('aria-valuetext', 'Week 04, Buszozás')
  await page.evaluate(() => document.activeElement.blur())
  await page.keyboard.press('ArrowLeft')
  await shows(page, 'LexiDash')
})

test('a sideways wheel turns the dial and a vertical one scrolls the page', async ({ page, isMobile }) => {
  test.skip(isMobile, 'a phone has no wheel')
  await open(page)
  await page.mouse.move(...(await besideTheName(page)))
  await page.mouse.wheel(-200, 0)
  await shows(page, 'LexiDash')
  expect(await page.evaluate(() => scrollY)).toBe(0)
  await page.mouse.wheel(0, 200)
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(200)
  await shows(page, 'LexiDash')
})

test('a finger that moves sideways turns the dial, one that moves up scrolls', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch')
  await open(page)
  const client = await page.context().newCDPSession(page)
  const send = (type, x, y) => client.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] })
  const swipe = async ([x, y], dx, dy) => {
    await send('touchStart', x, y)
    for (let i = 1; i <= 10; i++) {
      await send('touchMove', x + (dx * i) / 10, y + (dy * i) / 10)
      await page.waitForTimeout(16)
    }
    await send('touchEnd')
  }
  const [, y] = await besideTheName(page)
  await swipe([100, y], 180, 0)
  await shows(page, 'LexiDash')
  expect(await page.evaluate(() => scrollY)).toBe(0)
  await swipe([100, y], 0, -200)
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(100)
  await shows(page, 'LexiDash')
})

test('the page blurs under the header only once it has moved', async ({ page }) => {
  await open(page)
  const strip = page.locator('.edge .s24')
  await expect(strip).toHaveCSS('backdrop-filter', 'blur(0px)')
  await page.evaluate(() => window.scrollTo(0, 200))
  await expect(strip).toHaveCSS('backdrop-filter', 'blur(24px)')
  await expect(page.getByRole('banner')).toBeInViewport({ ratio: 1 })
})

test('Back returns to the row it left from', async ({ page }) => {
  await open(page)
  const row = page.getByRole('list').getByRole('link', { name: 'LexiDash' })
  await row.scrollIntoViewIfNeeded()
  await page.evaluate(() => window.scrollBy(0, 120))
  const place = await page.evaluate(() => scrollY)
  await row.click()
  await expect(page.getByRole('heading', { level: 1, name: 'LexiDash' })).toBeFocused()
  expect(await page.evaluate(() => scrollY)).toBe(0)
  await page.getByRole('link', { name: 'Back to the home page' }).click()
  await expect(row).toBeFocused()
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(place)
})

test('from app to app the stage turns, and Back still leads to where the first was opened', async ({ page }) => {
  await open(page, '/apps')
  await page.getByRole('main').getByRole('link', { name: 'MindShift' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'MindShift' })).toBeFocused()
  await page.evaluate(() => { window.__stage = document.querySelector('.stage') })
  await page.getByRole('link', { name: 'Next app, SplitEasy' }).click()
  await expect(page).toHaveURL(/spliteasy$/)
  await expect(page.locator('.crumb')).toContainText('Money · 23 Nov 2026')
  await expect(page.getByText('Coming to Google Play and the App Store.')).toBeVisible()
  await page.getByRole('link', { name: 'Back to All apps' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'All apps' })).toBeVisible()
  expect(await page.evaluate(() => window.__stage === document.querySelector('.stage'))).toBe(true)
})

test('a reload keeps the place and the chosen week', async ({ page }) => {
  await open(page)
  await week(page, 0).click()
  await shows(page, 'MindShift')
  await page.evaluate(() => window.scrollTo(0, 150))
  await expect.poll(() => page.evaluate(() => history.state.scroll)).toBe(150)
  await page.reload()
  await shows(page, 'MindShift')
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(150)
})

test('a reload far down an app’s page lands where it was, again and again', async ({ page }) => {
  await open(page, '/lexidash')
  await page.getByRole('heading', { name: 'What it does' }).evaluate((heading) => scrollTo(0, heading.getBoundingClientRect().top + scrollY - 200))
  const place = await page.evaluate(() => scrollY)
  expect(place).toBeGreaterThan(0)
  await expect.poll(() => page.evaluate(() => Math.round(history.state.scroll ?? 0))).toBe(Math.round(place))
  for (let k = 0; k < 2; k++) {
    await page.reload()
    await expect(page.getByRole('group', { name: /main screen/ })).toBeAttached()
    await page.waitForTimeout(300)
    expect(Math.abs((await page.evaluate(() => scrollY)) - place)).toBeLessThanOrEqual(2)
  }
})

test('Back gives the focus to the pressed link after a reload too', async ({ page }) => {
  await open(page, '/mindshift')
  const link = page.locator('.vw a[href$="/mindshift/privacy"]')
  await link.click()
  await expect(page.getByRole('heading', { level: 1, name: 'Privacy Policy' })).toBeFocused()
  await page.reload()
  await page.getByRole('link', { name: 'Back to MindShift' }).click()
  await expect(link).toBeFocused()
})

test('the arrows beside the name say the week they arrive at', async ({ page }) => {
  await open(page)
  const said = page.locator('.stage').getByRole('status')
  await expect(said).toHaveText('')
  await page.getByRole('button', { name: 'Previous app' }).click()
  await expect(said).toHaveText('Week 03, LexiDash')
  await dial(page).press('Home')
  await expect(said).toHaveText('')
})

test.describe('with reduced motion', () => {
  test.use({ reducedMotion: 'reduce' })
  test('a step shows its end at once and changes of page still work', async ({ page }) => {
    await open(page)
    await dial(page).focus()
    await page.keyboard.press('Home')
    await page.evaluate(() => new Promise(requestAnimationFrame)) // drawn in the next frame, whole
    expect(await names(page)).toEqual(['MindShift'])
    await page.getByRole('link', { name: 'Open app page, MindShift' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'MindShift' })).toBeFocused()
  })
})
