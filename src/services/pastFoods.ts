import { sameBarcode } from '../domain/barcode'
import type { LogEntry } from '../types'

export interface PastFood {
  /** The most recent time this food was logged (its portion is offered again). */
  entry: LogEntry
  count: number
}

/** Every entry whose name or brand contains all the words, newest first. */
export function findEntries(entries: LogEntry[], query: string): LogEntry[] {
  const words = norm(query).split(/\s+/).filter(Boolean)
  if (!words.length) return []
  return entries
    .filter(e => { const hay = norm(`${e.name} ${e.brand ?? ''}`); return words.every(w => hay.includes(w)) })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
}

/** The last time a pack with this barcode was logged: known at once, and offline. */
export function pastFoodByCode(entries: LogEntry[], code: string): LogEntry | undefined {
  return entries.filter(e => e.code && e.per100g && e.grams && sameBarcode(e.code, code))
    .reduce<LogEntry | undefined>((last, e) => (last && last.createdAt > e.createdAt ? last : e), undefined)
}

const norm = (s: string) => s.toLowerCase().normalize('NFKC')

/**
 * Foods you have logged before whose name or brand contains every word of the
 * query. Only entries with a per-100 g label can be logged again at a new
 * portion, so AI estimates without one are left out. One row per food (brand +
 * name), most often logged first, then most recent.
 */
export function matchPastFoods(entries: LogEntry[], query: string, limit = 4): PastFood[] {
  const words = norm(query).split(/\s+/).filter(Boolean)
  if (!words.length) return []
  const byFood = new Map<string, PastFood>()
  for (const e of entries) {
    if (!e.per100g || !e.grams) continue
    const hay = norm(`${e.name} ${e.brand ?? ''}`)
    if (!words.every(w => hay.includes(w))) continue
    const key = norm(`${e.brand ?? ''}|${e.name}`)
    const hit = byFood.get(key)
    byFood.set(key, { entry: hit && hit.entry.createdAt > e.createdAt ? hit.entry : e, count: (hit?.count ?? 0) + 1 })
  }
  return [...byFood.values()]
    .sort((a, b) => b.count - a.count || b.entry.createdAt.localeCompare(a.entry.createdAt))
    .slice(0, limit)
}
