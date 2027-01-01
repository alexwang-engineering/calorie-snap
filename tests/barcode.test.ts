import { expect, it } from 'vitest'
import { barcodeProblem, cleanBarcode, sameBarcode } from '../src/domain/barcode'

it('checks a typed barcode', () => {
  expect(cleanBarcode(' 5 000157-024671 ')).toBe('5000157024671')
  expect(['5000157024671', '4006381333931', '036000291452', '12345670'].map(barcodeProblem)).toEqual([null, null, null, null])
  expect(barcodeProblem('5000157024672')).toBe('digit')
  expect(barcodeProblem('5000517024671')).toBe('digit')
  expect(['', '12345', 'abc', '123456789'].map(barcodeProblem)).toEqual(['length', 'length', 'length', 'length'])
  expect(sameBarcode('0036000291452', '036000291452')).toBe(true)
})
