import { useRef, useState, type ReactNode } from 'react'
import { DATE_LOCALE, t } from '../i18n'
import { dayStatus, monthCells, monthNutrientSummaries, monthSummaries, shiftMonth, yearColumns, type DayNutrients, type DayStatus, type HistoryNutrient } from '../domain/month'
import { REFERENCE_INTAKE } from '../domain/nutrition'

const STATUS_TEXT: Record<DayStatus, string> = {
  near: t('在目标的 10% 以内'),
  over: t('比目标多 10% 以上'),
  under: t('比目标少 10% 以上'),
}

const at = (key: string) => new Date(key + 'T12:00')

const NUTRIENT_CHOICES: ReadonlyArray<readonly ['kcal' | HistoryNutrient, string]> = [
  ['kcal', t('能量')], ['protein', t('蛋白质')], ['sat', t('饱和脂肪')], ['sugars', t('糖')], ['salt', t('盐')],
]

/**
 * A month of days, each with its calories and a line showing how it went
 * against the goal. Tapping a logged day shows what was eaten, below.
 */
export function Month({ kcalByDay, totalsByDay, goal, today, earliest, renderDay }: {
  kcalByDay: Map<string, number>
  totalsByDay: Map<string, DayNutrients>
  goal: number
  today: string
  earliest: string | null
  renderDay: (key: string) => ReactNode
}) {
  const [[year, month0], setMonth] = useState<[number, number]>(() => { const d = at(today); return [d.getFullYear(), d.getMonth()] })
  const [picked, setPicked] = useState<string | null>(null)
  const cells = monthCells(year, month0)
  const thisMonth = today.slice(0, 7)
  const shown = cells.find(Boolean)!.slice(0, 7)
  const canBack = earliest !== null && earliest.slice(0, 7) < shown
  const canForward = shown < thisMonth
  const go = (delta: number) => { setMonth(shiftMonth(year, month0, delta)); setPicked(null) }
  const heading = useRef<HTMLHeadingElement>(null)
  const summaries = monthSummaries(kcalByDay, goal, today)
  // The month-by-month table shows energy by default, or one nutrient over the months.
  const [shownNutrient, setShownNutrient] = useState<'kcal' | HistoryNutrient>('kcal')
  const monthName = (ym: string) => at(`${ym}-15`).toLocaleDateString(DATE_LOCALE, { month: 'long', year: 'numeric' })
  // Opens a month from the summary table, and takes focus up to the calendar.
  const open = (ym: string) => {
    setMonth([Number(ym.slice(0, 4)), Number(ym.slice(5, 7)) - 1]); setPicked(null)
    heading.current?.focus({ preventScroll: true })
    heading.current?.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  }
  const title = at(`${shown}-15`).toLocaleDateString(DATE_LOCALE, { month: 'long', year: 'numeric' })
  const logged = cells.filter((k): k is string => k !== null && kcalByDay.has(k))
  // Monday to Sunday headings, from a week known to start on a Monday.
  const weekdays = Array.from({ length: 7 }, (_, i) => at(`2026-06-0${i + 1}`))
  const rows: Array<Array<string | null>> = []
  for (let i = 0; i < cells.length; i += 7) rows.push(cells.slice(i, i + 7))

  return (
    <section aria-labelledby="month-title" className="month">
      <div className="week-head">
        <h2 id="month-title" ref={heading} tabIndex={-1}>{title}</h2>
        <div className="week-nav">
          <button type="button" className="chip" onClick={() => go(-1)} disabled={!canBack}>{t('← 上个月')}</button>
          {canForward ? <button type="button" className="chip" onClick={() => go(1)}>{t('下个月 →')}</button> : null}
        </div>
      </div>
      {logged.length === 0 ? <p className="gentle">{t('这个月还没有记录。')}</p> : null}
      <table className="cal">
        <caption className="sr-only">{t('{month} 每天的热量', { month: title })}</caption>
        <thead>
          <tr>{weekdays.map(d => <th key={d.getDay()} scope="col" abbr={d.toLocaleDateString(DATE_LOCALE, { weekday: 'long' })}>{d.toLocaleDateString(DATE_LOCALE, { weekday: 'narrow' })}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((row, r) => (
            <tr key={r}>
              {Array.from({ length: 7 }, (_, c) => {
                const key = row[c] ?? null
                if (!key) return <td key={c} />
                const kcal = kcalByDay.get(key)
                const day = at(key).getDate()
                const isToday = key === today
                if (kcal === undefined) {
                  return <td key={c}><span className={'cal__day' + (isToday ? ' is-today' : '') + (key > today ? ' is-future' : '')}><i>{day}</i></span></td>
                }
                // Today isn't over yet, so it gets no verdict.
                const status = isToday ? null : dayStatus(kcal, goal)
                const name = at(key).toLocaleDateString(DATE_LOCALE, { weekday: 'long', day: 'numeric', month: 'long' })
                return (
                  <td key={c}>
                    <button type="button" aria-pressed={picked === key} onClick={() => setPicked(picked === key ? null : key)}
                      className={'cal__day has-data' + (status ? ` cal__day--${status}` : '') + (isToday ? ' is-today' : '') + (picked === key ? ' is-picked' : '')}
                    >
                      {/* The name starts with what is shown (the day and its kcal), so
                          voice control users can say what they see; the rest is read out. */}
                      <i>{day}</i>{' '}
                      <b>{Math.round(kcal)}</b>
                      <span className="sr-only">{' kcal, ' + [name, status ? STATUS_TEXT[status] : t('今天')].join(', ')}</span>
                    </button>
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="fine">{t('绿线：在目标的 10% 以内。黄线：比目标多 10% 以上。点一天看那天吃了什么。')}</p>
      {picked ? (
        <div className="day-detail">
          <h3>{at(picked).toLocaleDateString(DATE_LOCALE, { weekday: 'long', day: 'numeric', month: 'long' })}<span>{Math.round(kcalByDay.get(picked) ?? 0)} kcal</span></h3>
          {renderDay(picked)}
        </div>
      ) : null}
      {summaries.length ? (
        <>
          <h3 id="year-title">{t('一年总览')}</h3>
          <YearStrip kcalByDay={kcalByDay} goal={goal} today={today} onOpen={open} />
          <div className="months-head">
            <h3 id="months-title">{t('每月概览')}</h3>
            <label className="months-show">{t('显示')}{' '}
              <select value={shownNutrient} onChange={e => setShownNutrient(e.target.value as 'kcal' | HistoryNutrient)}>
                {NUTRIENT_CHOICES.map(([k, name]) => <option key={k} value={k}>{name}</option>)}
              </select>
            </label>
          </div>
          {shownNutrient === 'kcal' ? (
            <>
              <table className="table months" aria-labelledby="months-title">
                <thead>
                  <tr><th scope="col">{t('月份')}</th><th scope="col">{t('天数')}</th><th scope="col">{t('每天千卡')}</th><th scope="col">{t('接近目标')}</th></tr>
                </thead>
                <tbody>
                  {summaries.map(m => (
                    <tr key={m.month}>
                      <th scope="row"><button type="button" className="months__open" aria-current={m.month === shown ? 'true' : undefined} onClick={() => open(m.month)}>{monthName(m.month)}</button></th>
                      <td>{m.days}</td>
                      <td>{Math.round(m.avg).toLocaleString(DATE_LOCALE)}</td>
                      <td>{m.near}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="fine">{t('接近目标：在目标的 10% 以内。只算已经过完、有记录的日子。点月份在上面的日历里打开它。')}</p>
            </>
          ) : (() => {
            const rows = monthNutrientSummaries(totalsByDay, shownNutrient, today)
            const name = NUTRIENT_CHOICES.find(([k]) => k === shownNutrient)![1]
            const anyIncomplete = rows.some(m => m.incomplete > 0)
            return (
              <>
                <table className="table months" aria-labelledby="months-title">
                  <thead>
                    <tr><th scope="col">{t('月份')}</th><th scope="col">{t('天数')}</th><th scope="col">{t('每天 {nutrient}', { nutrient: name })}</th><th scope="col">{t('参考摄入量')}</th></tr>
                  </thead>
                  <tbody>
                    {rows.map(m => (
                      <tr key={m.month}>
                        <th scope="row"><button type="button" className="months__open" aria-current={m.month === shown ? 'true' : undefined} onClick={() => open(m.month)}>{monthName(m.month)}</button></th>
                        <td>{m.days}</td>
                        <td>{m.avg.toLocaleString(DATE_LOCALE, { maximumFractionDigits: 1 })} g{m.incomplete ? <><span aria-hidden="true" title={lowNote(m.incomplete)}> *</span><span className="sr-only">{' ' + lowNote(m.incomplete)}</span></> : null}</td>
                        <td>{Math.round((m.avg / REFERENCE_INTAKE[shownNutrient]) * 100)}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p className="fine">
                  {t('每天平均，和成年人参考摄入量（{nutrient} {ri} 克）比。只算已经过完、有记录的日子。', { nutrient: name, ri: REFERENCE_INTAKE[shownNutrient] })}
                  {anyIncomplete ? ` ${t('* 有些食物没有这项数据，那几天的数字可能偏低。')}` : ''}
                </p>
              </>
            )
          })()}
        </>
      ) : null}
    </section>
  )
}

/**
 * The last 53 weeks as one small square per day, coloured like the calendar
 * lines. A picture for a glance: the numbers are in the table below it, so the
 * grid itself is one image with a text summary for screen readers. Tapping a
 * day opens its month in the calendar.
 */
function YearStrip({ kcalByDay, goal, today, onOpen }: {
  kcalByDay: Map<string, number>
  goal: number
  today: string
  onOpen: (ym: string) => void
}) {
  const cols = yearColumns(today)
  const first = cols[0][0]!
  const count = { near: 0, over: 0, under: 0 }
  for (const [key, kcal] of kcalByDay) if (key >= first && key < today) count[dayStatus(kcal, goal)]++
  const logged = count.near + count.over + count.under
  const label = t('过去一年：记录天数 {days}，{near} 天接近目标，{over} 天超出，{under} 天偏少。', { days: logged, near: count.near, over: count.over, under: count.under })
  // Every other month gets a label over its first column (a phone has about
  // seven pixels a week, too narrow for twelve names); none at the right edge.
  const labels = cols.map((col, i) => {
    const k = col[0]
    if (!k || i === 0 || i > cols.length - 3 || cols[i - 1][0]!.slice(0, 7) === k.slice(0, 7)) return ''
    const d = new Date(k + 'T12:00')
    return d.getMonth() % 2 === 0 ? d.toLocaleDateString(DATE_LOCALE, { month: 'short' }) : ''
  })
  return (
    <div className="year">
      <div className="year__grid" role="img" aria-label={label}>
        {cols.map((col, i) => (
          <div key={i} className="year__col" data-month={labels[i] || undefined}>
            {col.map((key, d) => {
              if (!key) return <span key={d} className="year__day is-future" />
              const kcal = kcalByDay.get(key)
              const status = kcal === undefined || key === today ? null : dayStatus(kcal, goal)
              return <span key={d} className={'year__day' + (status ? ` year__day--${status}` : kcal !== undefined ? ' year__day--today' : '')}
                title={kcal === undefined ? undefined : `${key}: ${Math.round(kcal)} kcal`}
                onClick={kcal === undefined ? undefined : () => onOpen(key.slice(0, 7))} />
            })}
          </div>
        ))}
      </div>
      <p className="fine" aria-hidden="true">{label}</p>
    </div>
  )
}

function lowNote(n: number) {
  return n === 1 ? t('有 1 天缺数据，可能偏低') : t('有 {n} 天缺数据，可能偏低', { n })
}
