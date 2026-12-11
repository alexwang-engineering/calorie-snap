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
  fixed?: Nutrients
  note?: string
  image?: string
}

export const MEALS: Array<[MealType, string]> = [
  ['breakfast', t('早餐')],
  ['lunch', t('午餐')],
  ['dinner', t('晚餐')],
  ['snack', t('加餐')],
]

