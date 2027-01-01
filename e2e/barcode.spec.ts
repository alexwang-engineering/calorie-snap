import { expect, test } from '@playwright/test'

// The camera scanner on a browser without a native BarcodeDetector (Safari on
// iPhone, Firefox), so the ZXing WebAssembly fallback does the reading. The
// "camera" is a canvas stream showing an EAN-13 barcode drawn in the page.

const CODE = '5000112637922'

test.beforeEach(async ({ page }) => {
  await page.addInitScript((code: string) => {
    // e2e code has no DOM types, so the page's globals are reached untyped.
    const page = globalThis as any
    // Force the fallback path even where Chrome has a native detector.
    delete page.BarcodeDetector

    const L = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011']
    const G = L.map(p => [...p].map(b => (b === '0' ? '1' : '0')).reverse().join(''))
    const R = L.map(p => [...p].map(b => (b === '0' ? '1' : '0')).join(''))
    const PARITY = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL']
    const d = [...code].map(Number)
    let bits = '101'
    for (let i = 1; i <= 6; i++) bits += (PARITY[d[0]][i - 1] === 'L' ? L : G)[d[i]]
    bits += '01010'
    for (let i = 7; i <= 12; i++) bits += R[d[i]]
    bits += '101'

    page.navigator.mediaDevices.getUserMedia = async () => {
      const canvas = page.document.createElement('canvas')
      canvas.width = 640; canvas.height = 360
      const ctx = canvas.getContext('2d')
      const draw = () => {
        ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, 640, 360)
        ctx.fillStyle = '#000'
        const w = 4, x0 = (640 - bits.length * w) / 2
        for (let i = 0; i < bits.length; i++) if (bits[i] === '1') ctx.fillRect(x0 + i * w, 60, w, 240)
      }
      draw()
      setInterval(draw, 100)
      return canvas.captureStream(10)
    }
  }, CODE)
})

test('scanning a pack with the camera finds the food', async ({ page }) => {
  let looked = ''
  await page.route(/openfoodfacts\.org/, (route) => {
    looked = route.request().url()
    return route.fulfill({
      json: { product: { code: CODE, product_name: 'Digestive biscuits', brands: 'McVitie\'s', nutriments: { 'energy-kcal_100g': 488, fat_100g: 21, 'saturated-fat_100g': 9.8, carbohydrates_100g: 63, sugars_100g: 16, proteins_100g: 7, salt_100g: 0.9 }, serving_quantity: 15 } },
    })
  })
  await page.route(/nal\.usda\.gov/, (route) => route.abort())
  await page.goto('/')
  await page.getByRole('button', { name: 'Skip for now' }).click()
  await page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name: 'Add' }).click()
  await page.getByRole('tab', { name: 'Barcode' }).click()
  await page.getByRole('button', { name: 'Scan with camera' }).click()

  const sheet = page.getByRole('dialog')
  await expect(sheet).toContainText('Digestive biscuits', { timeout: 15_000 })
  expect(looked).toContain(`/product/${CODE}.json`)
  await expect(page.getByRole('textbox', { name: 'Barcode number' })).toHaveValue(CODE)
  // The camera is released once a code is read.
  await expect(page.locator('video')).toHaveClass(/is-hidden/)
})

test('a barcode typed by hand that is not in Open Food Facts says so', async ({ page }) => {
  await page.route(/openfoodfacts\.org/, (route) => route.fulfill({ status: 404, json: { status: 0 } }))
  await page.goto('/')
  await page.getByRole('button', { name: 'Skip for now' }).click()
  await page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name: 'Add' }).click()
  await page.getByRole('tab', { name: 'Barcode' }).click()
  await page.getByRole('textbox', { name: 'Barcode number' }).fill('4006381333931')
  await page.getByRole('button', { name: 'Look up' }).click()
  await expect(page.getByText(/This barcode is not in Open Food Facts/)).toBeVisible()
})

test('the camera can be closed, and is released when you leave while it is opening', async ({ page }) => {
  await page.addInitScript(() => {
    const page = globalThis as any
    page.tracks = []
    page.navigator.mediaDevices.getUserMedia = async () => {
      const canvas = page.document.createElement('canvas')
      canvas.getContext('2d').fillRect(0, 0, 9, 9) // a blank picture, so nothing is ever read
      const stream = canvas.captureStream(5)
      page.tracks.push(...stream.getTracks())
      await new Promise(done => page.setTimeout(done, page.slow ? 800 : 0))
      return stream
    }
  })
  const live = () => page.evaluate(() => (globalThis as any).tracks.filter((t: any) => t.readyState === 'live').length)
  await page.goto('/')
  await page.getByRole('button', { name: 'Skip for now' }).click()
  await page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name: 'Add' }).click()
  await page.getByRole('tab', { name: 'Barcode' }).click()
  await page.getByRole('button', { name: 'Scan with camera' }).click()
  await page.getByRole('button', { name: 'Close camera' }).click({ timeout: 15_000 })
  expect(await live()).toBe(0)
  await expect(page.getByRole('button', { name: 'Scan with camera' })).toBeVisible()

  await page.evaluate(() => { (globalThis as any).slow = true })
  await page.getByRole('button', { name: 'Scan with camera' }).click()
  await expect.poll(() => page.evaluate(() => (globalThis as any).tracks.length)).toBe(2)
  await page.getByRole('tab', { name: 'Search' }).click()
  await expect.poll(live).toBe(0)
})
