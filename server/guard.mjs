import { isIP } from 'node:net'

const PUBLIC_PAGE = 'https://alexwang-engineering.github.io'
const LOCAL_HOSTS = ['localhost', '127.0.0.1', '[::1]']

/**
 * May a page from this origin use the proxy? Every request spends the owner's
 * API credit, so any other website open in the same browser must be refused.
 *
 * `packaged` is the Electron app: its page is a file, which sends "null". A
 * sandboxed frame on any website sends "null" too, so only Electron gets it.
 */
export function originAllowed(origin, host, { packaged = false } = {}) {
  if (!origin) return true // not a web page: curl, for example
  if (origin === 'null' || origin === 'file://') return packaged
  if (origin === 'capacitor://localhost' || origin === PUBLIC_PAGE) return true
  if (!URL.canParse(origin)) return false
  const url = new URL(origin)
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return false
  if (LOCAL_HOSTS.includes(url.hostname)) return true
  // On the home network the page comes from this server itself. Only a plain
  // address or a .local name counts: another name can be pointed at any address.
  return url.host === host && (isIP(url.hostname) !== 0 || url.hostname.endsWith('.local'))
}

const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif']
export const MAX_MEAL_TEXT = 2000

/** What is wrong with a photo request, or null. */
export function photoProblem(body) {
  const { imageBase64, mediaType } = body ?? {}
  if (typeof imageBase64 !== 'string' || !imageBase64) return 'imageBase64 is required.'
  if (!PHOTO_TYPES.includes(mediaType)) return `mediaType must be one of ${PHOTO_TYPES.join(', ')}.`
  return null
}

/** What is wrong with a described meal, or null. */
export function mealProblem(body) {
  const text = body?.text
  if (typeof text !== 'string' || !text.trim()) return "Body must include a 'text' string."
  if (text.length > MAX_MEAL_TEXT) return `Keep the description under ${MAX_MEAL_TEXT} characters.`
  return null
}

const amount = value => {
  const n = typeof value === 'number' || typeof value === 'string' ? parseFloat(value) : NaN
  return Number.isFinite(n) && n > 0 ? n : 0
}
const words = value => (typeof value === 'string' ? value.trim().slice(0, 120) : '')

/** The model's answer is outside data too: names become text, and amounts numbers that are not negative. */
export function cleanEstimate(raw) {
  return {
    name: words(raw?.name), amount: words(raw?.amount),
    calories: amount(raw?.calories), protein: amount(raw?.protein), carbs: amount(raw?.carbs), fat: amount(raw?.fat),
  }
}

export function cleanMeal(raw) {
  const items = Array.isArray(raw?.items) ? raw.items : []
  return {
    items: items.map(item => ({
      name: words(item?.name),
      quantity_description: words(item?.quantity_description),
      estimated_grams: amount(item?.estimated_grams),
      calories: amount(item?.calories), protein_g: amount(item?.protein_g), carbs_g: amount(item?.carbs_g), fat_g: amount(item?.fat_g),
      source: item?.source === 'open_food_facts' ? 'open_food_facts' : 'estimated',
    })).filter(item => item.name),
  }
}
