import { saltFromSodium, type Nutrients } from '../domain/nutrition'

/** A food from a database, always held per 100 g so labels can be coloured correctly. */
export interface FoodItem {
  name: string
  brand?: string
  source: 'openfoodfacts' | 'usda'
  code?: string
  per100g: Nutrients
  /** Grams, or ml for a drink. */
  portionGrams: number
  drink?: boolean
  portionLabel?: string
  image?: string
}

type Fetch = typeof fetch
/** A database that says nothing for this long counts as not answering. */
const TIMEOUT_MS = 12_000
const USDA_API_KEY = 'DEMO_KEY'

const num = (v: unknown): number | undefined => {
  const n = typeof v === 'string' ? parseFloat(v) : typeof v === 'number' ? v : NaN
  return Number.isFinite(n) ? n : undefined
}

/** Millilitres in a serving string such as "1 glass (250 ml)" or "33 cl". */
export function mlFromServing(serving: unknown): number | undefined {
  if (typeof serving !== 'string') return undefined
  const match = serving.match(/(\d+(?:[.,]\d+)?)\s*(ml|cl|l|litres?)\b/i)
  if (!match) return undefined
  const unit = match[2].toLowerCase()
  return parseFloat(match[1].replace(',', '.')) * (unit === 'ml' ? 1 : unit === 'cl' ? 10 : 1000)
}

/** Grams in a serving string such as "1 serving (40 g)" or "200 g". */
export function gramsFromServing(serving: unknown): number | undefined {
  if (typeof serving !== 'string') return undefined
  const match = serving.match(/(\d+(?:[.,]\d+)?)\s*g\b/i)
  return match ? parseFloat(match[1].replace(',', '.')) : undefined
}

export function offProductToFood(product: Record<string, unknown>, code?: string): FoodItem | null {
  const n = (product.nutriments ?? {}) as Record<string, unknown>
  const kcal = num(n['energy-kcal_100g']) ?? (num(n['energy_100g']) !== undefined ? num(n['energy_100g'])! / 4.184 : undefined)
  if (kcal === undefined) return null
  const sodium = num(n['sodium_100g'])
  const salt = num(n['salt_100g']) ?? (sodium === undefined ? undefined : saltFromSodium(sodium))
  const name = String(product.product_name ?? '').trim()
  if (!name) return null
  const grams = gramsFromServing(product.serving_size)
  const ml = mlFromServing(product.serving_size)
  // Packs of drinks are sold by volume; a serving given in grams settles it the other way.
  const drink = product.serving_quantity_unit === 'ml' || (grams === undefined && (ml !== undefined || product.product_quantity_unit === 'ml'))
  const portion = num(product.serving_quantity) ?? (drink ? ml : grams)
  return {
    name,
    brand: String(product.brands ?? '').split(',')[0]?.trim() || undefined,
    source: 'openfoodfacts',
    code: code ?? (typeof product.code === 'string' ? product.code : undefined),
    per100g: {
      kcal,
      protein: num(n['proteins_100g']) ?? 0,
      carbs: num(n['carbohydrates_100g']) ?? 0,
      fat: num(n['fat_100g']) ?? 0,
      sat: num(n['saturated-fat_100g']),
      sugars: num(n['sugars_100g']),
      salt,
    },
    portionGrams: portion && portion > 0 ? portion : drink ? 250 : 100,
    drink: drink || undefined,
    portionLabel: typeof product.serving_size === 'string' ? product.serving_size : undefined,
    image: typeof product.image_front_small_url === 'string' ? product.image_front_small_url : undefined,
  }
}

interface UsdaFood {
  description: string
  brandOwner?: string
  servingSize?: number
  servingSizeUnit?: string
  foodNutrients: Array<{ nutrientName: string; value: number; unitName?: string }>
}

/** Branded USDA names arrive in capitals: "CHEDDAR CHEESE" reads better as "Cheddar cheese". */
export function calmCapitals(name: string): string {
  return /[a-z]/.test(name) || !/[A-Z]{4}/.test(name) ? name : name[0] + name.slice(1).toLowerCase()
}

/** USDA search results give nutrients per 100 g; sodium is in mg. */
export function usdaToFood(food: UsdaFood): FoodItem | null {
  const get = (...names: string[]) => food.foodNutrients.find(x => names.includes(x.nutrientName))?.value
  // Some foods carry energy only in kJ, or only as an "Atwater" calculation.
  const energies = food.foodNutrients.filter(x => x.nutrientName.startsWith('Energy'))
  const inKj = (x: { unitName?: string }) => x.unitName?.toUpperCase() === 'KJ'
  const kcal = energies.find(x => !inKj(x))?.value
  const kj = energies.find(inKj)?.value
  const energy = kcal ?? (kj === undefined ? undefined : kj / 4.184)
  if (energy === undefined) return null
  const sodiumMg = get('Sodium, Na')
  // Branded foods use either "g"/"ml" or the codes "GRM"/"MLT".
  const unit = food.servingSizeUnit?.toLowerCase()
  const drink = unit === 'ml' || unit === 'mlt'
  const serving = drink || unit === 'g' || unit === 'grm' ? food.servingSize : undefined
  return {
    name: calmCapitals(food.description),
    brand: food.brandOwner && calmCapitals(food.brandOwner),
    source: 'usda',
    per100g: {
      kcal: energy,
      protein: get('Protein') ?? 0,
      carbs: get('Carbohydrate, by difference') ?? 0,
      fat: get('Total lipid (fat)') ?? 0,
      sat: get('Fatty acids, total saturated'),
      sugars: get('Total Sugars', 'Sugars, total including NLEA', 'Sugars, total'),
      salt: sodiumMg === undefined ? undefined : saltFromSodium(sodiumMg / 1000),
    },
    portionGrams: serving && serving > 0 ? serving : 100,
    drink: drink || undefined,
  }
}

export interface SearchResult {
  items: FoodItem[]
  /** Sources that failed, so the screen can say so instead of showing an empty list as "no food". */
  failed: Array<'openfoodfacts' | 'usda'>
}

/** `onPart` hears what has been found so far, so one slow database does not hold back the other. */
export async function searchFoods(query: string, fetchFn: Fetch = fetch, onPart?: (items: FoodItem[]) => void): Promise<SearchResult> {
  const q = query.trim()
  if (!q) return { items: [], failed: [] }
  const off = fetchFn(
    `https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(q)}&search_simple=1&json=1&page_size=8` +
      '&fields=code,product_name,brands,nutriments,serving_size,serving_quantity,serving_quantity_unit,product_quantity_unit,image_front_small_url',
      { signal: AbortSignal.timeout(TIMEOUT_MS) },
  ).then(async r => {
    if (!r.ok) throw new Error(String(r.status))
    const data = (await r.json()) as { products?: Array<Record<string, unknown>> }
    return (data.products ?? []).map(p => offProductToFood(p)).filter((x): x is FoodItem => x !== null)
  })
  const usda = fetchFn(
    `https://api.nal.usda.gov/fdc/v1/foods/search?query=${encodeURIComponent(q)}&pageSize=6&dataType=Survey%20(FNDDS),SR%20Legacy,Branded&api_key=${USDA_API_KEY}`,
    { signal: AbortSignal.timeout(TIMEOUT_MS) },
  ).then(async r => {
    if (!r.ok) throw new Error(String(r.status))
    const data = (await r.json()) as { foods?: UsdaFood[] }
    return (data.foods ?? []).map(usdaToFood).filter((x): x is FoodItem => x !== null)
  })
  const failed: SearchResult['failed'] = []
  const items: FoodItem[] = []
  const seen = new Set<string>()
  // In the order they answer, so nothing moves under your finger when the second one arrives.
  const take = (source: SearchResult['failed'][number], answer: Promise<FoodItem[]>) => answer.then(found => {
    for (const item of found) {
      const key = `${item.brand ?? ''}|${item.name}`.toLowerCase()
      if (seen.has(key)) continue
      seen.add(key)
      items.push(item)
    }
    if (items.length) onPart?.([...items])
  }, () => { failed.push(source) })
  await Promise.all([take('openfoodfacts', off), take('usda', usda)])
  return { failed, items }
}

export async function lookupBarcode(code: string, fetchFn: Fetch = fetch): Promise<FoodItem | null> {
  const response = await fetchFn(
    `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(code)}.json` +
      '?fields=code,product_name,brands,nutriments,serving_size,serving_quantity,serving_quantity_unit,product_quantity_unit,image_front_small_url',
      { signal: AbortSignal.timeout(TIMEOUT_MS) },
  )
  if (!response.ok && response.status !== 404) throw new Error(String(response.status))
  const data = (await response.json()) as { product?: Record<string, unknown> }
  return data.product ? offProductToFood(data.product, code) : null
}

type Search = (query: string, onPart?: (items: FoodItem[]) => void) => Promise<SearchResult>

/**
 * Remembers complete answers for this session, so typing the same word again
 * (or deleting back to it) does not spend another request. That matters for
 * USDA, which the web page calls with the rate-limited DEMO_KEY. Answers where
 * a source failed are not kept, so a retry can still succeed.
 */
export function makeCachedSearch(search: Search = (query, onPart) => searchFoods(query, fetch, onPart), limit = 40): Search {
  const cache = new Map<string, SearchResult>()
  return async (query, onPart) => {
    const key = query.trim().toLowerCase()
    const hit = cache.get(key)
    if (hit) return hit
    const result = await search(query, onPart)
    if (key && result.failed.length === 0) {
      cache.set(key, result)
      if (cache.size > limit) cache.delete(cache.keys().next().value as string)
    }
    return result
  }
}
