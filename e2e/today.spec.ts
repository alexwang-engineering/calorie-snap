import { expect, test, type Page } from '@playwright/test'

test.beforeEach(async ({ page }) => {
  await page.route(/openfoodfacts\.org|nal\.usda\.gov/, (route) => route.abort())
})

const nav = (page: Page, name: 'Today' | 'Add' | 'Week') =>
  page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name })

async function start(page: Page) {
  await page.goto('/')
  await page.getByRole('button', { name: 'Skip for now' }).click()
}

async function fillByHand(page: Page, food: { name: string; grams: string; kcal: string }) {
  await nav(page, 'Add').click()
  await page.getByRole('tab', { name: 'By hand' }).click()
  await page.getByRole('textbox', { name: 'Name' }).fill(food.name)
  await page.getByRole('textbox', { name: 'Grams eaten' }).fill(food.grams)
  await page.getByRole('textbox', { name: 'Energy kcal' }).fill(food.kcal)
  await page.getByRole('button', { name: 'Next: see the label' }).click()
}

export const byHand = fillByHand
const eaten = (page: Page) => page.getByRole('region', { name: 'Eaten today' })
const addIt = (page: Page) => page.getByRole('dialog').getByRole('button', { name: /^Add to / }).click()

test('today shows protein, carbs and fat against the goals', async ({ page }) => {
  await start(page)
  await nav(page, 'Add').click()
  await page.getByRole('tab', { name: 'By hand' }).click()
  for (const [field, value] of [['Name', 'Tuna'], ['Grams eaten', '200'], ['Energy kcal', '110'], ['Protein g', '25'], ['Fat g', '1']]) {
    await page.getByRole('textbox', { name: field, exact: true }).fill(value)
  }
  await page.getByRole('button', { name: 'Next: see the label' }).click()
  await addIt(page)
  const list = page.getByRole('list', { name: "Progress to today's goals" })
  await expect(list.getByRole('listitem')).toHaveText(['Protein 50 / 120 g', 'Carbs 0 / 260 g', 'Fat 2 / 70 g'])
  await expect(eaten(page).getByRole('button', { name: /^Tuna/ })).toBeVisible()
})
