import { useState, type ReactNode } from 'react'
import { DATE_LOCALE, t } from '../i18n'
import { dayStatus, monthCells, shiftMonth, type DayStatus } from '../domain/month'

const STATUS_TEXT: Record<DayStatus, string> = {
  near: t('在目标的 10% 以内'),
  over: t('比目标多 10% 以上'),
  under: t('比目标少 10% 以上'),
}

const at = (key: string) => new Date(key + 'T12:00')

/**
 * A month of days, each with its calories and a line showing how it went
 * against the goal. Tapping a logged day shows what was eaten, below.
 */
export function Month({ kcalByDay, goal, today, earliest, renderDay }: {
  kcalByDay: Map<string, number>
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
  const title = at(`${shown}-15`).toLocaleDateString(DATE_LOCALE, { month: 'long', year: 'numeric' })
  const logged = cells.filter((k): k is string => k !== null && kcalByDay.has(k))
  // Monday to Sunday headings, from a week known to start on a Monday.
  const weekdays = Array.from({ length: 7 }, (_, i) => at(`2026-06-0${i + 1}`))
  const rows: Array<Array<string | null>> = []
  for (let i = 0; i < cells.length; i += 7) rows.push(cells.slice(i, i + 7))

  return (
    <section aria-labelledby="month-title" className="month">
      <div className="week-head">
        <h2 id="month-title">{title}</h2>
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
                      aria-label={[name, `${Math.round(kcal)} kcal`, status ? STATUS_TEXT[status] : t('今天')].join(', ')}>
                      <i>{day}</i>
                      <b>{Math.round(kcal)}</b>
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
    </section>
  )
}
