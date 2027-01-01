import type { EntrySource, LogEntry, MealType } from '../types'

export const ENTRIES_KEY =  'calorie-snap-entries'
const FAVORITES_KEY = 'calorie-snap-favorites'
const DAMAGED_KEY   = 'calorie-snap-entries-damaged'

// ── Source migration ─────────────────────────────────────────

function migrateSource(raw: unknown): EntrySource {
  if (raw === 'barcode') return 'openfoodfacts'   // old name → new name
  if (raw === 'manual' || raw === 'usda' || raw === 'openfoodfacts' || raw === 'photo') {
    return raw
  }
  return 'manual'
}

function migrateMeal(raw: unknown): MealType {
  if (raw === 'breakfast' || raw === 'lunch' || raw === 'dinner' || raw === 'snack') {
    return raw
  }
  return 'lunch'
}

// ── Entry migration ──────────────────────────────────────────

/**
 * Converts any raw object (old MealEntry or new LogEntry) to LogEntry.
 * Conservative: never throws, always returns something usable.
 * Old fields are preserved; new fields get safe defaults if absent.
 */
export function migrateEntry(raw: Record<string, unknown>): LogEntry {
  const name      = typeof raw.name === 'string' && raw.name ? raw.name : 'Unknown food'
  const calories  = Number.isFinite(Number(raw.calories))  ? Number(raw.calories)  : 0
  const protein   = Number.isFinite(Number(raw.protein))   ? Number(raw.protein)   : 0
  const carbs     = Number.isFinite(Number(raw.carbs))     ? Number(raw.carbs)     : 0
  const fat       = Number.isFinite(Number(raw.fat))       ? Number(raw.fat)       : 0

  // Serving fields: keep legacy 'amount' string as-is, add new fields if present
  const amount      = typeof raw.amount === 'string' ? raw.amount : undefined
  const servingSize = Number.isFinite(Number(raw.servingSize)) ? Number(raw.servingSize) : undefined
  const servingUnit = typeof raw.servingUnit === 'string' ? raw.servingUnit : undefined
  const quantity    = Number.isFinite(Number(raw.quantity)) && Number(raw.quantity) > 0
    ? Number(raw.quantity)
    : undefined

  // Date: prefer explicit date field, fall back to slicing createdAt
  const readable = (v: unknown): v is string => typeof v === 'string' && !Number.isNaN(Date.parse(v))
  const createdAt = readable(raw.createdAt) ? raw.createdAt
    : readable(raw.date) ? new Date(`${raw.date.slice(0, 10)}T12:00`).toISOString()
    : new Date().toISOString()
  const date = typeof raw.date === 'string' && raw.date
    ? raw.date
    : createdAt.slice(0, 10)

  return {
    id:          typeof raw.id === 'string' && raw.id ? raw.id : crypto.randomUUID(),
    name,
    brand:       typeof raw.brand === 'string' ? raw.brand : undefined,
    source:      migrateSource(raw.source),
    calories,
    protein,
    carbs,
    fat,
    amount,
    servingSize,
    servingUnit,
    quantity,
    meal:        migrateMeal(raw.meal ?? raw.mealType),
    date,
    image:       typeof raw.image   === 'string' ? raw.image   : undefined,
    barcode:     typeof raw.barcode === 'string' ? raw.barcode : undefined,
    createdAt,
    updatedAt:   typeof raw.updatedAt === 'string' ? raw.updatedAt : undefined,
    sat:         optionalNumber(raw.sat),
    sugars:      optionalNumber(raw.sugars),
    salt:        optionalNumber(raw.salt),
    grams:       optionalNumber(raw.grams),
    per100g:     migratePer100g(raw.per100g),
    code:        typeof raw.code === 'string' ? raw.code : undefined,
    drink:       raw.drink === true ? true : undefined,
  }
}

function optionalNumber(value: unknown): number | undefined {
  return value === undefined || value === null || !Number.isFinite(Number(value)) ? undefined : Number(value)
}

function migratePer100g(value: unknown): LogEntry['per100g'] {
  if (typeof value !== 'object' || value === null) return undefined
  const v = value as Record<string, unknown>
  const kcal = optionalNumber(v.kcal)
  if (kcal === undefined) return undefined
  return {
    kcal,
    protein: optionalNumber(v.protein) ?? 0,
    carbs: optionalNumber(v.carbs) ?? 0,
    fat: optionalNumber(v.fat) ?? 0,
    sat: optionalNumber(v.sat),
    sugars: optionalNumber(v.sugars),
    salt: optionalNumber(v.salt),
  }
}

// ── Public API ───────────────────────────────────────────────

/**
 * The app saves right after it loads, so a log it cannot read would be
 * replaced by an empty one. Put the original text aside first.
 */
function keepDamaged(raw: string): LogEntry[] {
  const kept = localStorage.getItem(DAMAGED_KEY)
  if (!kept?.includes(raw)) localStorage.setItem(DAMAGED_KEY, kept ? `${kept}\n${raw}` : raw)
  return []
}

/** Text of an earlier log that could not be read, if there is one. */
export function damagedLog(): string | null {
  try {
    return localStorage.getItem(DAMAGED_KEY)
  } catch {
    return null
  }
}

function parseJson(raw: string): unknown {
  try {
    return JSON.parse(raw)
  } catch {
    return undefined
  }
}

export function loadEntries(): LogEntry[] {
  try {
    const raw = localStorage.getItem(ENTRIES_KEY)
    if (!raw) return []
    const parsed = parseJson(raw)
    if (!Array.isArray(parsed)) return keepDamaged(raw)
    return parsed
      .filter((item): item is Record<string, unknown> =>
        item !== null && typeof item === 'object'
      )
      .map(migrateEntry)
  } catch {
    return []
  }
}

/** False when the browser refused (storage full, or blocked), so the screen can say so. */
export function saveEntries(entries: LogEntry[]): boolean {
  try {
    localStorage.setItem(ENTRIES_KEY, JSON.stringify(entries))
    return true
  } catch {
    return false
  }
}

export function loadFavorites(): string[] {
  try {
    const raw = localStorage.getItem(FAVORITES_KEY)
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed.filter((f): f is string => typeof f === 'string') : []
  } catch {
    return []
  }
}

export function saveFavorites(favorites: string[]): void {
  try {
    localStorage.setItem(FAVORITES_KEY, JSON.stringify(favorites))
  } catch {}
}

/**
 * Create a brand-new LogEntry ready to persist.
 * Called from FoodConfirmation after the user clicks "Confirm".
 */
export function createLogEntry(
  fields: Omit<LogEntry, 'id' | 'createdAt' | 'updatedAt'>,
  /** When it was eaten, for a meal logged later. */
  eatenAt: Date = new Date(),
): LogEntry {
  const now = new Date().toISOString()
  return {
    ...fields,
    id:        crypto.randomUUID(),
    createdAt: eatenAt.toISOString(),
    updatedAt: now,
  }
}

/**
 * Update an existing LogEntry in-place (immutably).
 */
export function updateLogEntry(
  existing: LogEntry,
  patch: Partial<Omit<LogEntry, 'id'>>
): LogEntry {
  return {
    ...existing,
    ...patch,
    updatedAt: new Date().toISOString(),
  }
}
