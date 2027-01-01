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

test("Android's Back closes the food sheet instead of leaving the app", async ({ page }) => {
  await page.addInitScript(() => {
    const page = globalThis as any
    page.watchers = []
    page.CloseWatcher = class {
      onclose: (() => void) | null = null
      constructor() { page.watchers.push(this) }
      destroy() { page.watchers = page.watchers.filter((w: unknown) => w !== this) }
    }
  })
  const watchers = () => page.evaluate(() => (globalThis as any).watchers.length)
  await start(page)
  expect(await watchers()).toBe(0)
  await fillByHand(page, { name: 'Apple', grams: '100', kcal: '52' })
  await expect(page.getByRole('dialog')).toBeVisible()
  expect(await watchers()).toBe(1)
  await page.evaluate(() => (globalThis as any).watchers[0].onclose())
  await expect(page.getByRole('dialog')).toBeHidden()
  expect(await watchers()).toBe(0)
  await fillByHand(page, { name: 'Apple', grams: '100', kcal: '52' })
  await addIt(page)
  await expect(eaten(page).getByRole('button', { name: /^Apple/ })).toBeVisible()
})

test('after a month without a backup, Today offers one', async ({ page }) => {
  await page.addInitScript(() => {
    const page = globalThis as any
    page.localStorage.setItem('cs_setup_skipped', '1')
    page.localStorage.setItem('calorie-snap-entries', JSON.stringify(Array.from({ length: 30 }, (_, i) => ({ id: String(i), name: 'Tea', calories: 2, meal: 'snack', createdAt: '2026-10-01T12:00:00.000Z' }))))
  })
  await page.goto('/')
  const reminder = page.getByRole('region', { name: 'Backup reminder' })
  await expect(reminder).toContainText('Your 30 entries')
  await Promise.all([page.waitForEvent('download'), reminder.getByRole('button', { name: 'Download backup' }).click()])
  await expect(reminder).toBeHidden()
  await nav(page, 'Week').click()
  await expect(page.getByText('backed up today')).toBeVisible()
  await page.reload()
  await expect(reminder).toBeHidden()
})

test('a food can be found anywhere in the log and opened', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-03-01T12:00:00'))
  await start(page)
  await fillByHand(page, { name: 'Birthday cake', grams: '100', kcal: '400' })
  await addIt(page)
  await page.clock.setFixedTime(new Date('2026-12-02T12:00:00'))
  await page.reload()
  await nav(page, 'Week').click()
  const find = page.getByRole('region', { name: 'Find in your log' })
  await find.getByRole('searchbox').fill('CAKE birth')
  await expect(find.getByRole('status')).toHaveText('logged once')
  await find.getByRole('button', { name: /^Birthday cake.*1 Mar 2026.*400 kcal/ }).click()
  await expect(page.getByRole('dialog', { name: 'Birthday cake' }).getByLabel('Date')).toHaveValue('2026-03-01')
  await page.keyboard.press('Escape')
  await find.getByRole('searchbox').fill('soup')
  await expect(find.getByRole('status')).toHaveText('Not in your log.')
})

test('an entry can be renamed', async ({ page }) => {
  await start(page)
  await fillByHand(page, { name: 'Bnana', grams: '100', kcal: '89' })
  await expect(page.getByRole('dialog').getByRole('textbox', { name: 'Name' })).toBeHidden()
  await addIt(page)
  await eaten(page).getByRole('button', { name: /^Bnana/ }).click()
  await page.getByRole('dialog').getByRole('textbox', { name: 'Name' }).fill(' Banana ')
  await page.getByRole('button', { name: 'Save changes' }).click()
  await expect(eaten(page).getByRole('button', { name: /^Banana 100 g.*, 89 kcal/ })).toBeVisible()
})

test('a broken screen offers a way back and a backup', async ({ page }) => {
  await start(page)
  await fillByHand(page, { name: 'Apple', grams: '100', kcal: '52' })
  await addIt(page)
  await page.evaluate(() => {
    Date.prototype.toLocaleDateString = () => { throw new Error('made up for this test') }
    const page = globalThis as any
    page.document.querySelector('nav button:last-child').click()
  })
  await expect(page.getByRole('heading', { name: 'Something went wrong' })).toBeVisible()
  await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download backup' }).click()])
  await page.getByRole('button', { name: 'Open again' }).click()
  await expect(eaten(page).getByRole('button', { name: /^Apple/ })).toBeVisible()
})

test('a picked day shows its nutrition label', async ({ page }) => {
  await start(page)
  await fillByHand(page, { name: 'Apple', grams: '100', kcal: '500' })
  await addIt(page)
  await nav(page, 'Week').click()
  await page.getByRole('group', { name: /calories each day/i }).getByRole('button', { name: /500 kcal/ }).click()
  await expect(page.locator('.day-detail').getByRole('group', { name: 'Nutrition label' })).toContainText('25%')
  await page.locator('.month').getByRole('button', { name: /500 kcal/ }).click()
  await expect(page.locator('.month .day-detail').getByRole('group', { name: 'Nutrition label' })).toContainText('25%')
})

test('a day can be shared, or copied where there is no share sheet', async ({ page }) => {
  await page.addInitScript(() => {
    const page = globalThis as any
    Object.defineProperty(page.navigator, 'share', { value: undefined, writable: true })
    Object.defineProperty(page.navigator, 'clipboard', { value: { writeText: async (text: string) => { page.copied = text } } })
  })
  await start(page)
  await fillByHand(page, { name: 'Apple', grams: '100', kcal: '500' })
  await addIt(page)
  await nav(page, 'Week').click()
  await page.getByRole('group', { name: /calories each day/i }).getByRole('button', { name: /500 kcal/ }).click()
  await page.getByRole('button', { name: 'Share this day' }).click()
  await expect(page.locator('.toast')).toContainText('This day has been copied')
  expect(await page.evaluate(() => (globalThis as any).copied)).toContain('- Apple, 100 g, 500 kcal')
  await page.evaluate(() => { const page = globalThis as any; page.navigator.share = async ({ text }: { text: string }) => { page.shared = text } })
  await page.getByRole('button', { name: 'Share this day' }).click()
  await expect.poll(() => page.evaluate(() => (globalThis as any).shared)).toContain('goal 2,100')
})
