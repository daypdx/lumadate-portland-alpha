import { expect, test } from '@playwright/test'

test('guest opens a dated Portland itinerary above the fold', async ({ page }) => {
  await page.goto('/#quick')
  await expect(page.getByRole('heading', { name: 'Books & pasta' })).toBeVisible()
  await expect(page.getByText('Sample plan', { exact: true })).toBeVisible()
  const stops = page.locator('#stops li')
  await expect(stops).toHaveCount(3)
  await expect(stops.first()).toContainText('Powell')
  await expect(stops.last()).toContainText('Piazza Italia')
  await expect(stops.last()).toBeInViewport({ ratio: 1 })
  await expect(page.getByText('~$78 for two', { exact: true })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Full planner' })).toHaveAttribute('href', '?mode=full')
  expect(await page.evaluate(() => localStorage.length)).toBe(0)
})
test('full planner lets the guest retry generation after declining', async ({ page }) => {
  await page.goto('/#quick')
  await page.getByRole('link', { name: 'Full planner' }).click()
  const click = (name: string) => page.getByRole('button', { name, exact: true }).click()
  await click('Build my plan')
  for (let i = 0; i < 3; i++) await click('Next')
  await click('Generate options')
  await click('Go back')
  const retry = page.getByRole('button', { name: 'Generate options' })
  await expect(retry).toBeFocused()
  await retry.click()
  await page.getByRole('checkbox', { name: /I understand/ }).check()
  await click('Continue')
  await expect(page.locator('article.result-card').first()).toBeVisible()
  await expect(page.getByRole('link', { name: 'Quick planner' })).toBeVisible()
})

test('reversible indoor preview survives checking a place', async ({ page }) => {
  await page.goto('/#quick')
  const click = (name: string) => page.getByRole('button', { name, exact: true }).click()
  const stops = page.locator('#stops')
  await click('Keep it indoors')
  await expect(page.getByRole('dialog')).toContainText('6:20 PM')
  await click('Not now')
  await expect(stops).toContainText('Jamison')
  await page.getByRole('button', { name: /Powell/ }).click()
  await expect(page.getByRole('dialog')).toContainText('1005 W Burnside')
  await page.keyboard.press('Escape')
  await click('Review pending change')
  await click('Apply change')
  await expect(stops).not.toContainText('Jamison')
  await expect(stops).toContainText('Piazza')
  await click('Undo change')
  await expect(stops).toContainText('Jamison')
  await click('Start later')
  await click('Apply change')
  await expect(stops).toContainText('5:30')
  await click('Spend less')
  await click('Apply change')
  await expect(page.locator('.meta')).not.toContainText('$78')
})
test('swap a single stop then adjust a date and compare options', async ({ page }) => {
  await page.goto('/#quick')
  const click = (name: string) => page.getByRole('button', { name, exact: true }).click()
  const dialog = page.getByRole('dialog')
  const stops = page.locator('#stops')
  await page.getByRole('button', { name: /Jamison/ }).click()
  await click('Swap this stop')
  await dialog.getByRole('button', { name: /Tanner Springs/ }).click()
  await click('Apply change')
  await expect(stops).toContainText('Tanner Springs')
  await expect(stops).toContainText('Powell')
  await click('Edit plan')
  const day = page.getByLabel('Date of plan')
  const future = await day.inputValue()
  await day.fill('2001-01-01')
  await click('See options')
  await expect(dialog).toContainText('future date')
  await day.fill(future)
  await page.getByLabel('Neighborhood').selectOption('nw')
  await page.getByLabel('Budget for two').selectOption('40')
  await page.getByLabel('What sounds good?').selectOption('dinner')
  await click('See options')
  await expect(dialog).toContainText('No exact match')
  await click('Back')
  await expect(page.getByLabel('Neighborhood')).toHaveValue('nw')
  await page.getByLabel('Budget for two').selectOption('100')
  await click('See options')
  await dialog.locator('.choice').first().click()
  await expect(stops).toContainText('Tanner')
  await click('Back')
  await dialog.locator('.choice').first().click()
  await click('Apply change')
  await expect(page.locator('.intro')).toContainText('Northwest')
  await expect(stops).not.toContainText('Tanner')
  await click('Other ideas')
  await expect(dialog.locator('.choice').first()).toBeVisible()
})
test('routes and private drafts use the accepted plan; recover from cancellation and blocked clipboard', async ({
  page,
}) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', { value: undefined }))
  await page.goto('/#quick')
  const click = (name: string) => page.getByRole('button', { name, exact: true }).click()
  await click('Keep it indoors')
  await click('Apply change')
  await click('View route')
  const href = await page.getByRole('link', { name: 'Open in Google Maps' }).getAttribute('href')
  expect(href).toMatch(/^https:\/\/www.google.com\/maps\/dir\//)
  expect(href).not.toContain('Jamison')
  expect(new URL(href!).searchParams.get('origin')).toContain('1005 W Burnside')
  await page.keyboard.press('Escape')
  await click('Preview invite')
  const draft = page.getByLabel('Invitation text')
  await expect(draft).toHaveValue(/Powell/)
  await expect(draft).not.toHaveValue(/Jamison|\$|budget/i)
  await click('Copy invite')
  await expect(page.getByRole('button', { name: 'Continue' })).toBeDisabled()
  await click('Go back')
  await expect(draft).toBeVisible()
  await click('Copy invite')
  await page.getByRole('checkbox').check()
  await click('Continue')
  await expect(page.getByRole('dialog')).toContainText('manually')
})
test('only saves with consent; reload, reopen, and remove a bookmark', async ({ page }) => {
  await page.goto('/#quick')
  const click = (name: string) => page.getByRole('button', { name, exact: true }).click()
  await click('Start later')
  await click('Apply change')
  await click('Save plan')
  await click('Go back')
  expect(await page.evaluate(() => localStorage.length)).toBe(0)
  await click('Save plan')
  await page.getByRole('checkbox').check()
  await click('Continue')
  await expect(page.getByRole('button', { name: 'Remove saved plan' })).toBeVisible()
  await page.reload()
  await click('Saved (1)')
  await page.locator('.savedRow .choice').click()
  await expect(page.locator('#stops')).toContainText('5:30')
  await click('Remove saved plan')
  await page.reload()
  await click('Saved')
  await expect(page.getByRole('dialog')).toContainText('No saved plans')
})
test('blocked storage leaves the current plan usable', async ({ page }) => {
  await page.addInitScript(() => {
    for (const name of ['localStorage', 'sessionStorage'])
      Object.defineProperty(window, name, {
        get() {
          throw new DOMException('Blocked', 'SecurityError')
        },
      })
  })
  await page.goto('/#quick')
  await page.getByRole('button', { name: 'Save plan', exact: true }).click()
  await page.getByRole('checkbox').check()
  await page.getByRole('button', { name: 'Continue' }).click()
  await expect(page.getByRole('dialog')).toContainText('storage')
  await page.keyboard.press('Escape')
  await expect(page.locator('#stops li')).toHaveCount(3)
})
for (const [path, title] of [
  ['#guided', 'Make it yours'],
  ['#ideas', 'Pick an idea'],
])
  test(`opens ${path} directly`, async ({ page }) => {
    await page.goto('/' + path)
    await expect(page.getByRole('dialog', { name: title })).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).not.toBeVisible()
  })
test('full planner stays usable with both types of browser storage disabled', async ({ page }) => {
  await page.addInitScript(() => {
    for (const name of ['localStorage', 'sessionStorage'])
      Object.defineProperty(window, name, {
        get() {
          throw new DOMException('Blocked', 'SecurityError')
        },
      })
  })
  await page.goto('/?mode=full')
  const demo = page.getByRole('button', { name: 'Preview an example' })
  await expect(demo).toBeVisible()
  await demo.click()
  await page.getByRole('button', { name: 'Choose this plan' }).first().click()
  await page.getByRole('checkbox', { name: /I understand/ }).check()
  await page.getByRole('button', { name: 'Continue' }).click()
  await expect(page.locator('.itinerary')).toBeVisible()
  await expect(page.getByText(/Storage unavailable/).first()).toBeVisible()
})
test('full planner progress dots align with the current number of steps', async ({ page }) => {
  await page.goto('/?mode=full')
  await page.getByRole('button', { name: 'Build my plan' }).click()
  const dots = page.locator('.wizard-progress button span')
  await expect(dots).toHaveCount(4)
  const centers = await dots.evaluateAll((nodes) =>
    nodes.map((n) => {
      const b = n.getBoundingClientRect()
      return b.y + b.height / 2
    }),
  )
  expect(Math.max(...centers) - Math.min(...centers)).toBeLessThan(2)
})
test('copy uses the current public itinerary after explicit approval', async ({ page }) => {
  await page.addInitScript(() =>
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText: async (text: string) => {
          document.documentElement.dataset.testCopy = text
        },
      },
    }),
  )
  await page.goto('/#quick')
  await page.getByRole('button', { name: 'Preview invite' }).click()
  const before = await page.getByLabel('Invitation text').inputValue()
  await page.getByRole('button', { name: 'Copy invite' }).click()
  await expect(page.locator('html')).not.toHaveAttribute('data-test-copy', /.+/)
  await page.getByRole('checkbox').check()
  await page.getByRole('button', { name: 'Continue' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-test-copy', before)
  await expect(page.getByRole('dialog')).toContainText('Copied')
})

test('save intent never removes the same bookmark saved in a second tab', async ({ page, context }) => {
  await page.goto('/#quick')
  await page.getByRole('button', { name: 'Save plan', exact: true }).click()
  const other = await context.newPage()
  await other.goto('/#quick')
  await other.getByRole('button', { name: 'Save plan', exact: true }).click()
  await other.getByRole('checkbox').check()
  await other.getByRole('button', { name: 'Continue' }).click()
  await expect(page.locator('#saved')).toHaveText('Saved (1)')
  await page.getByRole('checkbox').check()
  await page.getByRole('button', { name: 'Continue' }).click()
  await page.reload()
  await expect(page.locator('#saved')).toHaveText('Saved (1)')
  await other.close()
})

test('an invitation expiring during approval cannot be copied', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-17T12:00:00-08:00'))
  await page.addInitScript(() =>
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText: async () => {
          document.documentElement.dataset.copied = 'yes'
        },
      },
    }),
  )
  await page.goto('/#quick')
  await page.getByRole('button', { name: 'Preview invite' }).click()
  await page.getByRole('button', { name: 'Copy invite' }).click()
  await page.getByRole('checkbox').check()
  await page.clock.setFixedTime(new Date('2026-12-18T17:01:00-08:00'))
  await page.getByRole('button', { name: 'Continue' }).click()
  await expect(page.locator('html')).not.toHaveAttribute('data-copied', 'yes')
  await expect(page.getByRole('dialog')).toContainText('start time has passed')
  await page.getByRole('dialog').getByRole('button', { name: 'Edit plan' }).click()
  await expect(page.getByLabel('Date of plan')).toBeVisible()
})

test('full planner reports a quota failure on the very first failed save', async ({ page }) => {
  await page.goto('/?mode=full')
  await page.getByRole('button', { name: 'Preview an example' }).click()
  await page.getByRole('button', { name: 'Save', exact: true }).first().click()
  await page.evaluate(() => {
    const write = Storage.prototype.setItem
    Storage.prototype.setItem = function (key, value) {
      if (key === 'lumadate-saved') throw new DOMException('Full', 'QuotaExceededError')
      write.call(this, key, value)
    }
  })
  await page.getByRole('checkbox').check()
  await page.getByRole('button', { name: 'Continue' }).click()
  await expect(page.getByText(/Storage unavailable/).first()).toBeVisible()
  await expect(page.locator('.toast-region')).toContainText('Kept in this tab only')
  expect(await page.evaluate(() => localStorage.getItem('lumadate-saved'))).toBe('[]')
})

test('returning from a pending swap remembers the original stop', async ({ page }) => {
  await page.goto('/#quick')
  const dialog = page.getByRole('dialog')
  await page.getByRole('button', { name: /Jamison/ }).click()
  await page.getByRole('button', { name: 'Swap this stop' }).click()
  await dialog.getByRole('button', { name: /Tanner/ }).click()
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: /Piazza/ }).click()
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Review pending change' }).click()
  await dialog.getByRole('button', { name: 'Back' }).click()
  await expect(dialog).toHaveAccessibleName(/Instead of Jamison/)
})
