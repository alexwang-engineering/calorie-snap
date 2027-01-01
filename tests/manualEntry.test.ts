import { expect, it } from 'vitest'
import { readManual } from '../src/ui/manualEntry'

const read = (fields: Record<string, string>) => readManual(key => ({ name: 'Bar', grams: '50', kcal: '400', ...fields })[key as 'name'] ?? '')

it('reads a label, with decimal commas, and leaves unknown values out', () => {
  expect(read({ fat: '12,5', salt: '0.3' })).toEqual({ food: {
    name: 'Bar', source: 'manual', grams: 50,
    per100g: { kcal: 400, protein: 0, carbs: 0, fat: 12.5, sat: undefined, sugars: undefined, salt: 0.3 },
  } })
})

it('says what to put right instead of saving a wrong number', () => {
  const error = (fields: Record<string, string>) => (read(fields) as { error: string }).error
  expect(error({ name: ' ' })).toMatch(/Enter a name/)
  expect(error({ grams: '0' })).toMatch(/Enter a name/)
  expect(error({ protein: '5g' })).toMatch(/"Protein g" needs a number/)
  expect(error({ fat: '-1' })).toMatch(/needs a number/)
  expect(error({ carbs: '450' })).toMatch(/per 100 g/)
  expect(error({ kcal: '1680' })).toMatch(/not kJ/)
  expect(error({ fat: '3', sat: '5' })).toMatch(/part of the fat/)
  expect(error({ carbs: '3', sugars: '5' })).toMatch(/part of the carb/)
})
