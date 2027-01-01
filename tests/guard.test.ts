import { describe, expect, it } from 'vitest'
// @ts-expect-error plain JavaScript module of the local server
import { cleanEstimate, cleanMeal, mealProblem, originAllowed, photoProblem } from '../server/guard.mjs'

describe('who may use the local AI server', () => {
  it('lets the app in, wherever it runs', () => {
    for (const origin of [undefined, 'http://127.0.0.1:5173', 'http://localhost:4173', 'https://localhost', 'capacitor://localhost', 'https://alexwang-engineering.github.io']) {
      expect(originAllowed(origin, '127.0.0.1:5174'), String(origin)).toBe(true)
    }
    expect(originAllowed('http://192.168.1.20:5174', '192.168.1.20:5174')).toBe(true)
    expect(originAllowed('http://my-mac.local:5174', 'my-mac.local:5174')).toBe(true)
    expect(originAllowed('null', '127.0.0.1:5174', { packaged: true })).toBe(true)
  })

  it('refuses every other website', () => {
    for (const origin of ['https://example.com', 'http://localhost.example.com', 'http://192.168.1.99', 'null', 'file://', 'nonsense', 'chrome-extension://abc']) {
      expect(originAllowed(origin, '127.0.0.1:5174'), origin).toBe(false)
    }
    // A name that points at this computer (DNS rebinding) matches the Host header, and is still refused.
    expect(originAllowed('http://evil.example:5174', 'evil.example:5174')).toBe(false)
  })
})

describe('what goes in and out of the AI server', () => {
  it('refuses requests it cannot use', () => {
    expect([photoProblem(undefined), photoProblem({ imageBase64: 'x', mediaType: 'text/html' })].every(Boolean)).toBe(true)
    expect(photoProblem({ imageBase64: 'x', mediaType: 'image/jpeg' })).toBeNull()
    expect([mealProblem(undefined), mealProblem({ text: '  ' }), mealProblem({ text: 'x'.repeat(2001) })].every(Boolean)).toBe(true)
    expect(mealProblem({ text: 'two eggs' })).toBeNull()
  })

  it('tidies what the model answers', () => {
    expect(cleanEstimate({ name: ' Pizza ', amount: 2, calories: '600 kcal', protein: -3, carbs: null, fat: 22 }))
      .toEqual({ name: 'Pizza', amount: '', calories: 600, protein: 0, carbs: 0, fat: 22 })
    expect(cleanMeal({ items: [{ name: 'Egg', calories: 70 }, { calories: 10 }, null] }).items.map((i: { name: string }) => i.name)).toEqual(['Egg'])
    expect(cleanMeal('sorry')).toEqual({ items: [] })
  })
})
