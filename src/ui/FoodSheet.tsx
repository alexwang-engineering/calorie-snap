import { useEffect, useRef, useState } from 'react'
import { t } from '../i18n'
import { forPortion, type Nutrients } from '../domain/nutrition'
import { parseAmount } from '../domain/number'
import type { EntrySource, MealType } from '../types'
import { MEALS, timesAmount, type Pending } from './meals'
import { MealPicker } from './MealPicker'
import { useBackCloses, useDialogFocus } from './dialogFocus'
import { FoodLabel } from './Label'

const SOURCE: Record<EntrySource, string> = {
  openfoodfacts: 'Open Food Facts',
  usda: 'USDA FoodData Central',
  manual: t('手动输入'),
  photo: t('AI 估算'),
}

/** What the sheet hands back: the portion eaten, and the details that may have been changed on it. */
export interface SavedFood {
  portion: Nutrients
  grams?: number
  day: string
  amount?: string
  name: string
}

export function FoodSheet({ pending, meal, onMeal, day, today, canRename, onSave, onClose, saveLabel }: {
  pending: Pending
  meal: MealType
  onMeal: (meal: MealType) => void
  /** The day it was eaten (YYYY-MM-DD), up to today. */
  day: string
  today: string
  onSave: (saved: SavedFood) => void
  /** Editing an entry: its name can be changed too. */
  canRename?: boolean
  onClose: () => void
  saveLabel?: string
}) {
  // Kept as typed, so "12." on the way to "12.5" is not rewritten under your thumb.
  const [typed, setTyped] = useState(String(pending.grams ?? 100))
  const parsed = parseAmount(typed)
  const grams = parsed !== undefined && parsed > 0 ? parsed : 0
  const setGrams = (g: number) => setTyped(String(Math.round(g * 10) / 10))
  const gramsOk = !pending.per100g || grams > 0
  const [name, setName] = useState(pending.name)
  const [eatenOn, setEatenOn] = useState(day)
  const dayOk = eatenOn !== '' && eatenOn <= today
  const close = useRef<HTMLButtonElement>(null)
  const dialog = useRef<HTMLDivElement>(null)
  useDialogFocus(dialog)
  useBackCloses(onClose)
  useEffect(() => close.current?.focus(), [])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  // An estimate has no weight, so its portion is a number of helpings.
  const [times, setTimes] = useState(1)
  const portion = pending.per100g ? forPortion(pending.per100g, grams) : forPortion(pending.fixed!, times * 100)
  const amount = pending.amount && timesAmount(pending.amount, times)
  const unit = pending.drink ? 'ml' : 'g'
  const step = grams >= 200 ? 25 : grams > 10 ? 10 : 1

  return (
    <div ref={dialog} className="sheet" role="dialog" aria-modal="true" aria-labelledby="sheet-title">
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
            <button type="button" className="step" onClick={() => setGrams(Math.max(1, grams - step))} aria-label={t('减少')}>−</button>
            <label className="portion__value">
              <input inputMode="decimal" value={typed} onChange={e => setTyped(e.target.value)} aria-label={pending.drink ? t('毫升数') : t('克数')} aria-invalid={!gramsOk} />
              <span>{unit}</span>
            </label>
            <button type="button" className="step" onClick={() => setGrams(grams + step)} aria-label={t('增加')}>+</button>
            {pending.grams && pending.grams !== 100 ? (
              <button type="button" className="chip" onClick={() => setGrams(100)}>100 {unit}</button>
            ) : null}
          </div>
        ) : (
          <div className="portion" role="group" aria-label={t('份量')}>
            <span className="portion__label" aria-hidden="true">{t('份量')}</span>
            {([[0.5, '½'], [1, '1'], [1.5, '1½'], [2, '2']] as const).map(([n, label]) => (
              <button key={n} type="button" className={'chip' + (times === n ? ' is-on' : '')} aria-pressed={times === n} onClick={() => setTimes(n)}>× {label}</button>
            ))}
          </div>
        )}

        {gramsOk ? null : <p className="warn" role="alert">{pending.drink ? t('请输入大于 0 的毫升数。') : t('请输入大于 0 的克数。')}</p>}

        <FoodLabel portion={portion} per100g={pending.per100g} portionGrams={pending.per100g ? grams : undefined} drink={pending.drink} size="large" />
        <p className="fine">
          {pending.per100g
            ? pending.drink ? t('颜色按英国饮料标签的每 100 毫升标准判断；百分比是成年人参考摄入量的比例。') : t('颜色按英国包装正面标签的每 100 克标准判断；百分比是成年人参考摄入量的比例。')
            : t('AI 估算没有饱和脂肪、糖和盐的数据，所以标签不上色。')}
          {!pending.per100g && pending.amount ? ` ${t('估算份量：{amount}。', { amount: pending.amount })}` : ''}
        </p>

        <MealPicker meal={meal} onMeal={onMeal} />
        {canRename ? (
          <label className="sheet__day">{t('名称')}
            <input value={name} maxLength={120} onChange={e => setName(e.target.value)} />
          </label>
        ) : null}
        <label className="sheet__day">{t('日期')}
          <input type="date" value={eatenOn} max={today} aria-invalid={!dayOk} onChange={e => setEatenOn(e.target.value)} />
        </label>
        {dayOk ? null : <p className="warn" role="alert">{t('请选今天或更早的日期。')}</p>}
        <button type="button" className="primary" disabled={!gramsOk || !dayOk} onClick={() => onSave({ portion, grams: pending.per100g ? grams : undefined, day: eatenOn, amount, name: name.trim() || pending.name })}>
          {saveLabel ?? t('加到{meal}', { meal: MEALS.find(([k]) => k === meal)![1] })}
        </button>
      </div>
    </div>
  )
}
