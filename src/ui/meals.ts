import { t } from '../i18n'
import type { Nutrients } from '../domain/nutrition'
import type { EntrySource, MealType } from '../types'

/** A food waiting to be logged: either per-100 g values with a weight, or fixed values (AI estimates). */
export interface Pending {
  name: string
  brand?: string
  source: EntrySource
  code?: string
  per100g?: Nutrients
  grams?: number
  /** Measured in ml, with the drink criteria on its label. */
  drink?: boolean
  fixed?: Nutrients
  /** An estimate's portion in words, such as "2 slices". */
  amount?: string
  image?: string
}

export const MEALS: Array<[MealType, string]> = [
  ['breakfast', t('早餐')],
  ['lunch', t('午餐')],
  ['dinner', t('晚餐')],
  ['snack', t('加餐')],
]

/** "2 slices" twice is "2 slices × 2"; half of that is "2 slices" again. */
export function timesAmount(amount: string, times: number): string {
  const [, words, before] = amount.match(/^(.*) × ([\d.]+)$/) ?? [amount, amount, '1']
  const total = Number(before) * times
  return total === 1 ? words : `${words} × ${total}`
}
