import { expect, test, type Page } from '@playwright/test'

async function fitsPage(page: Page) {
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
}

test('illustrated guide keeps the current brief in reach through comparison', async ({ page }) => {
  await page.goto('/?mode=full')
  await expect(page.getByRole('img', { name: /bookstore/i })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Quick planner' })).toHaveAttribute('href', './#quick')
  const build = page.getByRole('button', { name: 'Build my plan' })
  await expect(build).toHaveCSS('color', 'rgb(255, 255, 255)')
  await build.click()
  await page.getByLabel('Planning area').selectOption('Pearl District')
  const brief = page.getByRole('region', { name: 'Your brief' })
  await expect(brief).toContainText('Pearl District')
  for (let i = 0; i < 3; i++) {
    await fitsPage(page)
    await page.getByRole('button', { name: 'Next', exact: true }).click()
  }
  await page.getByRole('button', { name: 'Generate options' }).click()
  await page.getByRole('checkbox', { name: /I understand/ }).check()
  await page.getByRole('button', { name: 'Continue' }).click()
  await page.getByRole('button', { name: 'Edit brief' }).click()
  await expect(page.getByLabel('Planning area')).toHaveValue('Pearl District')
  await fitsPage(page)
})

test('narrow screens keep the itinerary and safety tools readable', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/?mode=full')
  await fitsPage(page)
  await expect(page.getByRole('button', { name: 'Preview an example' })).toBeInViewport({ ratio: 1 })
  await page.getByRole('button', { name: 'Preview an example' }).click()
  await fitsPage(page)
  await page.getByRole('button', { name: 'Choose this plan' }).first().click()
  await page.getByRole('checkbox', { name: /I understand/ }).check()
  await page.getByRole('button', { name: 'Continue' }).click()
  await expect(page.getByRole('list', { name: 'Itinerary stops' })).toBeVisible()
  await fitsPage(page)
  await page.getByRole('button', { name: 'Safety share' }).click()
  const dialog = page.getByRole('dialog', { name: 'Safety share' })
  await expect(dialog.getByRole('textbox')).toHaveValue(/Public stops:/)
  expect(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
  await page.keyboard.press('Escape')
  await expect(page.getByRole('button', { name: 'Safety share' })).toBeFocused()
})

test('first match leads directly to a saved plan without stale notices', async ({ page, isMobile }) => {
  await page.goto('/?mode=full')
  await page.getByRole('button', { name: 'Preview an example' }).click()
  const save = page.getByRole('button', { name: 'Save', exact: true }).first()
  if (!isMobile) await expect(save).toBeInViewport({ ratio: 1 })
  await save.click()
  await page.getByRole('checkbox', { name: /I understand/ }).check()
  await page.getByRole('button', { name: 'Continue' }).click()
  await expect(page.getByText(/saved for later/)).toBeVisible()
  await page.getByRole('button', { name: 'Saved (1)' }).click()
  await expect(page.getByRole('dialog', { name: 'Saved plans' })).toBeVisible()
  await expect(page.getByText(/saved for later/)).not.toBeVisible({ timeout: 500 })
})
