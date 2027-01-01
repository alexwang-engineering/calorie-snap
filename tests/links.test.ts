import { expect, it } from 'vitest'
// @ts-expect-error plain JavaScript module of the desktop app
import { isWebLink } from '../electron/links.cjs'

it('hands only web pages to the system', () => {
  expect(['https://world.openfoodfacts.org/', 'http://example.com'].every(isWebLink)).toBe(true)
  expect(['file:///etc/passwd', 'javascript:alert(1)', 'smb://host/share', 'x-apple.systempreferences:', ''].some(isWebLink)).toBe(false)
})
