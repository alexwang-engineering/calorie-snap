import { parseAmount } from '../domain/number'
import { t } from '../i18n'
import type { Pending } from './meals'

/** The number fields of the "by hand" form, with the names shown above them. */
export const MANUAL_FIELDS = [
  ['grams', t('吃了多少克')],
  ['kcal', t('能量 千卡')],
  ['fat', t('脂肪 克')],
  ['sat', t('饱和脂肪 克')],
  ['carbs', t('碳水 克')],
  ['sugars', t('糖 克')],
  ['protein', t('蛋白质 克')],
  ['salt', t('盐 克')],
] as const

/** Checks a label typed by hand: the food to log, or what to put right first. */
export function readManual(get: (field: string) => string): { food: Pending } | { error: string } {
  const v: Record<string, number | undefined> = {}
  for (const [key, label] of MANUAL_FIELDS) {
    const n = parseAmount(get(key))
    if (n !== undefined && !(n >= 0)) return { error: t('“{field}”要填数字，例如 12.5。', { field: label }) }
    if (key !== 'grams' && key !== 'kcal' && n !== undefined && n > 100) return { error: t('“{field}”是每 100 克的量，不会超过 100。', { field: label }) }
    v[key] = n
  }
  const name = get('name').trim()
  if (!name || !v.grams || v.kcal === undefined) return { error: t('请填写名称、克数和每 100 克的千卡。') }
  // Pure fat is about 900 kcal per 100 g, so more than that is the kJ figure.
  if (v.kcal > 950) return { error: t('每 100 克最多大约 900 千卡。请填标着 kcal 的数字，不是 kJ。') }
  if (v.fat !== undefined && v.sat !== undefined && v.sat > v.fat) return { error: t('饱和脂肪是脂肪的一部分，不会比脂肪多。') }
  if (v.carbs !== undefined && v.sugars !== undefined && v.sugars > v.carbs) return { error: t('糖是碳水的一部分，不会比碳水多。') }
  return {
    food: {
      name, source: 'manual', grams: v.grams, drink: get('drink') === 'on' || undefined,
      per100g: { kcal: v.kcal, protein: v.protein ?? 0, carbs: v.carbs ?? 0, fat: v.fat ?? 0, sat: v.sat, sugars: v.sugars, salt: v.salt },
    },
  }
}
