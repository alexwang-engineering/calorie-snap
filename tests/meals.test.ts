import { expect, it } from 'vitest'
import { timesAmount } from '../src/ui/meals'

it('keeps one multiplier after the portion words', () => {
  expect(timesAmount('2 slices', 1)).toBe('2 slices')
  expect(timesAmount('2 slices', 1.5)).toBe('2 slices × 1.5')
  expect(timesAmount('2 slices × 1.5', 2)).toBe('2 slices × 3')
  expect(timesAmount('2 slices × 0.5', 2)).toBe('2 slices')
})
