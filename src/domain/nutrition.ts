/**
 * UK nutrition rules used across the app. Each constant names its source.
 */

/** "Energy + 4" nutrients shown on UK front-of-pack labels (FSA/DHSC FoP guidance). */
export type LabelNutrient = 'fat' | 'sat' | 'sugars' | 'salt'
export const LABEL_NUTRIENTS: readonly LabelNutrient[] = ['fat', 'sat', 'sugars', 'salt']

/**
 * Reference intakes for an average adult, as printed on UK labels:
 * energy 8400 kJ / 2000 kcal, fat 70 g, saturates 20 g, carbohydrate 260 g,
 * total sugars 90 g, protein 50 g, salt 6 g (Open University reference intake table;
 * Regulation (EU) 1169/2011 Annex XIII Part B as retained in UK law).
 */
export const REFERENCE_INTAKE = {
  kcal: 2000,
  fat: 70,
  sat: 20,
  carbs: 260,
  sugars: 90,
  protein: 50,
  salt: 6,
} as const

export type Level = 'low' | 'medium' | 'high' | 'unknown'

/**
 * Traffic light thresholds for foods (not drinks), per 100 g, with the per-portion
 * "high" rule for portions over 100 g. Scottish Government, Supporting Healthy
 * Choices; British Heart Foundation; DHSC/FSA front-of-pack guidance.
 */
export const FOOD_THRESHOLDS: Record<LabelNutrient, { low: number; high: number; highPerPortion: number }> = {
  fat: { low: 3.0, high: 17.5, highPerPortion: 21 },
  sat: { low: 1.5, high: 5.0, highPerPortion: 6.0 },
  sugars: { low: 5.0, high: 22.5, highPerPortion: 27 },
  salt: { low: 0.3, high: 1.5, highPerPortion: 1.8 },
}

/**
 * The same for drinks, per 100 ml, with the per-portion rule for portions over
 * 150 ml. Scottish Government, Supporting Healthy Choices, tables 1a and 1b.
 */
export const DRINK_THRESHOLDS: typeof FOOD_THRESHOLDS = {
  fat: { low: 1.5, high: 8.75, highPerPortion: 10.5 },
  sat: { low: 0.75, high: 2.5, highPerPortion: 3 },
  sugars: { low: 2.5, high: 11.25, highPerPortion: 13.5 },
  salt: { low: 0.3, high: 0.75, highPerPortion: 0.9 },
}

/** Level for one nutrient: colour from the per-100 g value, and red if a portion over 100 g passes the per-portion limit. */
export function levelFor(nutrient: LabelNutrient, per100g: number | undefined, portionGrams?: number, drink = false): Level {
  if (per100g === undefined || !Number.isFinite(per100g)) return 'unknown'
  const t = (drink ? DRINK_THRESHOLDS : FOOD_THRESHOLDS)[nutrient]
  if (portionGrams !== undefined && portionGrams > (drink ? 150 : 100) && (per100g * portionGrams) / 100 > t.highPerPortion) return 'high'
  if (per100g <= t.low) return 'low'
  if (per100g > t.high) return 'high'
  return 'medium'
}

export interface Nutrients {
  kcal: number
  protein: number
  carbs: number
  fat: number
  sat?: number
  sugars?: number
  salt?: number
}

/** Values for a portion from per-100 g values. Missing nutrients stay missing rather than becoming zero. */
export function forPortion(per100g: Nutrients, grams: number): Nutrients {
  const f = grams / 100
  const scale = (v: number | undefined) => (v === undefined ? undefined : v * f)
  return {
    kcal: per100g.kcal * f,
    protein: per100g.protein * f,
    carbs: per100g.carbs * f,
    fat: per100g.fat * f,
    sat: scale(per100g.sat),
    sugars: scale(per100g.sugars),
    salt: scale(per100g.salt),
  }
}

export interface DayTotals extends Required<Nutrients> {
  /** Entries that did not report a nutrient, so its total is a lower bound. */
  missing: Partial<Record<LabelNutrient, number>>
}

export function totals(items: readonly Nutrients[]): DayTotals {
  const out: DayTotals = { kcal: 0, protein: 0, carbs: 0, fat: 0, sat: 0, sugars: 0, salt: 0, missing: {} }
  for (const item of items) {
    out.kcal += item.kcal
    out.protein += item.protein
    out.carbs += item.carbs
    out.fat += item.fat
    for (const key of ['sat', 'sugars', 'salt'] as const) {
      const v = item[key]
      if (v === undefined) out.missing[key] = (out.missing[key] ?? 0) + 1
      else out[key] += v
    }
  }
  return out
}

/** Percentage of the adult reference intake, as UK labels print it. */
export function percentOfRI(nutrient: keyof typeof REFERENCE_INTAKE, amount: number): number {
  return Math.round((amount / REFERENCE_INTAKE[nutrient]) * 100)
}

/** Salt is sodium x 2.5 (Regulation (EU) 1169/2011 Annex I, point 11). */
export const saltFromSodium = (sodiumGrams: number) => sodiumGrams * 2.5
