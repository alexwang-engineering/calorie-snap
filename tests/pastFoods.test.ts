import { describe, expect, it } from 'vitest'
import { matchPastFoods } from '../src/services/pastFoods'
import type { LogEntry } from '../src/types'

const e = (id: string, name: string, createdAt: string, extra: Partial<LogEntry> = {}): LogEntry => ({
  id, name, createdAt, source: 'openfoodfacts', meal: 'lunch', calories: 100, protein: 1, carbs: 1, fat: 1, date: createdAt.slice(0, 10),
  grams: 50, per100g: { kcal: 200, protein: 2, carbs: 2, fat: 2 }, ...extra,
} as LogEntry)

const log = [
  e('1', 'Porridge oats', '2026-12-01T08:00:00Z', { brand: 'Quaker', grams: 40 }),
  e('2', 'Porridge oats', '2026-12-10T08:00:00Z', { brand: 'Quaker', grams: 45 }),
  e('3', 'Oat milk', '2026-12-11T08:00:00Z', { brand: 'Oatly' }),
  e('4', 'Ramen', '2026-12-12T19:00:00Z', { source: 'photo', grams: undefined, per100g: undefined }),
  e('5', 'Wholemeal bread', '2026-12-12T08:00:00Z'),
]

describe('foods you logged before', () => {
  it('matches every word in name or brand, case-insensitive', () => {
    expect(matchPastFoods(log, 'OAT').map(p => p.entry.name)).toEqual(['Porridge oats', 'Oat milk'])
    expect(matchPastFoods(log, 'quaker oats').map(p => p.entry.id)).toEqual(['2'])
    expect(matchPastFoods(log, 'oat bread')).toEqual([])
  })

  it('gives one row per food with its latest portion and a count', () => {
    const [p] = matchPastFoods(log, 'porridge')
    expect(p.count).toBe(2)
    expect(p.entry.grams).toBe(45)
  })

  it('leaves out entries without a per-100 g label, and blank queries', () => {
    expect(matchPastFoods(log, 'ramen')).toEqual([])
    expect(matchPastFoods(log, '   ')).toEqual([])
  })
})
