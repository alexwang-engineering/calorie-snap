import { expect, test, type Page } from '@playwright/test'

// Week view, month calendar and "log this meal again", across real days.
// page.clock.setFixedTime moves the app's date without stopping its timers.

test.beforeEach(async ({ page }) => {
  await page.route(/openfoodfacts\.org|nal\.usda\.gov/, (route) => route.abort())
})

const nav = (page: Page, name: 'Today' | 'Add' | 'Week') =>
  page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name })

async function addByHand(page: Page, food: { name: string; grams: string; kcal: string }) {
  await nav(page, 'Add').click()
  await page.getByRole('tab', { name: 'By hand' }).click()
  await page.getByRole('textbox', { name: 'Name' }).fill(food.name)
  await page.getByRole('textbox', { name: 'Grams eaten' }).fill(food.grams)
  await page.getByRole('textbox', { name: 'Energy kcal' }).fill(food.kcal)
  await page.getByRole('button', { name: 'Next: see the label' }).click()
  await page.getByRole('dialog').getByRole('button', { name: /^Add to / }).click()
}

test('an earlier day shows in the week and the month, and its meal can be logged again', async ({ page }) => {
  // Saturday 28 November: log a lunch.
  await page.clock.setFixedTime(new Date('2026-11-28T12:30:00'))
  await page.goto('/')
  await page.getByRole('button', { name: 'Skip for now' }).click()
  await addByHand(page, { name: 'Porridge', grams: '100', kcal: '380' })
  const eaten = page.getByRole('region', { name: 'Eaten today' })
  await expect(eaten.getByRole('button', { name: /^Porridge .*, 380 kcal\./ })).toBeVisible()

  // Three days later the log for today is empty again.
  await page.clock.setFixedTime(new Date('2026-12-01T12:30:00'))
  await page.reload()
  await expect(eaten.getByText('Nothing logged yet.')).toBeVisible()

  // Week: the 28 November bar opens that day's meals.
  await nav(page, 'Week').click()
  const bars = page.getByRole('group', { name: /calories each day/i })
  await bars.getByRole('button', { name: /28 November, 380 kcal/ }).click()
  const detail = page.locator('.day-detail').first()
  await expect(detail.getByRole('heading', { name: /Saturday 28 November/ })).toBeVisible()
  await expect(detail.getByRole('button', { name: /^Porridge .*, 380 kcal\./ })).toBeVisible()

  // Month: December has nothing yet; November shows the day against the goal.
  const month = page.getByRole('region', { name: 'December 2026' })
  await expect(month.getByText('Nothing logged this month yet.')).toBeVisible()
  await month.getByRole('button', { name: '← Previous month' }).click()
  const november = page.getByRole('region', { name: 'November 2026' })
  const day = november.getByRole('button', { name: /^28 380 kcal, Saturday 28 November, / })
  await expect(day).toBeVisible()
  await expect(november.getByRole('button', { name: '← Previous month' })).toBeDisabled()
  await day.click()
  await expect(day).toHaveAttribute('aria-pressed', 'true')
  await expect(november.locator('.day-detail').getByRole('button', { name: /^Porridge .*, 380 kcal\./ })).toBeVisible()

  // Log that lunch again today, then undo it.
  await detail.getByRole('button', { name: /^Log this .+ again today$/ }).click()
  await expect(page.getByRole('region', { name: 'Today', exact: true })).toBeVisible()
  await expect(eaten.getByRole('button', { name: /^Porridge .*, 380 kcal\./ })).toBeVisible()
  await page.locator('.toast').getByRole('button', { name: 'Undo' }).click()
  await expect(eaten.getByText('Nothing logged yet.')).toBeVisible()
})

test('a deleted entry comes back with Undo', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Skip for now' }).click()
  await addByHand(page, { name: 'Apple', grams: '150', kcal: '52' })
  const eaten = page.getByRole('region', { name: 'Eaten today' })
  await eaten.getByRole('button', { name: 'Delete Apple' }).click()
  await expect(eaten.getByText('Nothing logged yet.')).toBeVisible()
  await page.locator('.toast').getByRole('button', { name: 'Undo' }).click()
  await expect(eaten.getByRole('button', { name: /^Apple .*, 78 kcal\./ })).toBeVisible()
  await page.reload()
  await expect(eaten.getByRole('button', { name: /^Apple .*, 78 kcal\./ })).toBeVisible()
})
