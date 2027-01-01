import { expect, test, type Page } from '@playwright/test'

test.beforeEach(async ({ page }) => {
  await page.route(/openfoodfacts\.org|nal\.usda\.gov/, (route) => route.abort())
})

async function fillBody(page: Page) {
  await page.getByRole('spinbutton', { name: 'Age' }).fill('30')
  await page.getByRole('spinbutton', { name: 'Height (cm)' }).fill('165')
  await page.getByRole('spinbutton', { name: 'Weight (kg)' }).fill('60')
}

test('setup says what is still missing and which choices are on', async ({ page }) => {
  await page.goto('/')
  const hint = page.getByText(/^Enter your age/)
  await expect(hint).toBeVisible()
  await expect(page.getByRole('button', { name: 'Start' })).toBeDisabled()
  await page.getByRole('button', { name: 'Female' }).click()
  await expect(page.getByRole('button', { name: 'Female' })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('button', { name: 'Male', exact: true })).toHaveAttribute('aria-pressed', 'false')
  await fillBody(page)
  await expect(hint).toBeHidden()
  await expect(page.getByRole('button', { name: 'Start' })).toBeEnabled()
})

test('a goal set by hand is used and remembered', async ({ page }) => {
  await page.goto('/')
  await fillBody(page)
  const own = page.getByRole('spinbutton', { name: 'Your own daily kcal (optional)' })
  await own.fill('300')
  await expect(page.getByRole('button', { name: 'Start' })).toBeDisabled()
  await own.fill('1750')
  await page.getByRole('button', { name: 'Start' }).click()
  await expect(page.getByText(/left of your 1,750 goal/)).toBeVisible()
  await page.reload()
  await page.getByRole('button', { name: 'Goal', exact: true }).click()
  await expect(own).toHaveValue('1750')
})

test('height and weight can be typed in feet and stone', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('spinbutton', { name: 'Age' }).fill('30')
  await page.getByRole('button', { name: 'ft and st' }).click()
  for (const [name, value] of [['Height: feet', '5'], ['Height: inches', '5'], ['Weight: stone', '10'], ['Weight: pounds', '5']]) {
    await page.getByRole('spinbutton', { name }).fill(value)
  }
  await page.getByRole('button', { name: 'cm and kg' }).click()
  await expect(page.getByRole('spinbutton', { name: 'Height (cm)' })).toHaveValue('165.1')
  await expect(page.getByRole('spinbutton', { name: 'Weight (kg)' })).toHaveValue('65.8')
  await page.getByRole('button', { name: 'Start' }).click()
  await page.getByRole('button', { name: 'Goal', exact: true }).click()
  await page.getByRole('button', { name: 'ft and st' }).click()
  await expect(page.getByRole('spinbutton', { name: 'Weight: stone' })).toHaveValue('10')
  await expect(page.getByRole('spinbutton', { name: 'Weight: pounds' })).toHaveValue('5')
})
