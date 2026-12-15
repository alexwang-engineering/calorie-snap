import { describe, expect, it } from 'vitest'
import { dayStatus, monthCells, shiftMonth } from '../src/domain/month'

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
