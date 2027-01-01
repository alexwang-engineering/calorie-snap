import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

// Automated WCAG A/AA checks on every screen, with food logged so the lists,
// calendar and year grid are filled in. axe finds only part of what matters
// (no substitute for using the app with a screen reader), but it catches
// regressions in names, contrast and structure.
const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22a', 'wcag22aa']

async function expectNoViolations(page: Page, state: string) {
  const result = await new AxeBuilder({ page })
    .withTags(WCAG)
    // WCAG 2.5.3 Label in Name: axe ships it as experimental, so the tags
    // alone leave it off.
    .options({ rules: { 'label-content-name-mismatch': { enabled: true } } })
    .analyze()
  const found = result.violations.map(v => ({ id: v.id, nodes: v.nodes.map(n => n.target.join(' ')) }))
  expect(found, `${state}: WCAG A/AA violations`).toEqual([])
}

const nav = (page: Page, name: 'Today' | 'Add' | 'Week') =>
  page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name })

async function logByHand(page: Page, name: string, kcal: string) {
  await nav(page, 'Add').click()
  await page.getByRole('tab', { name: 'By hand' }).click()
  await page.getByRole('textbox', { name: 'Name' }).fill(name)
  await page.getByRole('textbox', { name: 'Grams eaten' }).fill('1000')
  await page.getByRole('textbox', { name: 'Energy kcal' }).fill(String(Number(kcal) / 10))
  await page.getByRole('button', { name: 'Next: see the label' }).click()
}

for (const scheme of ['light', 'dark'] as const) {
  test(`every screen passes axe in ${scheme} mode`, async ({ page }) => {
    await page.route(/openfoodfacts\.org|nal\.usda\.gov/, route => route.abort())
    await page.emulateMedia({ colorScheme: scheme })
    await page.clock.setFixedTime(new Date('2026-11-30T12:00:00'))
    await page.goto('/')
    await expectNoViolations(page, 'welcome')
    await page.getByRole('button', { name: 'Skip for now' }).click()

    await logByHand(page, 'Pasta', '2000')
    await page.getByRole('dialog').getByRole('button', { name: /^Add to / }).click()
    await page.clock.setFixedTime(new Date('2026-12-01T12:00:00'))
    await page.reload()

    await logByHand(page, 'Soup', '250')
    await expectNoViolations(page, 'nutrition label dialog')
    await page.getByRole('dialog').getByRole('button', { name: /^Add to / }).click()

    await nav(page, 'Today').click()
    await expectNoViolations(page, 'today')

    await nav(page, 'Add').click()
    for (const tab of await page.getByRole('tab').allInnerTexts()) {
      await page.getByRole('tab', { name: tab.trim() }).click()
      await expectNoViolations(page, `add, ${tab.trim()} tab`)
    }

    await nav(page, 'Week').click()
    await expect(page.getByRole('heading', { name: 'The year at a glance' })).toBeVisible()
    await expectNoViolations(page, 'week')
    await page.getByRole('button', { name: '← Previous month' }).click()
    await page.getByRole('button', { name: /^30 2000 kcal/ }).click()
    await expectNoViolations(page, 'week, a day picked')
  })
}
