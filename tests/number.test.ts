import { expect, it } from 'vitest'
import { parseAmount } from '../src/domain/number'

it('reads amounts the way people type them', () => {
  expect(['12.5', '12,5', '12.', ',5', '1,250', '1,250.5', '0,125', '１２．５', ' 7 '].map(parseAmount))
    .toEqual([12.5, 12.5, 12, 0.5, 1250, 1250.5, 0.125, 12.5, 7])
  expect(parseAmount('  ')).toBeUndefined()
  for (const bad of ['abc', '12g', '1.2.3', '1e3', '.']) expect(parseAmount(bad)).toBeNaN()
})
