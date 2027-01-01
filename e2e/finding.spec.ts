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

const eaten = (page: Page) => page.getByRole('region', { name: 'Eaten today' })
const addIt = (page: Page) => page.getByRole('dialog').getByRole('button', { name: /^Add to / }).click()

const food = (name: string, extra: object = {}) => ({ code: '5000000000001', product_name: name, nutriments: { 'energy-kcal_100g': 42, sugars_100g: 10.6, fat_100g: 0 }, ...extra })

async function stubOff(page: Page, products: object[]) {
  await page.route(/openfoodfacts\.org/, (route) => route.fulfill({ json: { products, product: products[0] } }))
  await page.route(/nal\.usda\.gov/, (route) => route.fulfill({ json: { foods: [] } }))
}

test('a drink is measured in ml and judged by the drink criteria', async ({ page }) => {
  await stubOff(page, [food('Cola', { serving_size: '330 ml' })])
  await start(page)
  await nav(page, 'Add').click()
  await page.getByRole('searchbox').fill('cola')
  await page.getByRole('button', { name: /^Cola 42 kcal \/ 100 ml/ }).click()
  const sheet = page.getByRole('dialog')
  await expect(sheet.getByRole('textbox', { name: 'Millilitres' })).toHaveValue('330')
  await expect(sheet.locator('.fop__cell--high')).toContainText('Sugars')
  await addIt(page)
  await expect(eaten(page).getByRole('button', { name: /^Cola 330 ml.*, 139 kcal\./ })).toBeVisible()
  await page.reload()
  await expect(eaten(page).getByRole('button', { name: /^Cola 330 ml/ })).toBeVisible()
})

test('a drink typed by hand is logged in ml', async ({ page }) => {
  await start(page)
  await nav(page, 'Add').click()
  await page.getByRole('tab', { name: 'By hand' }).click()
  await page.getByRole('textbox', { name: 'Name' }).fill('Squash')
  await page.getByRole('textbox', { name: 'Grams eaten' }).fill('200')
  await page.getByRole('textbox', { name: 'Energy kcal' }).fill('20')
  await page.getByRole('checkbox', { name: /This is a drink/ }).check()
  await page.getByRole('button', { name: 'Next: see the label' }).click()
  await addIt(page)
  await expect(eaten(page).getByRole('button', { name: /^Squash 200 ml.*, 40 kcal\./ })).toBeVisible()
})

test('a failed search can be tried again with one tap', async ({ page }) => {
  await start(page)
  await nav(page, 'Add').click()
  await page.getByRole('searchbox').fill('cola')
  await page.getByRole('searchbox').press('Enter')
  await expect(page.getByRole('alert')).toContainText('Neither food database')
  await stubOff(page, [food('Cola')])
  await page.getByRole('button', { name: 'Search again' }).click()
  await expect(page.getByRole('button', { name: /^Cola/ })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Search again' })).toBeHidden()
})

test('a mistyped barcode is caught before it is looked up', async ({ page }) => {
  await start(page)
  await nav(page, 'Add').click()
  await page.getByRole('tab', { name: 'Barcode' }).click()
  const code = page.getByRole('textbox', { name: 'Barcode number' })
  await code.fill('5000157024672')
  await page.getByRole('button', { name: 'Look up' }).click()
  await expect(page.getByText('One digit of this barcode is wrong.')).toBeVisible()
  await stubOff(page, [food('Beans')])
  await code.fill('5 000157 024671')
  await page.getByRole('button', { name: 'Look up' }).click()
  await expect(page.getByRole('dialog', { name: 'Beans' })).toBeVisible()
})

test('a pack logged before is found by its barcode without the network', async ({ page }) => {
  await stubOff(page, [food('Beans', { serving_quantity: 200 })])
  await start(page)
  const lookUp = async () => {
    await nav(page, 'Add').click()
    await page.getByRole('tab', { name: 'Barcode' }).click()
    await page.getByRole('textbox', { name: 'Barcode number' }).fill('5000157024671')
    await page.getByRole('button', { name: 'Look up' }).click()
  }
  await lookUp()
  await page.getByRole('dialog').getByRole('textbox', { name: 'Grams' }).fill('135')
  await addIt(page)
  await page.route(/openfoodfacts\.org/, (route) => route.abort())
  await lookUp()
  await expect(page.getByRole('dialog', { name: 'Beans' }).getByRole('textbox', { name: 'Grams' })).toHaveValue('135')
})

test('a large photo is made smaller before it is sent', async ({ page }) => {
  let sent = { imageBase64: '', mediaType: '' }
  await page.route('**/api/analyze-food', (route) => {
    sent = route.request().postDataJSON()
    return route.fulfill({ json: { name: 'Pizza', amount: '2 slices', calories: 600, protein: 24, carbs: 70, fat: 22 } })
  })
  await start(page)
  const png = await page.evaluate(() => {
    const canvas = (globalThis as any).document.createElement('canvas')
    canvas.width = 4000; canvas.height = 3000
    canvas.getContext('2d').fillRect(0, 0, 50, 50)
    return canvas.toDataURL('image/png').split(',')[1] as string
  })
  await nav(page, 'Add').click()
  await page.getByRole('tab', { name: 'Photo' }).click()
  await page.locator('input[type=file]').setInputFiles({ name: 'p.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') })
  await expect(page.getByRole('dialog', { name: 'Pizza' })).toBeVisible()
  expect(sent.mediaType).toBe('image/jpeg')
  const size = await page.evaluate(async (data) => {
    const page = globalThis as any
    const picture = await page.createImageBitmap(await (await page.fetch(`data:image/jpeg;base64,${data}`)).blob())
    return [picture.width, picture.height]
  }, sent.imageBase64)
  expect(size).toEqual([1568, 1176])
})

test('a photo without food says so instead of logging nothing', async ({ page }) => {
  await page.route('**/api/analyze-food', (route) => route.fulfill({ json: { name: 'Unknown food', amount: '1 serving', calories: 0, protein: 0, carbs: 0, fat: 0 } }))
  await start(page)
  await nav(page, 'Add').click()
  await page.getByRole('tab', { name: 'Photo' }).click()
  await page.locator('input[type=file]').setInputFiles({ name: 'p.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('x') })
  await expect(page.getByText('No food was recognised in this photo.')).toBeVisible()
  await expect(page.getByRole('dialog')).toBeHidden()
})

test('one slow database does not hold back the other', async ({ page }) => {
  await stubOff(page, [food('Cola')])
  let answer = () => {}
  const held = new Promise<void>((resolve) => { answer = resolve })
  await page.route(/nal\.usda\.gov/, async (route) => {
    await held
    await route.fulfill({ json: { foods: [{ description: 'Cola, diet', foodNutrients: [{ nutrientName: 'Energy', unitName: 'KCAL', value: 2 }] }] } })
  })
  await start(page)
  await nav(page, 'Add').click()
  await page.getByRole('searchbox').fill('cola')
  const names = page.locator('.results b')
  await expect(names).toHaveText(['Cola'])
  await expect(page.getByText('Searching…')).toBeVisible()
  answer()
  await expect(names).toHaveText(['Cola', 'Cola, diet'])
  await expect(page.getByText('Searching…')).toBeHidden()
})

test('a photo can come from the camera or the library, one at a time', async ({ page }) => {
  let answer = () => {}
  const held = new Promise<void>((resolve) => { answer = resolve })
  await page.route('**/api/analyze-food', async (route) => {
    await held
    await route.fulfill({ json: { name: 'Pizza', amount: '2 slices', calories: 600, protein: 24, carbs: 70, fat: 22 } })
  })
  await start(page)
  await nav(page, 'Add').click()
  await page.getByRole('tab', { name: 'Photo' }).click()
  const input = page.locator('input[type=file]')
  await expect(input).not.toHaveAttribute('capture')
  await input.setInputFiles({ name: 'p.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('x') })
  await expect(input).toBeDisabled()
  answer()
  await expect(page.getByRole('dialog', { name: 'Pizza' })).toBeVisible()
})
