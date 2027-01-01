import { migrateEntry } from '../src/services/logService'
import { describe, expect, it } from 'vitest'
import { backupFileName, buildBackup, entriesToCsv, mergeEntries, parseBackup, backupDue, daysSinceBackup, noteBackup, remindLater } from '../src/services/backup'
import type { LogEntry } from '../src/types'
import type { UserProfile } from '../src/services/profileService'

const entry = (over: Partial<LogEntry> = {}): LogEntry => ({
  id: 'a', name: 'Oats', source: 'manual', calories: 150, protein: 5, carbs: 27, fat: 3,
  meal: 'breakfast', date: '2026-12-14', createdAt: '2026-12-14T08:00:00.000Z', ...over,
})

const profile: UserProfile = {
  name: 'A', sex: 'female', age: 30, heightCm: 165, weightKg: 60, activity: 'moderate', goal: 'maintain',
  createdAt: '2026-12-01T00:00:00.000Z', updatedAt: '2026-12-01T00:00:00.000Z',
} as UserProfile

describe('backup round trip', () => {
  it('restores exactly what was exported', () => {
    const entries = [entry(), entry({ id: 'b', name: 'Soup', meal: 'lunch', createdAt: '2026-12-14T12:30:00.000Z', sat: 1.2, per100g: { kcal: 50, protein: 2, carbs: 6, fat: 1 } })]
    const text = JSON.stringify(buildBackup(entries, profile, new Date('2026-12-14T20:00:00Z')))
    const parsed = parseBackup(text)
    expect(parsed.ok).toBe(true)
    if (!parsed.ok) return
    expect(parsed.entries).toEqual(entries.map(e => expect.objectContaining(e)))
    expect(parsed.profile).toMatchObject({ sex: 'female', weightKg: 60, goal: 'maintain' })
  })

  it('accepts a bare array of entries copied from storage', () => {
    const parsed = parseBackup(JSON.stringify([{ name: 'Toast', calories: '120', createdAt: '2026-11-01T08:00:00.000Z' }, null, 3]))
    expect(parsed).toMatchObject({ ok: true, profile: null })
    if (parsed.ok) expect(parsed.entries).toHaveLength(1)
  })

  it('rejects text that is not a backup', () => {
    expect(parseBackup('{bad')).toEqual({ ok: false, reason: 'not-json' })
    expect(parseBackup('{"hello":1}')).toEqual({ ok: false, reason: 'not-a-backup' })
    expect(parseBackup('{"app":"calorie-snap","version":1,"entries":"x"}')).toEqual({ ok: false, reason: 'not-a-backup' })
    expect(parseBackup('{"app":"calorie-snap","version":99,"entries":[]}')).toEqual({ ok: false, reason: 'newer-version' })
  })

  it('drops an invalid profile but keeps the entries', () => {
    const parsed = parseBackup(JSON.stringify({ app: 'calorie-snap', version: 1, entries: [entry()], profile: { sex: 'x' } }))
    expect(parsed).toMatchObject({ ok: true, profile: null })
  })
})

describe('mergeEntries', () => {
  it('adds only new ids, keeps time order, and is idempotent', () => {
    const current = [entry({ id: 'b', createdAt: '2026-12-14T12:00:00.000Z' })]
    const incoming = [entry({ id: 'a' }), entry({ id: 'b', name: 'Changed' }), entry({ id: 'a' })]
    const first = mergeEntries(current, incoming)
    expect(first.added).toBe(1)
    expect(first.entries.map(e => e.id)).toEqual(['a', 'b'])
    expect(first.entries[1].name).toBe('Oats')
    const again = mergeEntries(first.entries, incoming)
    expect(again.added).toBe(0)
    expect(again.entries).toBe(first.entries)
  })
})

describe('entriesToCsv', () => {
  it('writes a header and one quoted, formula-safe row per entry', () => {
    const csv = entriesToCsv([
      entry({ id: 'b', name: 'Soup, "tomato"', createdAt: '2026-12-14T12:30:00.000Z', grams: 300 }),
      entry({ name: '=HYPERLINK("x")', calories: 149.6 }),
    ])
    const lines = csv.trimEnd().split('\r\n')
    expect(lines[0]).toBe('date,time,meal,name,brand,grams,kcal,protein_g,carbs_g,fat_g,sat_fat_g,sugars_g,salt_g,source,portion')
    expect(lines).toHaveLength(3)
    expect(lines[1]).toContain(`"'=HYPERLINK(""x"")"`)
    expect(lines[1]).toContain(',150,')
    expect(lines[2]).toContain('"Soup, ""tomato"""')
    expect(lines[2]).toContain(',300,')
  })
})

describe('backupFileName', () => {
  it('uses the local date', () => {
    expect(backupFileName('json', new Date(2026, 0, 5, 23, 30))).toBe('calorie-snap-2026-01-05.json')
    expect(backupFileName('csv', new Date(2026, 11, 14))).toBe('calorie-snap-2026-12-14.csv')
  })
})

describe('backup reminder', () => {
  const day = (n: number) => new Date(2026, 0, 1 + n, 12)
  it('comes after a month without a backup, and waits two weeks when asked', () => {
    localStorage.clear()
    expect(backupDue(29, day(0))).toBe(false)
    expect(backupDue(30, day(0))).toBe(true)
    remindLater(day(0))
    expect([backupDue(30, day(13)), backupDue(30, day(14))]).toEqual([false, true])
    noteBackup(day(20))
    expect(daysSinceBackup(day(25))).toBe(5)
    expect([backupDue(30, day(49)), backupDue(30, day(50))]).toEqual([false, true])
  })
})

it('the spreadsheet says how each portion was measured', () => {
  const portion = (fields: object) => entriesToCsv([migrateEntry({ name: 'X', createdAt: '2026-12-01T12:00:00Z', ...fields })]).split('\r\n')[1].split(',').pop()
  expect([portion({ grams: 330, drink: true }), portion({ grams: 50 }), portion({ amount: '2 slices' }), portion({})]).toEqual(['330 ml', '50 g', '2 slices', ''])
})
