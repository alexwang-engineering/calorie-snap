import { expect, test, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'

// No test may reach a real food database.
test.beforeEach(async ({ page }) => {
  await page.route(/openfoodfacts\.org|nal\.usda\.gov/, (route) => route.abort())
})

async function skipSetup(page: Page) {
  await page.goto('/')
  await page.getByRole('button', { name: 'Skip for now' }).click()
  await expect(page.getByRole('region', { name: 'Today', exact: true })).toBeVisible()
}

const nav = (page: Page, name: 'Today' | 'Add' | 'Week') =>
  page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name })

const left = (page: Page) => page.getByRole('region', { name: 'Today', exact: true }).locator('p').first()

async function addByHand(page: Page, food: { name: string; grams: string; kcal: string }) {
  await nav(page, 'Add').click()
  await page.getByRole('tab', { name: 'By hand' }).click()
  await page.getByRole('textbox', { name: 'Name' }).fill(food.name)
  await page.getByRole('textbox', { name: 'Grams eaten' }).fill(food.grams)
  await page.getByRole('textbox', { name: 'Energy kcal' }).fill(food.kcal)
  await page.getByRole('button', { name: 'Next: see the label' }).click()
  await page.getByRole('dialog').getByRole('button', { name: /^Add to / }).click()
}

test('first run: the goal comes from the details entered', async ({ page }) => {
  await page.goto('/')
  const setup = page.getByRole('dialog', { name: 'Your details' })
  await setup.getByRole('button', { name: 'Female' }).click()
  await setup.getByRole('spinbutton', { name: 'Age' }).fill('30')
  await setup.getByRole('spinbutton', { name: 'Height (cm)' }).fill('165')
  await setup.getByRole('spinbutton', { name: 'Weight (kg)' }).fill('60')
  await setup.getByRole('button', { name: /^Light/ }).click()
  await setup.getByRole('button', { name: /^Maintain/ }).click()
  await setup.getByRole('button', { name: 'Start' }).click()

  await expect(setup).toBeHidden()
  // Mifflin-St Jeor: 10×60 + 6.25×165 − 5×30 − 161 = 1320 kcal; × 1.375 (light) ≈ 1815.
  await expect(left(page)).toContainText(/left of your 1,8\d\d goal/)
  await page.reload()
  await expect(page.getByRole('dialog', { name: 'Your details' })).toBeHidden()
  await expect(left(page)).toContainText(/1,8\d\d goal/)
})

test('add a food by hand, change it, then delete it', async ({ page }) => {
  await skipSetup(page)
  await expect(left(page)).toContainText(/2,100\s*kcal left/)

  await addByHand(page, { name: 'Oat bar', grams: '50', kcal: '400' })
  const eaten = page.getByRole('region', { name: 'Eaten today' })
  await expect(eaten.getByRole('button', { name: /^Oat bar .*, 200 kcal\./ })).toBeVisible()
  await expect(left(page)).toContainText(/1,900\s*kcal left/)

  await page.reload()
  await expect(eaten.getByRole('button', { name: /^Oat bar .*, 200 kcal\./ })).toBeVisible()

  await eaten.getByRole('button', { name: /^Oat bar .*, 200 kcal\./ }).click()
  await page.getByRole('dialog', { name: 'Oat bar' }).getByRole('textbox', { name: 'Grams' }).fill('100')
  await page.getByRole('button', { name: 'Save changes' }).click()
  await expect(eaten.getByRole('button', { name: /^Oat bar .*, 400 kcal\./ })).toBeVisible()
  await expect(left(page)).toContainText(/1,700\s*kcal left/)

  await eaten.getByRole('button', { name: 'Delete Oat bar' }).click()
  await expect(eaten.getByText('Nothing logged yet.')).toBeVisible()
  await expect(left(page)).toContainText(/2,100\s*kcal left/)
})

test('search both food databases and log a result', async ({ page }) => {
  await page.unroute(/openfoodfacts\.org|nal\.usda\.gov/)
  await page.route(/openfoodfacts\.org/, (route) => route.fulfill({
    json: { products: [{ code: '5000000000001', product_name: 'Greek yoghurt', brands: 'Fage', nutriments: { 'energy-kcal_100g': 97, fat_100g: 5, carbohydrates_100g: 4, proteins_100g: 9 }, serving_quantity: 150 }] },
  }))
  await page.route(/nal\.usda\.gov/, (route) => route.fulfill({
    json: { foods: [{ fdcId: 1, description: 'Yogurt, Greek, plain, whole milk', dataType: 'Foundation', foodNutrients: [{ nutrientNumber: '208', value: 97 }, { nutrientNumber: '204', value: 5 }, { nutrientNumber: '205', value: 3.9 }, { nutrientNumber: '203', value: 9 }] }] },
  }))
  await skipSetup(page)
  await nav(page, 'Add').click()
  await page.getByRole('tab', { name: 'Search' }).click()
  await page.getByRole('searchbox').or(page.getByRole('textbox')).first().fill('greek yoghurt')
  const result = page.getByRole('button', { name: /Greek yoghurt/ }).first()
  await expect(result).toBeVisible()
  await result.click()
  await page.getByRole('dialog').getByRole('button', { name: /^Add to / }).click()
  await expect(page.getByRole('region', { name: 'Eaten today' }).getByRole('button', { name: /^Greek yoghurt/ })).toBeVisible()
})

test('a backup restores the log in a fresh browser', async ({ page, browser }) => {
  await skipSetup(page)
  await addByHand(page, { name: 'Banana', grams: '100', kcal: '89' })
  await nav(page, 'Week').click()
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Download backup' }).click(),
  ])
  const file = await download.path()
  const backup = JSON.parse(await readFile(file, 'utf8'))
  expect(backup.entries).toHaveLength(1)
  expect(backup.entries[0].name).toBe('Banana')

  const fresh = await browser.newContext({ locale: 'en-GB', viewport: { width: 390, height: 844 }, serviceWorkers: 'block' })
  const other = await fresh.newPage()
  await other.route(/openfoodfacts\.org|nal\.usda\.gov/, (route) => route.abort())
  await skipSetup(other)
  await nav(other, 'Week').click()
  await other.locator('input[type=file]').setInputFiles(file)
  await expect(other.getByRole('status')).toContainText(/1/)
  await nav(other, 'Today').click()
  await expect(other.getByRole('region', { name: 'Eaten today' }).getByRole('button', { name: /^Banana .*, 89 kcal\./ })).toBeVisible()
  await fresh.close()
})
