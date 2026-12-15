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
