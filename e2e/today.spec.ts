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

test('the week averages every nutrient on the label', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-02T12:00:00'))
  await start(page)
  await fillByHand(page, { name: 'Rice', grams: '200', kcal: '130' })
  await page.getByRole('dialog').getByLabel('Date').fill('2026-12-01')
  await addIt(page)
  await nav(page, 'Week').click()
  const rows = page.getByRole('table', { name: 'Daily average against reference intake' }).getByRole('rowheader')
  await expect(rows).toHaveText(['Energy', 'Fat', 'Saturates', 'Carbs', 'Sugars', 'Protein', 'Salt'])
})

test('usual foods follow the meal that is chosen', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-02T08:00:00'))
  await start(page)
  for (const [name, meal] of [['Curry', 'Dinner'], ['Curry', 'Dinner'], ['Porridge', 'Breakfast']]) {
    await fillByHand(page, { name, grams: '200', kcal: '100' })
    await page.getByRole('dialog').getByRole('radio', { name: meal }).click()
    await addIt(page)
  }
  const usual = page.getByRole('region', { name: 'Your usual' })
  await usual.getByRole('radio', { name: 'Breakfast' }).click()
  await expect(usual.locator('.tile').first()).toContainText('Porridge')
  await usual.getByRole('radio', { name: 'Dinner' }).click()
  await expect(usual.locator('.tile').first()).toContainText('Curry')
})

test('holding a usual food logs it once; a right click does not', async ({ page }) => {
  await start(page)
  await fillByHand(page, { name: 'Apple', grams: '100', kcal: '52' })
  await addIt(page)
  const tile = page.locator('.tile').first()
  const logged = eaten(page).getByRole('button', { name: /^Apple/ })
  await tile.click({ button: 'right', delay: 800 })
  await expect(logged).toHaveCount(1)
  await tile.click({ delay: 800 })
  await expect(logged).toHaveCount(2)
  await expect(page.getByRole('dialog')).toBeHidden()
})

test("yesterday's breakfast can be logged again in one tap", async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-01T08:00:00'))
  await start(page)
  await fillByHand(page, { name: 'Porridge', grams: '50', kcal: '380' })
  await addIt(page)
  await fillByHand(page, { name: 'Banana', grams: '100', kcal: '89' })
  await addIt(page)
  const again = page.getByRole('button', { name: /^Same Breakfast as yesterday/ })
  await expect(again).toBeHidden()
  await page.clock.setFixedTime(new Date('2026-12-02T08:00:00'))
  await page.reload()
  await expect(again).toContainText('Porridge, Banana')
  await again.click()
  await expect(eaten(page).getByRole('button', { name: /^Porridge 50 g/ })).toBeVisible()
  await expect(eaten(page).getByRole('button', { name: /^Banana 100 g/ })).toBeVisible()
  await expect(again).toBeHidden()
})

test('the Undo message waits while you point at it', async ({ page }) => {
  await start(page)
  await fillByHand(page, { name: 'Apple', grams: '100', kcal: '52' })
  await addIt(page)
  const toast = page.locator('.toast')
  await toast.hover()
  await page.waitForTimeout(8500)
  await expect(toast).toBeVisible()
  await page.mouse.move(5, 5)
  await expect(toast).toBeHidden({ timeout: 9000 })
})

test('the browser is asked once to keep the log, when the first food is added', async ({ page }) => {
  await page.addInitScript(() => {
    const page = globalThis as any
    page.asked = 0
    page.navigator.storage.persist = async () => { page.asked++; return true }
  })
  const asked = () => page.evaluate(() => (globalThis as any).asked)
  await start(page)
  expect(await asked()).toBe(0)
  for (const name of ['Apple', 'Pear']) {
    await fillByHand(page, { name, grams: '100', kcal: '52' })
    await addIt(page)
  }
  expect(await asked()).toBe(1)
})

test('a tab opens at its top, and arrow keys move between ways to add', async ({ page }) => {
  await start(page)
  await nav(page, 'Week').click()
  await page.mouse.wheel(0, 2000)
  await expect.poll(() => page.evaluate('scrollY')).toBeGreaterThan(50)
  await nav(page, 'Today').click()
  await expect.poll(() => page.evaluate('scrollY')).toBe(0)
  await nav(page, 'Add').click()
  await page.getByRole('tab', { name: 'Search' }).focus()
  await page.keyboard.press('ArrowRight')
  await expect(page.getByRole('tab', { name: 'Barcode' })).toBeFocused()
  await expect(page.getByRole('tab', { name: 'Barcode' })).toHaveAttribute('aria-selected', 'true')
  await page.keyboard.press('End')
  await expect(page.getByRole('tab', { name: 'Describe' })).toBeFocused()
})

test('the message after Undo goes away by itself', async ({ page }) => {
  await start(page)
  await fillByHand(page, { name: 'Apple', grams: '100', kcal: '52' })
  await addIt(page)
  const toast = page.locator('.toast')
  await toast.getByRole('button', { name: 'Undo' }).focus()
  await page.keyboard.press('Enter')
  await expect(toast).toHaveText('Undone')
  await expect(toast).toBeHidden({ timeout: 7000 })
})
