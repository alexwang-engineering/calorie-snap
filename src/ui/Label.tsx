import { t } from '../i18n'
import { LABEL_NUTRIENTS, levelFor, percentOfRI, type Level, type LabelNutrient, type Nutrients } from '../domain/nutrition'

const NAMES: Record<LabelNutrient, string> = {
  fat: t('脂肪'),
  sat: t('饱和脂肪'),
  sugars: t('糖'),
  salt: t('盐'),
}

const LEVEL_WORD: Record<Level, string> = {
  low: t('低'),
  medium: t('中'),
  high: t('高'),
  unknown: t('无数据'),
}

const grams = (v: number | undefined) => (v === undefined ? '–' : v < 10 ? v.toFixed(1) : Math.round(v).toString())

/**
 * A UK front-of-pack style label: energy plus fat, saturates, sugars and salt,
 * with % of the adult reference intake. With per100g given, each nutrient is
 * coloured low / medium / high; a day total has no colour, as on packs.
 */
export function FoodLabel({ portion, per100g, portionGrams, drink, size = 'normal' }: {
  portion: Nutrients
  per100g?: Nutrients
  portionGrams?: number
  drink?: boolean
  size?: 'normal' | 'large'
}) {
  return (
    <div className={`fop fop--${size}`} role="group" aria-label={t('营养标签')}>
      <div className="fop__cell fop__cell--plain">
        <span>{t('能量')}</span>
        <b>{Math.round(portion.kcal)}</b>
        <small>kcal</small>
        <i>{percentOfRI('kcal', portion.kcal)}%</i>
      </div>
      {LABEL_NUTRIENTS.map(n => {
        const level: Level = per100g ? levelFor(n, per100g[n], portionGrams, drink) : 'unknown'
        const value = portion[n]
        return (
          <div key={n} className={`fop__cell ${per100g ? `fop__cell--${level}` : 'fop__cell--plain'}`}>
            <span>{NAMES[n]}</span>
            <b>{grams(value)}g</b>
            {per100g ? <small>{LEVEL_WORD[level]}</small> : <small>&nbsp;</small>}
            <i>{value === undefined ? '–' : `${percentOfRI(n, value)}%`}</i>
          </div>
        )
      })}
    </div>
  )
}

/** Four small bars for a list row: the food's levels at a glance, with words for screen readers. */
export function LevelDots({ per100g, portionGrams, drink }: { per100g?: Nutrients; portionGrams?: number; drink?: boolean }) {
  if (!per100g) return null
  const levels = LABEL_NUTRIENTS.map(n => [n, levelFor(n, per100g[n], portionGrams, drink)] as const)
  return (
    <span className="dots" role="img" aria-label={levels.map(([n, l]) => `${NAMES[n]} ${LEVEL_WORD[l]}`).join(', ')}>
      {levels.map(([n, l]) => <i key={n} className={`dot dot--${l}`} />)}
    </span>
  )
}
