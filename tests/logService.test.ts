import { beforeEach, describe, expect, it } from 'vitest'
import { createLogEntry, damagedLog, loadEntries, loadFavorites, migrateEntry, updateLogEntry } from '../src/services/logService'

describe('loadEntries migration', () => {
  beforeEach(() => localStorage.clear())

  it('returns [] for missing, corrupt or non-array storage', () => {
    expect(loadEntries()).toEqual([])
    localStorage.setItem('calorie-snap-entries', '{bad')
    expect(loadEntries()).toEqual([])
    localStorage.setItem('calorie-snap-entries', '{"a":1}')
    expect(loadEntries()).toEqual([])
  })

  it('migrates legacy entries to the current shape with safe defaults', () => {
    localStorage.setItem('calorie-snap-entries', JSON.stringify([
      { name: 'Toast', calories: '120', source: 'barcode', mealType: 'breakfast', createdAt: '2026-11-01T08:00:00.000Z' },
      { calories: 'abc', meal: 'brunch' },
      null,
    ]))
    const [toast, junk, ...rest] = loadEntries()
    expect(rest).toHaveLength(0)
    expect(toast).toMatchObject({ name: 'Toast', calories: 120, source: 'openfoodfacts', meal: 'breakfast', date: '2026-11-01' })
    expect(junk).toMatchObject({ name: 'Unknown food', calories: 0, source: 'manual', meal: 'lunch' })
    expect(junk.id).toBeTruthy()
  })

  it('gives an entry with a broken time stamp its day, or today', () => {
    const at = (fields: object) => migrateEntry({ name: 'Tea', ...fields }).createdAt
    expect(new Date(at({ createdAt: 'yesterday', date: '2026-11-01' })).getDate()).toBe(1)
    expect(Number.isNaN(Date.parse(at({ createdAt: 'yesterday' })))).toBe(false)
  })

  it('puts an unreadable log aside before it can be overwritten', () => {
    expect(damagedLog()).toBeNull()
    localStorage.setItem('calorie-snap-entries', '[{"name":"Toast"')
    loadEntries()
    loadEntries()
    expect(damagedLog()).toBe('[{"name":"Toast"')
  })

  it('keeps only string favourites', () => {
    localStorage.setItem('calorie-snap-favorites', JSON.stringify(['Oats', 3, null, 'Tea']))
    expect(loadFavorites()).toEqual(['Oats', 'Tea'])
  })
})

describe('entry creation and update', () => {
  it('stamps ids and timestamps, and update preserves id and createdAt', () => {
    const entry = createLogEntry({
      name: 'Apple', source: 'manual', calories: 95, protein: 0, carbs: 25, fat: 0,
      meal: 'snack', date: '2026-12-01',
    })
    expect(entry.id).toBeTruthy()
    const updated = updateLogEntry(entry, { calories: 100 })
    expect(updated).toMatchObject({ id: entry.id, createdAt: entry.createdAt, calories: 100 })
  })
})
