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

const eaten = (page: Page) => page.getByRole('region', { name: 'Eaten today' })
const addIt = (page: Page) => page.getByRole('dialog').getByRole('button', { name: /^Add to / }).click()

test('a portion can be typed with a decimal, and an empty portion cannot be saved', async ({ page }) => {
  await start(page)
  await fillByHand(page, { name: 'Olive oil', grams: '10', kcal: '900' })
  const sheet = page.getByRole('dialog')
  const grams = sheet.getByRole('textbox', { name: 'Grams' })
  await grams.fill('')
  await expect(sheet.getByRole('button', { name: /^Add to / })).toBeDisabled()
  await expect(sheet.getByRole('alert')).toHaveText('Enter a weight above 0 g.')
  await grams.pressSequentially('12.5')
  await expect(grams).toHaveValue('12.5')
  await addIt(page)
  await expect(eaten(page).getByRole('button', { name: /^Olive oil 12\.5 g.*, 113 kcal\./ })).toBeVisible()
})
