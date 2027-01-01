import { describe, expect, it, vi } from 'vitest'
import { forPortion, levelFor, percentOfRI, totals } from '../src/domain/nutrition'
import { calmCapitals, gramsFromServing, lookupBarcode, offProductToFood, searchFoods, usdaToFood } from '../src/services/foodData'

// Heinz Beanz in a rich tomato sauce, Open Food Facts 5000157024671, per 100 g.
const beanz = { product_name: 'Beanz in a rich tomato sauce', brands: 'Heinz', serving_size: '0.5 can (207 g)',
  nutriments: { 'energy-kcal_100g': 81, fat_100g: 0.4, 'saturated-fat_100g': 0.2, sugars_100g: 10.3, salt_100g: 0.6, proteins_100g: 4.8, carbohydrates_100g: 15.5 } }

describe('UK front-of-pack levels', () => {
  it('uses the per-100 g thresholds for foods', () => {
    expect(levelFor('fat', 3)).toBe('low')
    expect(levelFor('fat', 3.1)).toBe('medium')
    expect(levelFor('fat', 17.6)).toBe('high')
    expect(levelFor('salt', 0.3)).toBe('low')
    expect(levelFor('salt', 1.6)).toBe('high')
    expect(levelFor('sugars', 10.3)).toBe('medium')
    expect(levelFor('sat', undefined)).toBe('unknown')
  })

  it('turns a large portion red when it passes the per-portion limit', () => {
    // 15 g sugars per 100 g is medium, but 200 g gives 30 g, over the 27 g per-portion limit.
    expect(levelFor('sugars', 15, 200)).toBe('high')
    expect(levelFor('sugars', 15, 100)).toBe('medium')
  })

  it('works out a portion and the percentage of the reference intake', () => {
    const food = offProductToFood(beanz)!
    const p = forPortion(food.per100g, 207)
    expect(p.kcal).toBeCloseTo(167.67, 1)
    expect(p.sugars).toBeCloseTo(21.32, 1)
    expect(percentOfRI('kcal', p.kcal)).toBe(8)
    expect(percentOfRI('salt', p.salt!)).toBe(21)
  })

  it('keeps missing nutrients visible in day totals instead of counting them as zero', () => {
    const day = totals([{ kcal: 100, protein: 1, carbs: 1, fat: 1, sat: 1, sugars: 2, salt: 0.1 }, { kcal: 50, protein: 1, carbs: 1, fat: 1 }])
    expect(day.kcal).toBe(150)
    expect(day.sat).toBe(1)
    expect(day.missing).toEqual({ sat: 1, sugars: 1, salt: 1 })
  })
})

describe('food data', () => {
  it('reads Open Food Facts per 100 g and the portion from the serving size', () => {
    const food = offProductToFood(beanz, '5000157024671')!
    expect(food.portionGrams).toBe(207)
    expect(food.per100g.salt).toBe(0.6)
    expect(food.code).toBe('5000157024671')
    expect(gramsFromServing('1 serving (40 g)')).toBe(40)
  })

  it('derives salt from sodium when salt is absent (salt = sodium x 2.5)', () => {
    const food = offProductToFood({ product_name: 'Test', nutriments: { 'energy-kcal_100g': 10, sodium_100g: 0.4 } })!
    expect(food.per100g.salt).toBeCloseTo(1.0, 6)
  })

  it('converts USDA sodium in mg to salt in g', () => {
    const food = usdaToFood({ description: 'Bananas, raw', foodNutrients: [
      { nutrientName: 'Energy', value: 89, unitName: 'KCAL' },
      { nutrientName: 'Sodium, Na', value: 1, unitName: 'MG' },
    ] })
    expect(food.per100g.kcal).toBe(89)
    expect(food.per100g.salt).toBeCloseTo(0.0025, 6)
  })

  it('reports which database failed instead of pretending there was no food', async () => {
    const fetchFn = vi.fn(async (url: string) => {
      if (url.includes('openfoodfacts')) return new Response('busy', { status: 503 })
      return new Response(JSON.stringify({ foods: [{ description: 'Bananas, raw', foodNutrients: [{ nutrientName: 'Energy', value: 89, unitName: 'KCAL' }] }] }))
    }) as unknown as typeof fetch
    const result = await searchFoods('banana', fetchFn)
    expect(result.failed).toEqual(['openfoodfacts'])
    expect(result.items.map(i => i.name)).toEqual(['Bananas, raw'])
  })

  it('returns null for an unknown barcode', async () => {
    const fetchFn = vi.fn(async () => new Response(JSON.stringify({ status: 0 }), { status: 404 })) as unknown as typeof fetch
    expect(await lookupBarcode('0000', fetchFn)).toBeNull()
  })
})

describe('drinks', () => {
  it('are judged per 100 ml, with their own portion rule', () => {
    expect(levelFor('sugars', 10.6)).toBe('medium')
    expect(levelFor('sugars', 11.3, undefined, true)).toBe('high')
    expect(levelFor('sugars', 2.6, 100, true)).toBe('medium')
    expect(levelFor('sugars', 10.6, 150, true)).toBe('medium')
    expect(levelFor('sugars', 10.6, 330, true)).toBe('high')
  })

  it('are recognised from a serving or pack measured by volume', () => {
    const product = (extra: object) => offProductToFood({ product_name: 'X', nutriments: { 'energy-kcal_100g': 42 }, ...extra })!
    expect(product({ serving_size: '1 can (330 ml)' })).toMatchObject({ drink: true, portionGrams: 330 })
    expect(product({ serving_size: '33 cl' })).toMatchObject({ drink: true, portionGrams: 330 })
    expect(product({ serving_quantity: 200, serving_quantity_unit: 'ml' })).toMatchObject({ drink: true, portionGrams: 200 })
    expect(product({ product_quantity_unit: 'ml' })).toMatchObject({ drink: true, portionGrams: 250 })
    expect(product({ serving_size: '30 g', product_quantity_unit: 'ml' })).toMatchObject({ drink: undefined, portionGrams: 30 })
    expect(product({ serving_size: '1 slice (40 g)' }).drink).toBeUndefined()
    expect(usdaToFood({ description: 'Cola', servingSize: 355, servingSizeUnit: 'MLT', foodNutrients: [{ nutrientName: 'Energy', value: 42 }] })).toMatchObject({ drink: true, portionGrams: 355 })
  })
})

it('USDA energy is read from kJ when that is all there is, and a food with none is left out', () => {
  const food = (...foodNutrients: Array<{ nutrientName: string; value: number; unitName?: string }>) => usdaToFood({ description: 'Oats', foodNutrients })
  expect(food({ nutrientName: 'Energy', value: 1590, unitName: 'kJ' })?.per100g.kcal).toBeCloseTo(380, 0)
  expect(food({ nutrientName: 'Energy', value: 1590, unitName: 'kJ' }, { nutrientName: 'Energy', value: 379, unitName: 'KCAL' })?.per100g.kcal).toBe(379)
  expect(food({ nutrientName: 'Energy (Atwater General Factors)', value: 382, unitName: 'KCAL' })?.per100g.kcal).toBe(382)
  expect(food({ nutrientName: 'Protein', value: 13 })).toBeNull()
})

it('names in capitals are calmed, short ones and mixed ones are left alone', () => {
  expect(['CHEDDAR CHEESE, MATURE', 'Milk, UHT', 'BLT', '牛奶'].map(calmCapitals)).toEqual(['Cheddar cheese, mature', 'Milk, UHT', 'BLT', '牛奶'])
})
