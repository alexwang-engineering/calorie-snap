import { expect, it } from 'vitest'
import { cmToFeet, feetToCm, kgToStone, stoneToKg } from '../src/domain/units'

it('keeps every height and weight the same through a round trip', () => {
  expect([feetToCm(5, 5), stoneToKg(10, 5)]).toEqual([165.1, 65.8])
  for (let inch = 40; inch <= 98; inch++) expect(cmToFeet(feetToCm(0, inch))).toEqual({ ft: Math.floor(inch / 12), inch: inch % 12 })
  for (let lb = 56; lb <= 660; lb++) expect(kgToStone(stoneToKg(0, lb))).toEqual({ st: Math.floor(lb / 14), lb: lb % 14 })
})
