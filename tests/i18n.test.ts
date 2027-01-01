import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { ENGLISH_KEYS, t } from '../src/i18n'

const SOURCES = [
  'src/App.tsx',
  'src/components/ProfileSetup.tsx',
  'src/ui/Label.tsx',
  'src/ui/FoodSheet.tsx',
  'src/ui/Month.tsx',
  'src/ui/meals.ts',
  'src/ui/MealPicker.tsx',
  'src/services/dayText.ts',
  'src/ui/Crash.tsx',
  'src/ui/manualEntry.ts',
  'src/services/profileService.ts',
]

/** Every Chinese string passed to t('…') anywhere in the interface. */
function usedKeys(): string[] {
  const keys = new Set<string>()
  for (const file of SOURCES) {
    const text = readFileSync(file, 'utf8')
    for (const match of text.matchAll(/\bt\('((?:[^'\\]|\\.)*)'/g)) {
      if (/[一-鿿]/.test(match[1])) keys.add(match[1].replace(/\\'/g, "'"))
    }
  }
  return [...keys]
}

describe('i18n', () => {
  it('has an English translation for every string the interface uses', () => {
    const missing = usedKeys().filter(key => !ENGLISH_KEYS.includes(key))
    expect(missing).toEqual([])
  })

  it('has no translation that nothing uses', () => {
    const used = usedKeys()
    const source = SOURCES.map(file => readFileSync(file, 'utf8')).join('')
    expect(ENGLISH_KEYS.filter(key => !used.includes(key) && !source.includes(key))).toEqual([])
  })

  it('leaves no untranslated Chinese text in the interface source', () => {
    for (const file of SOURCES) {
      const leftovers = readFileSync(file, 'utf8')
        .split('\n')
        .filter(line => !/^\s*(\/\/|\{\/\*|\*)/.test(line))
        .map(line => line.replace(/\s\/\/ .*$/, ''))
        .map(line => line.replace(/\bt\('(?:[^'\\]|\\.)*'/g, ''))
        .map(line => line.replace(/\/\[一-鿿\]\//g, '').replace(/'中文'/g, ''))
        .filter(line => /[一-鿿]/.test(line))
      expect(leftovers, file).toEqual([])
    }
  })

  it('fills in placeholders', () => {
    // Node has no Chinese browser language, so tests run in English.
    expect(t('记过 {n} 次', { n: 12 })).toBe('logged 12 times')
    expect(t('已把 {n} 样加到今天的{meal}', { meal: 'Lunch', n: 3 })).toBe("Added 3 foods to today's Lunch")
  })

  it('falls back to the original text when there is no translation', () => {
    expect(t('没有翻译的句子')).toBe('没有翻译的句子')
  })
})
