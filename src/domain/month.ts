/** Date keys (YYYY-MM-DD) for a month laid out Monday first, with null for the blank cells before day 1. */
export function monthCells(year: number, month0: number): Array<string | null> {
  const first = new Date(year, month0, 1)
  const lead = (first.getDay() + 6) % 7 // Monday = 0
  const days = new Date(year, month0 + 1, 0).getDate()
  const pad = (n: number) => String(n).padStart(2, '0')
  return [
    ...Array<null>(lead).fill(null),
    ...Array.from({ length: days }, (_, i) => `${year}-${pad(month0 + 1)}-${pad(i + 1)}`),
  ]
}

export type DayStatus = 'near' | 'over' | 'under'

/** Within 10% of the goal is "near", the same rule as the week summary. */
export function dayStatus(kcal: number, goal: number): DayStatus {
  if (Math.abs(kcal - goal) <= goal * 0.1) return 'near'
  return kcal > goal ? 'over' : 'under'
}

/** [year, month0] moved by `delta` months. */
export function shiftMonth(year: number, month0: number, delta: number): [number, number] {
  const d = new Date(year, month0 + delta, 1)
  return [d.getFullYear(), d.getMonth()]
}

export interface MonthSummary {
  /** YYYY-MM */
  month: string
  /** Finished days with at least one entry. */
  days: number
  /** Mean kcal over those days. */
  avg: number
  near: number
  over: number
  under: number
}

/**
 * One line per month with finished, logged days, newest first. Today is left
 * out because it isn't over yet (the week average does the same).
 */
export function monthSummaries(kcalByDay: Map<string, number>, goal: number, today: string, limit = 12): MonthSummary[] {
  const by = new Map<string, MonthSummary & { total: number }>()
  for (const [key, kcal] of kcalByDay) {
    if (key >= today) continue
    const month = key.slice(0, 7)
    const s = by.get(month) ?? { month, days: 0, avg: 0, near: 0, over: 0, under: 0, total: 0 }
    s.days++
    s.total += kcal
    s[dayStatus(kcal, goal)]++
    by.set(month, s)
  }
  return [...by.values()]
    .sort((a, b) => b.month.localeCompare(a.month))
    .slice(0, limit)
    .map(({ total, ...s }) => ({ ...s, avg: total / s.days }))
}

/**
 * The last `weeks` weeks up to and including the week of `today`, as columns
 * of seven date keys (Monday first). Days after today are null.
 */
export function yearColumns(today: string, weeks = 53): Array<Array<string | null>> {
  const pad = (n: number) => String(n).padStart(2, '0')
  const key = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
  const t = new Date(today + 'T12:00')
  const monday = new Date(t)
  monday.setDate(t.getDate() - ((t.getDay() + 6) % 7))
  const start = new Date(monday)
  start.setDate(monday.getDate() - 7 * (weeks - 1))
  const cols: Array<Array<string | null>> = []
  for (let w = 0; w < weeks; w++) {
    const col: Array<string | null> = []
    for (let d = 0; d < 7; d++) {
      const day = new Date(start)
      day.setDate(start.getDate() + w * 7 + d)
      const k = key(day)
      col.push(k > today ? null : k)
    }
    cols.push(col)
  }
  return cols
}

export type HistoryNutrient = 'protein' | 'sat' | 'sugars' | 'salt'

/** What a day's totals need to carry for the nutrient history. */
export interface DayNutrients {
  protein: number
  sat: number
  sugars: number
  salt: number
  /** Entries that didn't report a nutrient (so that day's total is a lower bound). */
  missing: Partial<Record<'sat' | 'sugars' | 'salt', number>>
}

export interface MonthNutrient {
  /** YYYY-MM */
  month: string
  /** Finished days with at least one entry. */
  days: number
  /** Mean per day over those days. */
  avg: number
  /** Days where at least one food had no value for this nutrient. */
  incomplete: number
}

/**
 * One line per month with finished, logged days, newest first: the average
 * daily amount of a nutrient. Today is left out because it isn't over yet.
 */
export function monthNutrientSummaries(byDay: Map<string, DayNutrients>, nutrient: HistoryNutrient, today: string, limit = 12): MonthNutrient[] {
  const by = new Map<string, MonthNutrient & { total: number }>()
  for (const [key, d] of byDay) {
    if (key >= today) continue
    const month = key.slice(0, 7)
    const s = by.get(month) ?? { month, days: 0, avg: 0, incomplete: 0, total: 0 }
    s.days++
    s.total += d[nutrient]
    if (nutrient !== 'protein' && d.missing[nutrient]) s.incomplete++
    by.set(month, s)
  }
  return [...by.values()]
    .sort((a, b) => b.month.localeCompare(a.month))
    .slice(0, limit)
    .map(({ total, ...s }) => ({ ...s, avg: total / s.days }))
}
