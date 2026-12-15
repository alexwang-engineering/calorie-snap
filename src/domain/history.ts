import type { LogEntry } from '../types'

/** Lower case, accents dropped, so "creme" finds "Crème fraîche". */
export function fold(text: string): string {
  return text.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase()
}

/**
 * Foods already in the log whose name or brand contains every word of the
 * query: one row per food (the newest entry stands for it), most logged first.
 */
export function matchPastFoods(entries: LogEntry[], query: string, limit = 5): Array<{ entry: LogEntry; count: number }> {
  const words = fold(query).split(/\s+/).filter(Boolean)
  if (words.length === 0) return []
  const foods = new Map<string, { entry: LogEntry; count: number }>()
  for (const e of entries) {
    const hay = fold(`${e.name} ${e.brand ?? ''}`)
    if (!words.every(w => hay.includes(w))) continue
    const key = fold(`${e.brand ?? ''}|${e.name}`)
    const hit = foods.get(key)
    foods.set(key, { entry: hit && hit.entry.createdAt > e.createdAt ? hit.entry : e, count: (hit?.count ?? 0) + 1 })
  }
  return [...foods.values()]
    .sort((a, b) => b.count - a.count || b.entry.createdAt.localeCompare(a.entry.createdAt))
    .slice(0, limit)
}
