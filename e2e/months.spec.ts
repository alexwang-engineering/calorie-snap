import { expect, test, type Page } from '@playwright/test'

test.beforeEach(async ({ page }) => {
  await page.route(/openfoodfacts\.org|nal\.usda\.gov/, (route) => route.abort())
})

const nav = (page: Page, name: 'Today' | 'Add' | 'Week') =>
  page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name })

async function logOn(page: Page, when: string, name: string, kcal: string) {
  await page.clock.setFixedTime(new Date(when))
  await page.reload()
  await nav(page, 'Add').click()
  await page.getByRole('tab', { name: 'By hand' }).click()
  await page.getByRole('textbox', { name: 'Name' }).fill(name)
  await page.getByRole('textbox', { name: 'Grams eaten' }).fill('100')
  await page.getByRole('textbox', { name: 'Energy kcal' }).fill(kcal)
  await page.getByRole('button', { name: 'Next: see the label' }).click()
  await page.getByRole('dialog').getByRole('button', { name: /^Add to / }).click()
}

test('month by month: averages per month, and a month opens in the calendar', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-10-20T12:00:00'))
  await page.goto('/')
  await page.getByRole('button', { name: 'Skip for now' }).click()
  await logOn(page, '2026-10-20T12:00:00', 'Pasta', '2000') // near the 2,100 goal
  await logOn(page, '2026-11-03T12:00:00', 'Pizza', '2600') // over
  await logOn(page, '2026-11-04T12:00:00', 'Soup', '1000')  // under
  await logOn(page, '2026-12-01T12:00:00', 'Toast', '300')  // today: not counted

  await nav(page, 'Week').click()
  const table = page.getByRole('table', { name: 'Month by month' })
  await expect(table.getByRole('row')).toHaveCount(3) // header + Nov + Oct
  await expect(table.getByRole('row', { name: /November 2026/ })).toContainText('2')
  await expect(table.getByRole('row', { name: /November 2026/ })).toContainText('1,800')
  await expect(table.getByRole('row', { name: /October 2026/ })).toContainText('2,000')

  await table.getByRole('button', { name: 'October 2026' }).click()
  const october = page.getByRole('region', { name: 'October 2026' })
  await expect(october.getByRole('button', { name: /^20 2000 kcal, Tuesday 20 October, within 10% of your goal/ })).toBeVisible()
  await expect(october.getByRole('heading', { name: 'October 2026', level: 2 })).toBeFocused()
  await expect(table.getByRole('button', { name: 'October 2026' })).toHaveAttribute('aria-current', 'true')
})

test('year at a glance: one square per day, coloured like the calendar', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-10-20T12:00:00'))
  await page.goto('/')
  await page.getByRole('button', { name: 'Skip for now' }).click()
  await logOn(page, '2026-10-20T12:00:00', 'Pasta', '2000') // near
  await logOn(page, '2026-11-03T12:00:00', 'Pizza', '2600') // over
  await logOn(page, '2026-11-04T12:00:00', 'Soup', '1000')  // under
  await logOn(page, '2026-12-01T12:00:00', 'Toast', '300')  // today: no verdict

  await nav(page, 'Week').click()
  await expect(page.getByRole('heading', { name: 'The year at a glance' })).toBeVisible()
  await expect(page.getByRole('img', { name: 'Past year: 3 days logged, 1 near the goal, 1 over, 1 under.' })).toBeVisible()
  const year = page.locator('.year__grid')
  await expect(year.locator('.year__day--near')).toHaveCount(1)
  await expect(year.locator('.year__day--over')).toHaveCount(1)
  await expect(year.locator('.year__day--under')).toHaveCount(1)
  await expect(year.locator('.year__day--today')).toHaveCount(1)
  // The whole year fits the phone screen without scrolling sideways.
  const box = await year.boundingBox()
  expect(box!.width).toBeLessThanOrEqual(page.viewportSize()!.width)

  await year.locator('.year__day--near').click()
  await expect(page.getByRole('region', { name: 'October 2026' })).toBeVisible()
})
