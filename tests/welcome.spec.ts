import { expect, test } from '@playwright/test'

test('first visit explains the planner, one step starts it, Back and Forward keep the draft', async ({
  page: p,
}) => {
  const requests: string[] = []
  p.on('request', (r) => {
    if (/\/api\//.test(r.url()) || !r.url().startsWith('http://127.0.0.1:')) requests.push(r.url())
  })
  await p.goto('/')
  const headline = p.getByRole('heading', { level: 1, name: /You’ve got a date\.\s*Now what\?/i })
  await expect(headline).toBeVisible()
  await expect(p.getByText(/what you both enjoy/i)).toBeVisible()
  await expect(p.getByText('No account needed.')).toBeVisible()
  await expect(p.locator('form, input, select, #stops')).toHaveCount(0)
  const start = p.getByRole('link', { name: 'Plan our date' })
  await expect(start).toBeInViewport({ ratio: 1 })
  expect(await p.evaluate(() => [localStorage.length, sessionStorage.length])).toEqual([0, 0])
  await start.click()
  await expect(p).toHaveURL(/\/#portland$/)
  const discover = p.getByRole('heading', { name: 'Discover Portland', exact: true })
  await expect(discover).toBeFocused()
  const area = p.getByLabel('Search area')
  const artwork = p.locator('.ds-lead img')
  await artwork.evaluate((node: HTMLImageElement) => node.decode())
  await p.evaluate(() => document.fonts.ready)
  const selectionRequests: string[] = []
  const capture = (request: { url(): string }) => selectionRequests.push(request.url())
  p.on('request', capture)
  for (const district of ['parks', 'pearl', 'hawthorne', 'alberta']) {
    await area.selectOption(district)
    await expect(area).toHaveValue(district)
    await artwork.evaluate((node: HTMLImageElement) => node.decode())
  }
  p.off('request', capture)
  expect(selectionRequests).toEqual([])
  await p.goBack()
  await expect(headline).toBeVisible()
  await expect(start).toBeFocused()
  await p.goForward()
  await expect(area).toHaveValue('alberta')
  expect(requests).toEqual([])
  await p.getByRole('button', { name: 'Quick planner' }).click()
  await expect(p.locator('#stops')).toBeVisible()
  await p.goBack()
  await expect(headline).toBeVisible()
  await start.click()
  await expect(area).toHaveValue('alberta')
})

test('direct routes still open the requested planner, not the welcome', async ({ page: p }) => {
  await p.clock.setFixedTime(new Date('2026-12-17T18:00:00Z'))
  for (const [route, selector] of [
    ['#guided', 'dialog input[type=date]'],
    ['#ideas', 'dialog .choice'],
    ['#quick', '#stops'],
    ['#portland', '.ds-lead'],
    ['?mode=full', '.quick-link'],
  ]) {
    await p.goto('/')
    await p.reload()
    await p.goto('/' + route)
    await p.reload()
    await expect(p.locator(selector).first()).toBeVisible()
    await expect(p.getByRole('link', { name: 'Plan our date' })).not.toBeVisible()
  }
  await p.getByRole('link', { name: 'Quick planner' }).click()
  await expect(p.locator('#stops')).toBeVisible()
})

test('the welcome works at short and wide sizes without clipping', async ({ page: p }) => {
  await p.goto('/')
  const start = p.getByRole('link', { name: 'Plan our date' })
  await expect(start).toBeVisible()
  await p.evaluate(async () => {
    await document.fonts.ready
    await Promise.all([...document.images].map((i) => i.decode()))
  })
  for (const [width, height] of [
    [320, 568],
    [568, 320],
    [667, 375],
    [375, 667],
    [390, 844],
    [430, 932],
    [768, 1024],
    [1024, 768],
    [1366, 768],
    [1440, 900],
  ]) {
    await p.setViewportSize({ width, height })
    await expect(start).toBeInViewport({ ratio: 1 })
    await expect(p.getByText('No account needed.')).toBeInViewport({ ratio: 1 })
    expect(await p.evaluate(() => document.documentElement.scrollWidth)).toEqual(width)
    expect((await start.boundingBox())!.height).toBeGreaterThanOrEqual(44)
  }
})
test('Pages builds a tentative plan from a dated snapshot with no server calls', async ({
  page: p,
}) => {
  const unexpected: string[] = []
  p.on('request', (r) => {
    const u = new URL(r.url())
    if (
      u.protocol.startsWith('http') &&
      (u.hostname !== '127.0.0.1' || r.method() !== 'GET' || u.pathname.includes('/api/'))
    )
      unexpected.push(u.pathname)
  })
  await p.clock.setFixedTime(new Date('2026-12-18T17:10:00Z'))
  await p.goto('/#portland')
  const button = (name: string) => p.getByRole('button', { name, exact: true }).first()
  await button('Find dates').click({ timeout: 5000 })
  await expect(p.locator('.ds-card')).toHaveCount(3)
  await expect(p.locator('.ds-results')).toContainText('Dec 17, 2026')
  const first = await p.locator('.ds-card h3').allTextContents()
  await button('Something different').click()
  await expect(p.locator('.ds-card h3')).not.toHaveText(first)
  await button('Preview date').click()
  await button('Check this plan').click()
  const modal = p.getByRole('dialog')
  await expect(modal).toContainText('not live')
  await expect(button('Apply change')).toBeDisabled()
  await modal.getByRole('checkbox').check()
  await button('Apply change').click()
  await expect(p.locator('.ds-active')).toBeVisible()
  await button('Undo change').click()
  await expect(p.locator('.ds-active')).toHaveCount(0)
  expect(await p.evaluate(() => [localStorage.length, sessionStorage.length])).toEqual([0, 0])
  expect(unexpected).toEqual([])
})
