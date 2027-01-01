// Backup and restore for the food log.
//
// Everything Calorie Snap knows lives in this browser's localStorage, so
// clearing site data or moving to a new phone would lose it. A backup is a
// small JSON file the user keeps; restoring merges it back without duplicates.
// The CSV export is for spreadsheets and is not read back.

import type { LogEntry } from '../types'
import { migrateEntry } from './logService'
import { isValidProfile, type UserProfile } from './profileService'

export const BACKUP_APP = 'calorie-snap'
export const BACKUP_VERSION = 1

export interface Backup {
  app: typeof BACKUP_APP
  version: number
  exportedAt: string
  entries: LogEntry[]
  profile: UserProfile | null
}

export type ParsedBackup =
  | { ok: true; entries: LogEntry[]; profile: UserProfile | null }
  | { ok: false; reason: 'not-json' | 'not-a-backup' | 'newer-version' }

export function buildBackup(entries: LogEntry[], profile: UserProfile | null, now = new Date()): Backup {
  return { app: BACKUP_APP, version: BACKUP_VERSION, exportedAt: now.toISOString(), entries, profile }
}

/**
 * Reads a backup file. Accepts this app's backup object and, for people who
 * copied localStorage by hand, a bare array of entries. Every entry goes
 * through the same migration as stored data, so odd values get safe defaults.
 */
export function parseBackup(text: string): ParsedBackup {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    return { ok: false, reason: 'not-json' }
  }
  let rawEntries: unknown
  let rawProfile: unknown = null
  if (Array.isArray(data)) {
    rawEntries = data
  } else if (data !== null && typeof data === 'object' && (data as Record<string, unknown>).app === BACKUP_APP) {
    const d = data as Record<string, unknown>
    if (typeof d.version === 'number' && d.version > BACKUP_VERSION) return { ok: false, reason: 'newer-version' }
    rawEntries = d.entries
    rawProfile = d.profile
  } else {
    return { ok: false, reason: 'not-a-backup' }
  }
  if (!Array.isArray(rawEntries)) return { ok: false, reason: 'not-a-backup' }
  const entries = rawEntries
    .filter((item): item is Record<string, unknown> => item !== null && typeof item === 'object' && !Array.isArray(item))
    .map(migrateEntry)
  const profile = isValidProfile(rawProfile)
    ? { ...rawProfile, name: typeof rawProfile.name === 'string' ? rawProfile.name : '' }
    : null
  return { ok: true, entries, profile }
}

/**
 * Adds backup entries that are not already in the log (matched by id) and
 * keeps the log in time order. Entries already present are left as they are,
 * so restoring the same file twice changes nothing.
 */
export function mergeEntries(current: LogEntry[], incoming: LogEntry[]): { entries: LogEntry[]; added: number } {
  const seen = new Set(current.map(e => e.id))
  const fresh: LogEntry[] = []
  for (const e of incoming) {
    if (seen.has(e.id)) continue
    seen.add(e.id)
    fresh.push(e)
  }
  if (fresh.length === 0) return { entries: current, added: 0 }
  const entries = [...current, ...fresh].sort((a, b) => a.createdAt.localeCompare(b.createdAt))
  return { entries, added: fresh.length }
}

const LAST_BACKUP_KEY = 'cs_last_backup'
const LATER_KEY = 'cs_backup_later'
const DAY_MS = 86_400_000

const storedTime = (key: string): number | null => {
  const time = Date.parse(localStorage.getItem(key) ?? '')
  return Number.isNaN(time) ? null : time
}
const storeTime = (key: string, now: Date) => {
  try { localStorage.setItem(key, now.toISOString()) } catch { /* only a reminder is lost */ }
}

export const noteBackup = (now = new Date()) => storeTime(LAST_BACKUP_KEY, now)
export const remindLater = (now = new Date()) => storeTime(LATER_KEY, now)

/** Whole days since the last backup, or null if there has been none. */
export function daysSinceBackup(now = new Date()): number | null {
  const last = storedTime(LAST_BACKUP_KEY)
  return last === null ? null : Math.max(0, Math.floor((now.getTime() - last) / DAY_MS))
}

/** A log worth losing sleep over (30 entries), no backup for 30 days, and no "later" in the last 14. */
export function backupDue(entryCount: number, now = new Date()): boolean {
  const days = daysSinceBackup(now)
  const later = storedTime(LATER_KEY)
  return entryCount >= 30 && (days === null || days >= 30) && (later === null || now.getTime() - later >= 14 * DAY_MS)
}

const CSV_COLUMNS = ['date', 'time', 'meal', 'name', 'brand', 'grams', 'kcal', 'protein_g', 'carbs_g', 'fat_g', 'sat_fat_g', 'sugars_g', 'salt_g', 'source', 'portion'] as const

function csvCell(value: string | number | undefined): string {
  if (value === undefined) return ''
  const s = String(value)
  // Quote anything with a separator, quote or line break; neutralise leading
  // formula characters so a spreadsheet never runs a food name as a formula.
  const safe = /^[=+\-@\t\r]/.test(s) && typeof value === 'string' ? `'${s}` : s
  return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe
}

const pad = (n: number) => String(n).padStart(2, '0')

/** One row per entry, in local time, oldest first. */
export function entriesToCsv(entries: LogEntry[]): string {
  const rows = [...entries]
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    .map(e => {
      const d = new Date(e.createdAt)
      const date = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
      const time = `${pad(d.getHours())}:${pad(d.getMinutes())}`
      return [date, time, e.meal, e.name, e.brand, e.grams, Math.round(e.calories), e.protein, e.carbs, e.fat, e.sat, e.sugars, e.salt, e.source, e.grams ? `${e.grams} ${e.drink ? 'ml' : 'g'}` : e.amount]
        .map(csvCell)
        .join(',')
    })
  return [CSV_COLUMNS.join(','), ...rows].join('\r\n') + '\r\n'
}

/** File name with today's local date, e.g. calorie-snap-2026-12-14.json */
export function backupFileName(ext: 'json' | 'csv', now = new Date()): string {
  return `calorie-snap-${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}.${ext}`
}
