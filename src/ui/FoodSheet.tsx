import { useEffect, useRef, useState } from 'react'
import { t } from '../i18n'
import { forPortion, type Nutrients } from '../domain/nutrition'
import type { EntrySource, MealType } from '../types'
import { MEALS, type Pending } from './meals'
import { FoodLabel } from './Label'

const SOURCE: Record<EntrySource, string> = {
  openfoodfacts: 'Open Food Facts',
  usda: 'USDA FoodData Central',
  manual: t('手动输入'),
  photo: t('AI 估算'),
}

export function FoodSheet({ pending, meal, onMeal, onSave, onClose, saveLabel }: {
  pending: Pending
  meal: MealType
  onMeal: (meal: MealType) => void
  onSave: (portion: Nutrients, grams: number | undefined) => void
  onClose: () => void
  saveLabel?: string
}) {
  const [grams, setGrams] = useState(pending.grams ?? 100)
  const close = useRef<HTMLButtonElement>(null)
  useEffect(() => close.current?.focus(), [])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const portion = pending.per100g ? forPortion(pending.per100g, grams) : pending.fixed!
  const step = grams >= 200 ? 25 : 10

  return (
    <div className="sheet" role="dialog" aria-modal="true" aria-labelledby="sheet-title">
      <div className="sheet__panel">
        <div className="sheet__top">
          <p className="sheet__source">{SOURCE[pending.source]}{pending.code ? `, ${t('条码')} ${pending.code}` : ''}</p>
          <button ref={close} type="button" className="icon-btn" onClick={onClose} aria-label={t('关闭')}>×</button>
        </div>
        <h2 id="sheet-title">{pending.name}</h2>
        {pending.brand ? <p className="sheet__brand">{pending.brand}</p> : null}

        {pending.per100g ? (
          <div className="portion">
            <span className="portion__label">{t('份量')}</span>
            <button type="button" className="step" onClick={() => setGrams(Math.max(5, grams - step))} aria-label={t('减少')}>−</button>
            <label className="portion__value">
              <input inputMode="decimal" value={grams} onChange={e => setGrams(Math.max(0, Number(e.target.value) || 0))} aria-label={t('克数')} />
              <span>g</span>
            </label>
            <button type="button" className="step" onClick={() => setGrams(grams + step)} aria-label={t('增加')}>+</button>
            {pending.grams && pending.grams !== 100 ? (
              <button type="button" className="chip" onClick={() => setGrams(100)}>100 g</button>
            ) : null}
          </div>
        ) : null}

        <FoodLabel portion={portion} per100g={pending.per100g} portionGrams={pending.per100g ? grams : undefined} size="large" />
        <p className="fine">
          {pending.per100g
            ? t('颜色按英国包装正面标签的每 100 克标准判断；百分比是成年人参考摄入量的比例。')
            : t('AI 估算没有饱和脂肪、糖和盐的数据，所以标签不上色。')}
          {pending.note ? ` ${pending.note}` : ''}
        </p>

        <div className="meals" role="radiogroup" aria-label={t('加到哪一餐')}>
          {MEALS.map(([key, name]) => (
            <button key={key} type="button" role="radio" aria-checked={meal === key} className={'chip' + (meal === key ? ' is-on' : '')} onClick={() => onMeal(key)}>
              {name}
            </button>
          ))}
        </div>
        <button type="button" className="primary" onClick={() => onSave(portion, pending.per100g ? grams : undefined)}>
          {saveLabel ?? t('加到{meal}', { meal: MEALS.find(([k]) => k === meal)![1] })}
        </button>
      </div>
    </div>
  )
}
