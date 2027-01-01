import { expect, it } from 'vitest'
import { dayText } from '../src/services/dayText'
import { migrateEntry } from '../src/services/logService'

it('writes one day as plain text, meal by meal', () => {
  const entry = (fields: object) => migrateEntry({ createdAt: '2026-12-01T12:00:00Z', ...fields })
  expect(dayText('2026-12-01', [
    entry({ name: 'Curry', meal: 'dinner', calories: 1450, protein: 30, carbs: 60.4, fat: 20, grams: 300 }),
    entry({ name: 'Cola', brand: 'Fizz', meal: 'lunch', calories: 139, carbs: 35, grams: 330, drink: true }),
    entry({ name: 'Toast', meal: 'lunch', calories: 90, amount: '1 slice' }),
  ], 2100).replace(/^(\w+),/, '$1') /* some systems write a comma after the weekday */).toBe(`Tuesday 1 December 2026
1,679 kcal, goal 2,100
Protein 30 g, Carbs 95 g, Fat 20 g

Lunch
- Cola, Fizz, 330 ml, 139 kcal
- Toast, 1 slice, 90 kcal

Dinner
- Curry, 300 g, 1,450 kcal`)
})
