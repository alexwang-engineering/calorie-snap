import { describe, expect, it } from 'vitest'
import { fold, matchPastFoods } from '../src/domain/history'
import type { LogEntry } from '../src/types'

const entry = (id: string, name: string, createdAt: string, brand?: string): LogEntry =>
  ({ id, name, brand, source: 'manual', calories: 100, protein: 1, carbs: 1, fat: 1, meal: 'snack', createdAt } as LogEntry)

const log = [
  entry('1', 'Porridge oats', '2026-12-01T08:00:00Z', 'Quaker'),
  entry('2', 'Porridge oats', '2026-12-03T08:00:00Z', 'Quaker'),
  entry('3', 'Porridge oats', '2026-12-02T08:00:00Z', 'Quaker'),
  entry('4', 'Oat milk', '2026-12-04T08:00:00Z', 'Oatly'),
  entry('5', 'Crème fraîche', '2026-12-05T08:00:00Z'),
  entry('6', 'Banana', '2026-12-06T08:00:00Z'),
]

describe('matchPastFoods', () => {
  it('groups repeats, keeps the newest entry and ranks by how often', () => {
    const hits = matchPastFoods(log, 'oat')
    expect(hits.map(h => [h.entry.id, h.count])).toEqual([['2', 3], ['4', 1]])
  })
  it('needs every word, in the name or the brand', () => {
    expect(matchPastFoods(log, 'quaker oats').map(h => h.entry.name)).toEqual(['Porridge oats'])
    expect(matchPastFoods(log, 'oat banana')).toEqual([])
  })
  it('ignores case and accents', () => {
    expect(matchPastFoods(log, 'CREME').map(h => h.entry.id)).toEqual(['5'])
    expect(fold('Fraîche')).toBe('fraiche')
  })
  it('returns nothing for a blank query and respects the limit', () => {
    expect(matchPastFoods(log, '   ')).toEqual([])
    expect(matchPastFoods(log, 'a', 2)).toHaveLength(2)
  })
})
