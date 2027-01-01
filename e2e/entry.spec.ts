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

test('a described meal is added together and undone together', async ({ page }) => {
  await page.route('**/api/parse-meal', (route) => route.fulfill({ json: { items: [
    { name: 'Boiled egg', quantity_description: '2 eggs', calories: 140, protein_g: 12, carbs_g: 1, fat_g: 10 },
    { name: 'Toast', quantity_description: '1 slice', calories: 90, protein_g: 3, carbs_g: 17, fat_g: 1 },
  ] } }))
  await start(page)
  await nav(page, 'Add').click()
  await page.getByRole('tab', { name: 'Describe' }).click()
  await page.getByRole('textbox').fill('two eggs and toast')
  await page.getByRole('button', { name: 'Split into foods' }).click()
  await page.getByRole('button', { name: 'Add all' }).click()
  await expect(eaten(page).getByRole('button', { name: /^Boiled egg 2 eggs/ })).toBeVisible()
  await expect(eaten(page).getByRole('button', { name: /^Toast/ })).toBeVisible()
  await page.locator('.toast').getByRole('button', { name: 'Undo' }).click()
  await expect(eaten(page).getByText('Nothing logged yet.')).toBeVisible()
})

test('a change the browser cannot store is announced, with a backup to hand', async ({ page }) => {
  await start(page)
  await expect(page.getByText(/could not be saved/)).toBeHidden()
  await page.evaluate(() => {
    const set = Storage.prototype.setItem
    Storage.prototype.setItem = function (key: string, value: string) {
      if (key === 'calorie-snap-entries') throw new DOMException('full', 'QuotaExceededError')
      set.call(this, key, value)
    }
  })
  await fillByHand(page, { name: 'Pear', grams: '100', kcal: '57' })
  await addIt(page)
  const warning = page.getByRole('alert').filter({ hasText: 'could not be saved' })
  await expect(warning).toBeVisible()
  const [file] = await Promise.all([page.waitForEvent('download'), warning.getByRole('button', { name: 'Download backup' }).click()])
  expect(file.suggestedFilename()).toMatch(/^calorie-snap-.*\.json$/)
})

test('two open tabs do not overwrite each other', async ({ page, context }) => {
  await start(page)
  const other = await context.newPage()
  await other.route(/openfoodfacts\.org|nal\.usda\.gov/, (route) => route.abort())
  await other.goto('/')
  await fillByHand(other, { name: 'Apple', grams: '100', kcal: '52' })
  await addIt(other)
  await expect(eaten(page).getByRole('button', { name: /^Apple/ })).toBeVisible()
  await fillByHand(page, { name: 'Pear', grams: '100', kcal: '57' })
  await addIt(page)
  await page.reload()
  await expect(eaten(page).getByRole('button', { name: /^Apple/ })).toBeVisible()
  await expect(eaten(page).getByRole('button', { name: /^Pear/ })).toBeVisible()
})

test('a forgotten meal can be logged for an earlier day', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-02T09:00:00'))
  await start(page)
  await fillByHand(page, { name: 'Curry', grams: '300', kcal: '150' })
  const sheet = page.getByRole('dialog')
  await sheet.getByRole('radio', { name: 'Dinner' }).click()
  await sheet.getByLabel('Date').fill('2026-12-03')
  await expect(sheet.getByRole('button', { name: /^Add to / })).toBeDisabled()
  await sheet.getByLabel('Date').fill('2026-12-01')
  await addIt(page)
  await expect(page.getByRole('status')).toContainText('Added to Dinner on 1 Dec: Curry')
  await expect(eaten(page).getByText('Nothing logged yet.')).toBeVisible()
  await nav(page, 'Week').click()
  await expect(page.getByRole('group', { name: /calories each day/i }).getByRole('button', { name: /1 December, 450 kcal/ })).toBeVisible()
})

test('an entry logged on the wrong day can be moved', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-02T09:00:00'))
  await start(page)
  await fillByHand(page, { name: 'Curry', grams: '300', kcal: '150' })
  await addIt(page)
  await eaten(page).getByRole('button', { name: /^Curry/ }).click()
  await expect(page.getByRole('dialog').getByLabel('Date')).toHaveValue('2026-12-02')
  await page.getByRole('dialog').getByLabel('Date').fill('2026-11-30')
  await page.getByRole('button', { name: 'Save changes' }).click()
  await expect(eaten(page).getByText('Nothing logged yet.')).toBeVisible()
  await page.reload()
  await nav(page, 'Week').click()
  await expect(page.getByRole('group', { name: /calories each day/i }).getByRole('button', { name: /30 November, 450 kcal/ })).toBeVisible()
})

test('an AI estimate can be halved or doubled before and after it is logged', async ({ page }) => {
  await page.route('**/api/analyze-food', (route) => route.fulfill({ json: { name: 'Pizza', amount: '2 slices', calories: 600, protein: 24, carbs: 70, fat: 22 } }))
  await start(page)
  await nav(page, 'Add').click()
  await page.getByRole('tab', { name: 'Photo' }).click()
  await page.locator('input[type=file]').setInputFiles({ name: 'p.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('x') })
  await page.getByRole('dialog').getByRole('button', { name: '× ½' }).click()
  await addIt(page)
  await eaten(page).getByRole('button', { name: /^Pizza 2 slices × 0\.5.*, 300 kcal\./ }).click()
  await page.getByRole('dialog').getByRole('button', { name: '× 2' }).click()
  await page.getByRole('button', { name: 'Save changes' }).click()
  await expect(eaten(page).getByRole('button', { name: /^Pizza .*600 kcal\./ })).toBeVisible()
})

test('a food the AI got wrong can be left out of the meal', async ({ page }) => {
  await page.route('**/api/parse-meal', (route) => route.fulfill({ json: { items: [
    { name: 'Boiled egg', quantity_description: '2 eggs', calories: 140, protein_g: 12, carbs_g: 1, fat_g: 10 },
    { name: 'Toast', quantity_description: '1 slice', calories: 90, protein_g: 3, carbs_g: 17, fat_g: 1 },
  ] } }))
  await start(page)
  await nav(page, 'Add').click()
  await page.getByRole('tab', { name: 'Describe' }).click()
  const split = page.getByRole('button', { name: /split/i })
  await expect(split).toBeDisabled()
  await page.locator('textarea').fill('two eggs')
  await split.click()
  await page.getByRole('checkbox', { name: /^Toast/ }).uncheck()
  await page.getByRole('button', { name: 'Add the 1 ticked' }).click()
  await expect(eaten(page).getByRole('button', { name: /^Boiled egg/ })).toBeVisible()
  await expect(eaten(page).getByRole('button', { name: /^Toast/ })).toBeHidden()
})
