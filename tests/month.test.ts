import { describe, expect, it } from 'vitest'
import { dayStatus, monthCells, monthNutrientSummaries, monthSummaries, shiftMonth, yearColumns, type DayNutrients } from '../src/domain/month'

describe('monthCells', () => {
  it('starts on Monday with blanks before day 1', () => {
    // 1 December 2026 is a Tuesday.
    const cells = monthCells(2026, 11)
    expect(cells.slice(0, 2)).toEqual([null, '2026-12-01'])
    expect(cells.filter(Boolean)).toHaveLength(31)
    expect(cells.at(-1)).toBe('2026-12-31')
  })
  it('handles a month that starts on Monday and a leap February', () => {
    expect(monthCells(2026, 5)[0]).toBe('2026-06-01') // Monday
    expect(monthCells(2028, 1).filter(Boolean)).toHaveLength(29)
    // 1 February 2026 is a Sunday: six blanks.
    expect(monthCells(2026, 1).indexOf('2026-02-01')).toBe(6)
  })
})

describe('dayStatus', () => {
  it('uses the 10% band around the goal', () => {
    expect(dayStatus(2000, 2000)).toBe('near')
    expect(dayStatus(2200, 2000)).toBe('near')
    expect(dayStatus(2201, 2000)).toBe('over')
    expect(dayStatus(1799, 2000)).toBe('under')
  })
})

describe('shiftMonth', () => {
  it('crosses year boundaries', () => {
    expect(shiftMonth(2026, 0, -1)).toEqual([2025, 11])
    expect(shiftMonth(2026, 11, 1)).toEqual([2027, 0])
  })
})

describe('monthSummaries', () => {
  const days = new Map([
    ['2026-10-30', 2000], // near
    ['2026-11-01', 2500], // over
    ['2026-11-02', 1500], // under
    ['2026-11-03', 2100], // near
    ['2026-12-01', 1900], // near
    ['2026-12-02', 900],  // today: left out
  ])
  it('counts finished days per month, newest first, without today', () => {
    expect(monthSummaries(days, 2000, '2026-12-02')).toEqual([
      { month: '2026-12', days: 1, avg: 1900, near: 1, over: 0, under: 0 },
      { month: '2026-11', days: 3, avg: 2033.3333333333333, near: 1, over: 1, under: 1 },
      { month: '2026-10', days: 1, avg: 2000, near: 1, over: 0, under: 0 },
    ])
  })
  it('skips a month whose only logged day is today, and keeps the newest months', () => {
    expect(monthSummaries(new Map([['2026-12-02', 900]]), 2000, '2026-12-02')).toEqual([])
    expect(monthSummaries(days, 2000, '2026-12-02', 2).map(s => s.month)).toEqual(['2026-12', '2026-11'])
  })
})

describe('yearColumns', () => {
  it('ends with the week of today, Monday first, future days empty', () => {
    const cols = yearColumns('2026-12-16') // a Wednesday
    expect(cols).toHaveLength(53)
    expect(cols.at(-1)).toEqual(['2026-12-14', '2026-12-15', '2026-12-16', null, null, null, null])
    expect(cols[0][0]).toBe('2025-12-15')
    expect(cols.every(c => c.length === 7)).toBe(true)
  })

  it('has every day exactly once across a clock change', () => {
    const keys = yearColumns('2026-04-05', 10).flat().filter(Boolean)
    expect(new Set(keys).size).toBe(keys.length)
    expect(keys).toContain('2026-03-29')
    expect(keys).toContain('2026-03-30')
  })
})

describe('monthNutrientSummaries', () => {
  const day = (salt: number, missingSalt = 0): DayNutrients => ({ protein: 50, sat: 10, sugars: 40, salt, missing: missingSalt ? { salt: missingSalt } : {} })

  it('averages a nutrient per logged day, newest month first, without today', () => {
    const byDay = new Map([
      ['2026-10-30', day(4)],
      ['2026-11-02', day(6)],
      ['2026-11-03', day(8, 1)],
      ['2026-11-20', day(100)], // today: not over yet
    ])
    expect(monthNutrientSummaries(byDay, 'salt', '2026-11-20')).toEqual([
      { month: '2026-11', days: 2, avg: 7, incomplete: 1 },
      { month: '2026-10', days: 1, avg: 4, incomplete: 0 },
    ])
  })

  it('never marks protein incomplete (every food has it)', () => {
    const byDay = new Map([['2026-11-02', { ...day(6, 2) }]])
    expect(monthNutrientSummaries(byDay, 'protein', '2026-11-20')).toEqual([{ month: '2026-11', days: 1, avg: 50, incomplete: 0 }])
  })

  it('keeps the newest months up to the limit', () => {
    const byDay = new Map(Array.from({ length: 14 }, (_, i) => [`2025-${String((i % 12) + 1).padStart(2, '0')}-1${i < 12 ? 0 : 1}`.replace('2025', i < 12 ? '2025' : '2026'), day(5)] as const))
    const got = monthNutrientSummaries(byDay, 'salt', '2027-01-01', 12)
    expect(got).toHaveLength(12)
    expect(got[0].month).toBe('2026-02')
  })
})
