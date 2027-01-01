import type { LogEntry } from '../types'
import { backupFileName, buildBackup, noteBackup } from './backup'
import type { UserProfile } from './profileService'

export function download(name: string, type: string, body: string) {
  const url = URL.createObjectURL(new Blob([body], { type }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function downloadBackup(entries: LogEntry[], profile: UserProfile | null) {
  download(backupFileName('json'), 'application/json', JSON.stringify(buildBackup(entries, profile), null, 1))
  noteBackup()
}
