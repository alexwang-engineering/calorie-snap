import { useRef, type KeyboardEvent } from 'react'
import { t } from '../i18n'
import type { MealType } from '../types'
import { radioKeyTarget } from './dialogFocus'
import { MEALS } from './meals'

/** Meal chips as one radio group: a single Tab stop, arrow keys move and select. */
export function MealPicker({ meal, onMeal, small }: { meal: MealType; onMeal: (meal: MealType) => void; small?: boolean }) {
  const refs = useRef<(HTMLButtonElement | null)[]>([])
  const current = Math.max(0, MEALS.findIndex(([k]) => k === meal))
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const next = radioKeyTarget(e.key, current, MEALS.length)
    if (next === null) return
    e.preventDefault()
    onMeal(MEALS[next][0])
    refs.current[next]?.focus()
  }
  return (
    <div className={'meals' + (small ? ' meals--small' : '')} role="radiogroup" aria-label={t('加到哪一餐')} onKeyDown={onKeyDown}>
      {MEALS.map(([key, name], i) => (
        <button
          key={key}
          ref={el => { refs.current[i] = el }}
          type="button"
          role="radio"
          aria-checked={meal === key}
          tabIndex={i === current ? 0 : -1}
          className={'chip' + (meal === key ? ' is-on' : '')}
          onClick={() => onMeal(key)}
        >
          {name}
        </button>
      ))}
    </div>
  )
}
