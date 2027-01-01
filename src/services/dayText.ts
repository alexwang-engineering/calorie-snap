import { DATE_LOCALE, t } from '../i18n'
import type { LogEntry } from '../types'
import { MEALS } from '../ui/meals'

/** One day of the log as plain text, to send to yourself, a coach or a dietitian. */
export function dayText(day: string, entries: LogEntry[], goal: number): string {
  const number = (n: number) => Math.round(n).toLocaleString(DATE_LOCALE)
  const date = new Date(`${day}T12:00`).toLocaleDateString(DATE_LOCALE, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
  const total = (k: 'calories' | 'protein' | 'carbs' | 'fat') => number(entries.reduce((s, e) => s + e[k], 0))
  const meals = MEALS.flatMap(([meal, name]) => {
    const list = entries.filter(e => e.meal === meal)
    if (!list.length) return []
    return ['', name, ...list.map(e => `- ${[e.name, e.brand, e.grams ? `${e.grams} ${e.drink ? 'ml' : 'g'}` : e.amount, `${number(e.calories)} kcal`].filter(Boolean).join(', ')}`)]
  })
  return [
    date,
    t('{kcal} 千卡，目标 {goal}', { kcal: total('calories'), goal: number(goal) }),
    `${t('蛋白质')} ${total('protein')} g, ${t('碳水')} ${total('carbs')} g, ${t('脂肪')} ${total('fat')} g`,
    ...meals,
  ].join('\n')
}
