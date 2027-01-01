import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type PointerEvent, type ReactNode } from 'react'
import './App.css'
import { DATE_LOCALE, LANG, switchLang, t } from './i18n'
import { createLogEntry, loadEntries, saveEntries, updateLogEntry, damagedLog, ENTRIES_KEY } from './services/logService'
import { dayText } from './services/dayText'
import { download, downloadBackup } from './services/download'
import { backupDue, backupFileName, daysSinceBackup, entriesToCsv, mergeEntries, parseBackup, remindLater } from './services/backup'
import { PROFILE_KEY, computeGoals, loadProfile, saveProfile, type UserProfile } from './services/profileService'
import { lookupBarcode, makeCachedSearch, type FoodItem } from './services/foodData'
import { barcodeProblem, cleanBarcode } from './domain/barcode'
import { preparePhoto } from './services/photo'
import { createDetector, type Detector } from './services/barcodeScanner'
import { findEntries, matchPastFoods, pastFoodByCode } from './services/pastFoods'
import { REFERENCE_INTAKE, totals, type Nutrients } from './domain/nutrition'
import { DEFAULT_GOALS, type LogEntry, type MacroGoals, type MealType } from './types'
import { ProfileSetup } from './components/ProfileSetup'
import { FoodLabel, LevelDots } from './ui/Label'
import { FoodSheet, type SavedFood } from './ui/FoodSheet'
import { MANUAL_FIELDS, readManual } from './ui/manualEntry'
import { radioKeyTarget } from './ui/dialogFocus'
import { MealPicker } from './ui/MealPicker'
import { MEALS, type Pending } from './ui/meals'
import { Month } from './ui/Month'

// API base resolution (unchanged): localStorage override, build-time VITE_API_BASE,
// packaged Electron, or same origin in dev and on the LAN.
const API_BASE =
  localStorage.getItem('cs_api_base') ||
  (import.meta.env.VITE_API_BASE as string | undefined) ||
  (window.location.protocol === 'file:' ? 'http://127.0.0.1:5174' : '')

// The public web page is a static site with no proxy, so the two AI methods are off there.
const AI_AVAILABLE =
  !window.location.hostname.endsWith('.github.io') || Boolean(localStorage.getItem('cs_api_base'))

const SETUP_SKIPPED_KEY = 'cs_setup_skipped'
type Tab = 'today' | 'add' | 'week'
type Method = 'search' | 'barcode' | 'manual' | 'photo' | 'describe'

type AiEstimate = { name: string; amount: string; calories: number; protein: number; carbs: number; fat: number }
type ParsedMealItem = { name: string; quantity_description?: string; calories: number; protein_g: number; carbs_g: number; fat_g: number }

const localKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const entryDay = (e: LogEntry) => localKey(new Date(e.createdAt))
const asNutrients = (e: LogEntry): Nutrients => ({ kcal: e.calories, protein: e.protein, carbs: e.carbs, fat: e.fat, sat: e.sat, sugars: e.sugars, salt: e.salt })
const mealForNow = (): MealType => { const h = new Date().getHours(); return h < 11 ? 'breakfast' : h < 15 ? 'lunch' : h < 21 ? 'dinner' : 'snack' }

// The time given to a meal that is logged for an earlier day.
const MEAL_TIME: Record<MealType, string> = { breakfast: '08:00', lunch: '13:00', snack: '16:00', dinner: '19:00' }
const inTimeOrder = (list: LogEntry[]) => list.sort((a, b) => a.createdAt.localeCompare(b.createdAt))
const portionText = (e: LogEntry) => `${e.grams} ${e.drink ? 'ml' : 'g'}`
const shortDay = (key: string) => new Date(key + 'T12:00').toLocaleDateString(DATE_LOCALE, { day: 'numeric', month: 'short' })

const TILE_COLOURS = ['oat', 'tomato', 'leaf', 'berry', 'sky', 'plum']

export default function App() {
  const [entries, setEntries] = useState<LogEntry[]>(loadEntries)
  const [profile, setProfile] = useState<UserProfile | null>(loadProfile)
  const [skipped, setSkipped] = useState(() => localStorage.getItem(SETUP_SKIPPED_KEY) === '1')
  const [editingProfile, setEditingProfile] = useState(false)
  const [tab, setTab] = useState<Tab>('today')
  const [meal, setMealState] = useState<MealType>(mealForNow)
  // A meal picked by hand sticks for a while; otherwise the default follows the
  // clock, so an app left open since breakfast does not log dinner as breakfast.
  const mealPickedAt = useRef(0)
  const setMeal = useCallback((m: MealType) => { mealPickedAt.current = Date.now(); setMealState(m) }, [])
  const [pending, setPending] = useState<Pending | null>(null)
  const [remind, setRemind] = useState(() => backupDue(entries.length))
  const [editing, setEditing] = useState<{ entry: LogEntry; meal: MealType } | null>(null)
  // undoIds: entries just added (undo removes them). restore: an entry just deleted (undo puts it back).
  const [toast, setToast] = useState<{ text: string; undoIds?: string[]; restore?: LogEntry } | null>(null)

  const [saveFailed, setSaveFailed] = useState(false)
  useEffect(() => { setSaveFailed(!saveEntries(entries)) }, [entries])
  // A message with Undo stays a little longer, and waits while you point at it or focus it.
  const [toastHeld, setToastHeld] = useState(false)
  // Pressing Undo removes the focused button without a blur, so each message starts unheld.
  useEffect(() => { setToastHeld(false) }, [toast])
  useEffect(() => {
    if (!toast || toastHeld) return
    const id = setTimeout(() => setToast(null), toast.undoIds || toast.restore ? 8000 : 5000)
    return () => clearTimeout(id)
  }, [toast, toastHeld])

  // The app open in a second tab or window: take over what it saved, or the next
  // change made here would write an older log over it.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.newValue === null) return
      if (e.key === ENTRIES_KEY) setEntries(loadEntries())
      if (e.key === PROFILE_KEY) setProfile(loadProfile())
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  // "Today" moves on at midnight even if the app is left open (a PWA on a phone
  // often is), and is re-checked whenever the app comes back to the front.
  const [today, setToday] = useState(() => localKey(new Date()))
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>
    const refresh = () => {
      setToday(localKey(new Date()))
      if (Date.now() - mealPickedAt.current > 30 * 60_000) setMealState(mealForNow())
      clearTimeout(timer)
      const next = new Date()
      next.setHours(24, 0, 1, 0)
      timer = setTimeout(refresh, next.getTime() - Date.now())
    }
    const onVisible = () => { if (document.visibilityState === 'visible') refresh() }
    refresh()
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('focus', refresh)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('focus', refresh)
    }
  }, [])

  const goals = profile ? computeGoals(profile) : DEFAULT_GOALS
  const goal = goals.calories
  const todayEntries = useMemo(() => entries.filter(e => entryDay(e) === today), [entries, today])
  const yesterdayEntries = useMemo(() => {
    const d = new Date(`${today}T12:00`)
    d.setDate(d.getDate() - 1)
    return entries.filter(e => entryDay(e) === localKey(d))
  }, [entries, today])
  const kcalByDay = useMemo(() => {
    const m = new Map<string, number>()
    for (const e of entries) m.set(entryDay(e), (m.get(entryDay(e)) ?? 0) + e.calories)
    return m
  }, [entries])
  const earliest = useMemo(() => [...kcalByDay.keys()].sort()[0] ?? null, [kcalByDay])
  // Each day's nutrient totals, for the month-by-month history.
  const totalsByDay = useMemo(() => {
    const lists = new Map<string, Nutrients[]>()
    for (const e of entries) lists.set(entryDay(e), [...(lists.get(entryDay(e)) ?? []), asNutrients(e)])
    return new Map([...lists].map(([k, list]) => [k, totals(list)]))
  }, [entries])
  const day = useMemo(() => totals(todayEntries.map(asNutrients)), [todayEntries])

  const usual = useMemo(() => {
    const counts = new Map<string, { entry: LogEntry; count: number; atMeal: number }>()
    for (const e of entries) {
      if (!e.per100g || !e.grams) continue
      const key = `${e.brand ?? ''}|${e.name}`.toLowerCase()
      const hit = counts.get(key)
      counts.set(key, {
        entry: hit && hit.entry.createdAt > e.createdAt ? hit.entry : e,
        count: (hit?.count ?? 0) + 1,
        atMeal: (hit?.atMeal ?? 0) + (e.meal === meal ? 1 : 0),
      })
    }
    // What you usually have at this meal first, then your other regulars.
    return [...counts.values()].sort((a, b) => b.atMeal - a.atMeal || b.count - a.count).slice(0, 5)
  }, [entries, meal])

  const newEntry = (p: Pending, portion: Nutrients, grams: number | undefined, mealType: MealType, day = localKey(new Date())) =>
    createLogEntry({
      name: p.name, brand: p.brand, source: p.source, meal: mealType,
      calories: Math.round(portion.kcal), protein: round1(portion.protein), carbs: round1(portion.carbs), fat: round1(portion.fat),
      sat: opt(portion.sat), sugars: opt(portion.sugars), salt: opt(portion.salt, 2),
      grams, per100g: p.per100g, code: p.code, drink: p.drink, date: day,
      amount: grams ? `${grams} ${p.drink ? 'ml' : 'g'}` : p.amount,
    }, day === localKey(new Date()) ? new Date() : new Date(`${day}T${MEAL_TIME[mealType]}`))

  // Ask the browser not to clear the log when the device runs low on space.
  const askedToKeep = useRef(false)
  const keepStorage = () => {
    if (askedToKeep.current) return
    askedToKeep.current = true
    void navigator.storage?.persist?.().catch(() => false)
  }

  const add = (p: Pending, portion: Nutrients, grams: number | undefined, mealType: MealType, day = localKey(new Date())) => {
    const entry = newEntry(p, portion, grams, mealType, day)
    setEntries(list => inTimeOrder([...list, entry]))
    keepStorage()
    setToast({
      text: day === localKey(new Date())
        ? t('已加到{meal}：{name}', { meal: mealName(mealType), name: p.name })
        : t('已加到{day}的{meal}：{name}', { day: shortDay(day), meal: mealName(mealType), name: p.name }),
      undoIds: [entry.id],
    })
  }

  // Several foods at once (a described meal), with one Undo for all of them.
  const addAll = (foods: Pending[], mealType: MealType) => {
    const fresh = foods.map(p => newEntry(p, p.fixed!, undefined, mealType))
    setEntries(list => [...list, ...fresh])
    setToast({ text: addedText(fresh.length, mealType), undoIds: fresh.map(e => e.id) })
  }

  const logUsual = (e: LogEntry) => {
    if (!e.per100g || !e.grams) return
    const f = e.grams / 100
    add({ name: e.name, brand: e.brand, source: e.source, per100g: e.per100g, code: e.code, drink: e.drink }, {
      kcal: e.per100g.kcal * f, protein: e.per100g.protein * f, carbs: e.per100g.carbs * f, fat: e.per100g.fat * f,
      sat: e.per100g.sat === undefined ? undefined : e.per100g.sat * f,
      sugars: e.per100g.sugars === undefined ? undefined : e.per100g.sugars * f,
      salt: e.per100g.salt === undefined ? undefined : e.per100g.salt * f,
    }, e.grams, meal)
  }

  const saveEdit = (entry: LogEntry, { portion, grams, day, amount = entry.amount, name }: SavedFood, mealType: MealType) => {
    const patch: Partial<LogEntry> = { meal: mealType, name }
    if (day !== entryDay(entry)) {
      // Same time of day, on the day chosen.
      const at = new Date(entry.createdAt)
      const [y, m, d] = day.split('-').map(Number)
      at.setFullYear(y, m - 1, d)
      Object.assign(patch, { createdAt: at.toISOString(), date: day })
    }
    if (!entry.per100g || grams !== undefined) {
      Object.assign(patch, {
        calories: Math.round(portion.kcal), protein: round1(portion.protein), carbs: round1(portion.carbs), fat: round1(portion.fat),
        sat: opt(portion.sat), sugars: opt(portion.sugars), salt: opt(portion.salt, 2),
        ...(grams === undefined ? { amount } : { grams, amount: `${grams} ${entry.drink ? 'ml' : 'g'}` }),
      })
    }
    setEntries(list => inTimeOrder(list.map(e => e.id === entry.id ? updateLogEntry(e, patch) : e)))
    setToast({ text: t('已更新：{name}', { name }) })
  }

  const undo = (ids: string[]) => { setEntries(list => list.filter(e => !ids.includes(e.id))); setToast({ text: t('已撤销') }) }
  // Log a whole meal from an earlier day again, now, with the same portions.
  const repeatMeal = (list: LogEntry[], mealType: MealType) => {
    const fresh = list.map(e => createLogEntry({
      name: e.name, brand: e.brand, source: e.source, meal: mealType,
      calories: e.calories, protein: e.protein, carbs: e.carbs, fat: e.fat, sat: e.sat, sugars: e.sugars, salt: e.salt,
      grams: e.grams, per100g: e.per100g, code: e.code, drink: e.drink, amount: e.amount, date: localKey(new Date()),
    }))
    setEntries(all => [...all, ...fresh])
    setToast({ text: addedText(fresh.length, mealType), undoIds: fresh.map(e => e.id) })
  }
  // The phone's share sheet where there is one, otherwise the clipboard.
  const shareDay = async (day: string) => {
    const text = dayText(day, entries.filter(e => entryDay(e) === day), goal)
    try {
      if (navigator.share) { await navigator.share({ text }); return }
      await navigator.clipboard.writeText(text)
      setToast({ text: t('已复制这一天的记录') })
    } catch (error) {
      if ((error as Error).name !== 'AbortError') setToast({ text: t('没能分享，再试一次') })
    }
  }
  const remove = (id: string) => {
    const gone = entries.find(e => e.id === id)
    setEntries(list => list.filter(e => e.id !== id))
    setToast({ text: gone ? t('已删除：{name}', { name: gone.name }) : t('已删除'), restore: gone })
  }
  const unremove = (entry: LogEntry) => {
    setEntries(list => (list.some(e => e.id === entry.id) ? list : inTimeOrder([...list, entry])))
    setToast({ text: t('已恢复：{name}', { name: entry.name }) })
  }
  const restore = (text: string) => {
    const parsed = parseBackup(text)
    if (!parsed.ok) {
      setToast({ text: parsed.reason === 'newer-version' ? t('这个备份来自更新的版本，请先更新应用。') : t('这不是 Calorie Snap 的备份文件。') })
      return
    }
    const { entries: merged, added } = mergeEntries(entries, parsed.entries)
    if (added) setEntries(merged)
    const profileRestored = profile === null && parsed.profile !== null
    if (profileRestored) setProfile(saveProfile(parsed.profile!, parsed.profile))
    setToast({ text: added || profileRestored ? added === 1 ? t('已恢复 1 条记录') : t('已恢复 {n} 条记录', { n: added }) : t('备份里的记录都已经在了') })
  }

  // Each tab starts at its top, not where the last one was scrolled to.
  const shownTab = useRef(tab)
  useEffect(() => {
    if (shownTab.current !== tab) window.scrollTo(0, 0)
    shownTab.current = tab
  }, [tab])

  // The profile form replaces the whole screen, so put focus back on the Goals button when it closes.
  const goalsButton = useRef<HTMLButtonElement>(null)
  const wasEditing = useRef(false)
  useEffect(() => {
    if (wasEditing.current && !editingProfile) goalsButton.current?.focus()
    wasEditing.current = editingProfile
  }, [editingProfile])

  const needsSetup = profile === null && !skipped
  if (needsSetup || editingProfile) {
    return (
      <ProfileSetup
        profile={profile}
        onSave={fields => { setProfile(saveProfile(fields, profile)); setEditingProfile(false) }}
        onCancel={profile ? () => setEditingProfile(false) : undefined}
        onSkip={profile ? undefined : () => { localStorage.setItem(SETUP_SKIPPED_KEY, '1'); setSkipped(true) }}
      />
    )
  }

  return (
    <div className="app">
      <header className="top">
        <div>
          <h1 className="brand">Calorie Snap</h1>
          <p className="date">{new Date(`${today}T12:00:00`).toLocaleDateString(DATE_LOCALE, { weekday: 'long', day: 'numeric', month: 'long' })}</p>
        </div>
        <div className="top__actions">
          <button type="button" className="chip" onClick={() => switchLang(LANG === 'zh' ? 'en' : 'zh')}>{LANG === 'zh' ? 'English' : '中文'}</button>
          <button ref={goalsButton} type="button" className="chip" onClick={() => setEditingProfile(true)}>{profile ? t('目标') : t('设置目标')}</button>
        </div>
      </header>

      {saveFailed ? (
        <div className="save-failed" role="alert">
          <p>{t('刚才的改动没能存下来，浏览器的存储空间可能满了。关掉页面前先下载一份备份。')}</p>
          <button type="button" className="chip" onClick={() => downloadBackup(entries, profile)}>{t('下载备份')}</button>
        </div>
      ) : null}

      <main className="main" id="main">
        {tab === 'today' ? (
          <Today goals={goals} day={day} entries={todayEntries} usual={usual} meal={meal} onMeal={setMeal} onUsual={logUsual} yesterday={yesterdayEntries} onRepeat={repeatMeal}
            onOpenUsual={e => setPending(entryToPending(e))}
            onRemove={remove} onAdd={() => setTab('add')} hasProfile={profile !== null}
            onEdit={e => setEditing({ entry: e, meal: e.meal })}>
            {remind ? (
              <section className="remind" aria-label={t('备份提醒')}>
                <p>{t('你的 {n} 条记录只在这个浏览器里，已经一个月没有备份了。', { n: entries.length })}</p>
                <button type="button" className="chip" onClick={() => { downloadBackup(entries, profile); setRemind(false) }}>{t('下载备份')}</button>
                <button type="button" className="chip" onClick={() => { remindLater(); setRemind(false) }}>{t('过两周再说')}</button>
              </section>
            ) : null}
          </Today>
        ) : tab === 'add' ? (
          <Add onPick={setPending} onAddAll={foods => { addAll(foods, meal); setTab('today') }} entries={entries} />
        ) : (
          <>
            <Week onShare={day => void shareDay(day)} entries={entries} goal={goal} today={today} onEdit={e => setEditing({ entry: e, meal: e.meal })} onRemove={remove} onRepeat={(list, m) => { repeatMeal(list, m); setTab('today') }} />
            <Month kcalByDay={kcalByDay} totalsByDay={totalsByDay} goal={goal} today={today} earliest={earliest}
              renderDay={key => <>
                {totalsByDay.has(key) ? <FoodLabel portion={totalsByDay.get(key)!} /> : null}
                <MealList entries={entries.filter(e => entryDay(e) === key)} onEdit={e => setEditing({ entry: e, meal: e.meal })} onRemove={remove} level={4} />
                {totalsByDay.has(key) ? <button type="button" className="chip share" onClick={() => void shareDay(key)}>{t('分享这一天')}</button> : null}
              </>} />
            <FindInLog entries={entries} onEdit={e => setEditing({ entry: e, meal: e.meal })} />
            <YourData entries={entries} profile={profile} onRestore={restore} />
          </>
        )}
      </main>

      <nav className="tabs" aria-label={t('主导航')}>
        {([['today', t('今天')], ['add', t('添加')], ['week', t('本周')]] as const).map(([key, label]) => (
          <button key={key} type="button" className={'tab' + (tab === key ? ' is-on' : '')} aria-current={tab === key ? 'page' : undefined} onClick={() => setTab(key)}>
            {label}
          </button>
        ))}
      </nav>

      {pending ? (
        <FoodSheet pending={pending} meal={meal} onMeal={setMeal} onClose={() => setPending(null)} day={today} today={today}
          onSave={({ portion, grams, day, amount }) => { add({ ...pending, amount }, portion, grams, meal, day); setPending(null); setTab('today') }} />
      ) : null}

      {editing ? (
        <FoodSheet
          pending={{
            name: editing.entry.name, brand: editing.entry.brand, source: editing.entry.source, code: editing.entry.code, drink: editing.entry.drink,
            per100g: editing.entry.per100g, grams: editing.entry.grams, amount: editing.entry.amount,
            fixed: { kcal: editing.entry.calories, protein: editing.entry.protein, carbs: editing.entry.carbs, fat: editing.entry.fat, sat: editing.entry.sat, sugars: editing.entry.sugars, salt: editing.entry.salt },
          }}
          meal={editing.meal} onMeal={m => setEditing({ ...editing, meal: m })} onClose={() => setEditing(null)}
          saveLabel={t('保存修改')} day={entryDay(editing.entry)} today={today}
          canRename onSave={saved => { saveEdit(editing.entry, saved, editing.meal); setEditing(null) }} />
      ) : null}

      <div className="toast-wrap" role="status" aria-live="polite">
        {toast ? (
          <div className="toast" onPointerEnter={() => setToastHeld(true)} onPointerLeave={() => setToastHeld(false)}
            onFocus={() => setToastHeld(true)} onBlur={() => setToastHeld(false)}>
            <span>{toast.text}</span>
            {toast.undoIds ? <button type="button" onClick={() => undo(toast.undoIds!)}>{t('撤销')}</button> : null}
            {toast.restore ? <button type="button" onClick={() => unremove(toast.restore!)}>{t('撤销')}</button> : null}
          </div>
        ) : null}
      </div>
    </div>
  )
}

function addedText(n: number, meal: MealType) {
  return n === 1 ? t('已把 1 样加到今天的{meal}', { meal: mealName(meal) }) : t('已把 {n} 样加到今天的{meal}', { n, meal: mealName(meal) })
}
function mealName(m: MealType) { return MEALS.find(([k]) => k === m)![1] }
function round1(v: number) { return Math.round(v * 10) / 10 }
function opt(v: number | undefined, digits = 1) { return v === undefined ? undefined : Math.round(v * 10 ** digits) / 10 ** digits }

// ── Today ─────────────────────────────────────────────────────────────

function Today({ children, yesterday, onRepeat, goals, day, entries, usual, meal, onMeal, onUsual, onOpenUsual, onRemove, onAdd, hasProfile, onEdit }: {
  children?: ReactNode; yesterday: LogEntry[]; onRepeat: (list: LogEntry[], meal: MealType) => void
  goals: MacroGoals; day: ReturnType<typeof totals>; entries: LogEntry[]; usual: Array<{ entry: LogEntry; count: number }>
  meal: MealType; onMeal: (m: MealType) => void; onUsual: (e: LogEntry) => void; onOpenUsual: (e: LogEntry) => void
  onRemove: (id: string) => void; onAdd: () => void; hasProfile: boolean; onEdit: (e: LogEntry) => void
}) {
  const goal = goals.calories
  const left = Math.round(goal - day.kcal)
  // Nothing logged for this meal yet, and yesterday there was: offer the same again.
  const again = entries.some(e => e.meal === meal) ? [] : yesterday.filter(e => e.meal === meal)
  const missingNote = Object.keys(day.missing).length > 0
  return (
    <>
      <section className="today" aria-labelledby="left-title">
        <h2 id="left-title" className="sr-only">{t('今天')}</h2>
        <p className="big">
          {left >= 0 ? left.toLocaleString(DATE_LOCALE) : Math.abs(left).toLocaleString(DATE_LOCALE)}
          <span>{left >= 0 ? t('千卡还能吃，目标 {goal}', { goal: goal.toLocaleString(DATE_LOCALE) }) : t('千卡超过了 {goal} 的目标', { goal: goal.toLocaleString(DATE_LOCALE) })}</span>
        </p>
        <p className="gentle">
          {entries.length === 0
            ? t('今天还没有记录。从下面常吃的食物开始，或者点“添加”。')
            : left > 400 ? t('还有空间吃一顿正常的饭。') : left >= 0 ? t('今天差不多了，来点小吃也行。') : t('今天吃得多一些，没关系，看一周的趋势更重要。')}
          {hasProfile ? '' : ` ${t('目标是默认值；设置目标后会按你的身体数据计算。')}`}
        </p>
        <FoodLabel portion={day} />
        <p className="fine">
          {t('今天到现在为止，占成年人参考摄入量的百分比（能量 {kcal} 千卡、脂肪 {fat} 克、饱和脂肪 {sat} 克、糖 {sugars} 克、盐 {salt} 克）。', {
            kcal: REFERENCE_INTAKE.kcal, fat: REFERENCE_INTAKE.fat, sat: REFERENCE_INTAKE.sat, sugars: REFERENCE_INTAKE.sugars, salt: REFERENCE_INTAKE.salt,
          })}
          {missingNote ? ` ${t('有些食物缺少数据，所以总数可能偏低。')}` : ''}
        </p>
        <h3 id="macros-title">{t('离今天的目标还有多远')}</h3>
        <ul className="macros" aria-labelledby="macros-title">
          {([['protein', t('蛋白质')], ['carbs', t('碳水')], ['fat', t('脂肪')]] as const).map(([k, name]) => (
            <li key={k}>
              <span>{name}</span>{' '}
              <b>{Math.round(day[k])} / {goals[k]} g</b>
              <i aria-hidden="true"><i style={{ width: `${Math.min(100, (day[k] / Math.max(1, goals[k])) * 100)}%` }} /></i>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="usual-title">
        <div className="row-head">
          <h2 id="usual-title">{t('常吃的')}</h2>
          <MealPicker meal={meal} onMeal={onMeal} small />
        </div>
        {usual.length === 0 ? (
          <p className="empty">{t('记录过的食物会出现在这里，按住就能再记一份。')}</p>
        ) : (
          <div className="tiles">
            {usual.map(({ entry }, i) => <UsualTile key={entry.id} entry={entry} colour={TILE_COLOURS[i % TILE_COLOURS.length]} onHold={() => onUsual(entry)} onTap={() => onOpenUsual(entry)} />)}
            <button type="button" className="tile tile--new" onClick={onAdd}><b>{t('别的食物')}</b><small>{t('搜索、扫码或手动输入')}</small></button>
          </div>
        )}
        {again.length ? (
          <button type="button" className="chip again" onClick={() => onRepeat(again, meal)}>
            {t('和昨天的{meal}一样', { meal: mealName(meal) })}<small>{again.map(e => e.name).join(', ')}</small>
          </button>
        ) : null}
        {usual.length ? <p className="fine">{t('按住半秒记一份常用份量；点一下可以先改份量。')}</p> : null}
      </section>

      <section aria-labelledby="meals-title">
        <h2 id="meals-title">{t('今天吃了什么')}</h2>
        {entries.length === 0 ? <p className="empty">{t('还没有记录。')}</p> : <MealList entries={entries} onEdit={onEdit} onRemove={onRemove} />}
      </section>
      {children}
    </>
  )
}

/** The day's entries grouped by meal; tap one to change it, × to delete it. */
function MealList({ entries, onEdit, onRemove, onRepeat, level = 3 }: { entries: LogEntry[]; onEdit: (e: LogEntry) => void; onRemove: (id: string) => void; onRepeat?: (list: LogEntry[], meal: MealType) => void; level?: 3 | 4 }) {
  const Heading = level === 4 ? 'h4' : 'h3'
  return (
    <>
      {MEALS.map(([k, n]) => {
        const list = entries.filter(e => e.meal === k)
        if (!list.length) return null
        return (
          <div key={k} className="meal">
            <Heading>{n}<span>{Math.round(list.reduce((s, e) => s + e.calories, 0))} kcal</span></Heading>
            <ul>
              {list.map(e => (
                <li key={e.id}>
                  {/* Named by what it shows (name, portion, label dots), then the
                      kcal beside it and what a tap does: WCAG 2.5.3 Label in Name. */}
                  <button type="button" className="entry" onClick={() => onEdit(e)}>
                    <b>{e.name}</b>{' '}
                    <small>{[e.brand, e.grams ? portionText(e) : e.amount].filter(Boolean).join(', ')}</small>
                    <LevelDots per100g={e.per100g} portionGrams={e.grams} drink={e.drink} />
                    <span className="sr-only">{', ' + t('{kcal} 千卡。点一下改份量或餐次。', { kcal: e.calories })}</span>
                  </button>
                  <span className="kcal">{e.calories}</span>
                  <button type="button" className="icon-btn" onClick={() => onRemove(e.id)} aria-label={t('删除 {name}', { name: e.name })}>×</button>
                </li>
              ))}
            </ul>
            {onRepeat ? <button type="button" className="chip repeat" onClick={() => onRepeat(list, k)}>{t('今天再记一次这顿{meal}', { meal: n })}</button> : null}
          </div>
        )
      })}
    </>
  )
}

/** A big button for a food you log often (mechanism borrowed from Streaks): hold to log, tap to adjust first. */
function UsualTile({ entry, colour, onHold, onTap }: { entry: LogEntry; colour: string; onHold: () => void; onTap: () => void }) {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const held = useRef(false)
  const [pressing, setPressing] = useState(false)
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current) }, [])
  const start = (e: PointerEvent) => {
    if (e.button !== 0) return // a right click is not a hold
    held.current = false
    setPressing(true)
    timer.current = setTimeout(() => { held.current = true; setPressing(false); navigator.vibrate?.(30); onHold() }, 500)
  }
  const end = () => { if (timer.current) clearTimeout(timer.current); setPressing(false) }
  return (
    <button
      type="button"
      className={`tile tile--${colour}` + (pressing ? ' is-pressing' : '')}
      onPointerDown={start} onPointerUp={end} onPointerLeave={end} onPointerCancel={end}
      // A long press would also open the phone's own menu over the tile.
      onContextMenu={e => e.preventDefault()}
      onClick={() => { if (!held.current) onTap() }}
      onKeyDown={e => { if (e.key === 'Enter' && e.shiftKey) { e.preventDefault(); onHold() } }}
    >
      {/* Named by what it shows, then what a tap and a hold do (WCAG 2.5.3). */}
      <b>{entry.name}</b>{' '}
      <small>{portionText(entry)}</small>{' '}
      <span className="tile__kcal">{entry.calories}</span>
      <span className="sr-only">{' ' + t('千卡。点一下改份量，按住或 Shift+Enter 直接记一份。')}</span>
    </button>
  )
}

// ── Add ───────────────────────────────────────────────────────────────

function Add({ onPick, onAddAll, entries }: { onPick: (p: Pending) => void; onAddAll: (foods: Pending[]) => void; entries: LogEntry[] }) {
  const [method, setMethod] = useState<Method>('search')
  const methods: Array<[Method, string, boolean]> = [
    ['search', t('搜索'), true],
    ['barcode', t('条码'), true],
    ['manual', t('手动'), true],
    ['photo', t('拍照'), AI_AVAILABLE],
    ['describe', t('描述一餐'), AI_AVAILABLE],
  ]
  return (
    <section aria-labelledby="add-title">
      <h2 id="add-title">{t('添加食物')}</h2>
      <div className="methods" role="tablist" aria-label={t('添加方式')} onKeyDown={e => {
        const usable = methods.filter(([, , ok]) => ok)
        const next = radioKeyTarget(e.key, usable.findIndex(([k]) => k === method), usable.length)
        if (next === null) return
        e.preventDefault()
        setMethod(usable[next][0])
        e.currentTarget.querySelectorAll<HTMLButtonElement>('button:enabled')[next].focus()
      }}>
        {methods.map(([k, n, ok]) => (
          <button key={k} type="button" role="tab" aria-selected={method === k} tabIndex={method === k ? 0 : -1} className={'chip' + (method === k ? ' is-on' : '')} disabled={!ok} onClick={() => setMethod(k)}>{n}</button>
        ))}
      </div>
      {!AI_AVAILABLE ? <p className="fine">{t('拍照和描述一餐需要 app 自己的服务器，所以网页版关掉了；搜索、条码和手动都能用。')}</p> : null}
      {method === 'search' ? <Search onPick={onPick} entries={entries} /> : method === 'barcode' ? <Barcode onPick={onPick} entries={entries} /> : method === 'manual' ? <Manual onPick={onPick} /> : method === 'photo' ? <Photo onPick={onPick} /> : <Describe onAddAll={onAddAll} />}
    </section>
  )
}

function entryToPending(e: LogEntry): Pending {
  return { name: e.name, brand: e.brand, source: e.source, per100g: e.per100g, grams: e.grams, code: e.code, drink: e.drink }
}

function itemToPending(item: FoodItem): Pending {
  return { name: item.name, brand: item.brand, source: item.source, code: item.code, drink: item.drink, per100g: item.per100g, grams: item.portionGrams, image: item.image }
}

const searchFoodsCached = makeCachedSearch()

function Search({ onPick, entries }: { onPick: (p: Pending) => void; entries: LogEntry[] }) {
  const [q, setQ] = useState('')
  // Your own past foods answer at once and offline, before the databases do.
  const past = useMemo(() => matchPastFoods(entries, q), [entries, q])
  const [state, setState] = useState<{ loading: boolean; items: FoodItem[]; failed: string[]; done: boolean }>({ loading: false, items: [], failed: [], done: false })
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  // Only the newest search may update the list: an older, slower answer
  // (for "ban" while you have typed "banana") must not replace it.
  const latest = useRef(0)
  const run = useCallback(async (query: string) => {
    const id = ++latest.current
    if (!query.trim()) { setState({ loading: false, items: [], failed: [], done: false }); return }
    setState(s => ({ ...s, loading: true }))
    const result = await searchFoodsCached(query, items => {
      if (id === latest.current) setState({ loading: true, items, failed: [], done: false })
    })
    if (id !== latest.current) return
    setState({ loading: false, items: result.items, failed: result.failed, done: true })
  }, [])
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current) }, [])
  // Back online after a failed search: search again without making you retype.
  const failedQuery = state.done && state.failed.length === 2 ? q : ''
  useEffect(() => {
    if (!failedQuery) return
    const retry = () => void run(failedQuery)
    window.addEventListener('online', retry)
    return () => window.removeEventListener('online', retry)
  }, [failedQuery, run])
  const now = (query: string) => { if (timer.current) clearTimeout(timer.current); void run(query) }
  return (
    <div className="panel">
      <label className="field">
        <span className="sr-only">{t('搜索食物')}</span>
        <input type="search" value={q} placeholder={t('例如 燕麦、香蕉、Heinz beanz')} onChange={e => {
          setQ(e.target.value)
          if (timer.current) clearTimeout(timer.current)
          const v = e.target.value
          timer.current = setTimeout(() => void run(v), 450)
        }} onKeyDown={e => {
          // Enter searches at once and puts the phone keyboard away.
          if (e.key === 'Enter' && !e.nativeEvent.isComposing) { now(q); e.currentTarget.blur() }
        }} />
      </label>
      <p className="fine">{t('同时查 Open Food Facts（英国包装食品）和 USDA FoodData Central。')}</p>
      {past.length ? (
        <>
          <h3 className="results-title">{t('你记过的')}</h3>
          <ul className="results">
            {past.map(({ entry: e, count }) => (
              <li key={e.id}>
                <button type="button" onClick={() => onPick(entryToPending(e))}>
                  <span><b>{e.name}</b><small>{[e.brand, t('上次 {portion}', { portion: portionText(e) }), count === 1 ? t('记过 1 次') : t('记过 {n} 次', { n: count })].filter(Boolean).join(', ')}</small></span>
                  <LevelDots per100g={e.per100g!} drink={e.drink} />
                </button>
              </li>
            ))}
          </ul>
          {state.items.length ? <h3 className="results-title">{t('食物数据库')}</h3> : null}
        </>
      ) : null}
      {state.loading ? <p className="fine" role="status">{t('正在搜索…')}</p> : null}
      {state.done && state.failed.length === 2 ? <p className="warn" role="alert">{navigator.onLine ? t('两个食物数据库现在都没有回应。稍后再试，或者用条码、手动输入。') : t('你现在离线，搜不了食物数据库。可以用“手动”输入包装背面的数字，或者从“今天”里常吃的食物再记一份。')}</p> : null}
      {state.done && state.failed.length === 1 ? <p className="fine">{t('{db} 暂时没有回应，下面只是另一个数据库的结果。', { db: state.failed[0] === 'usda' ? 'USDA' : 'Open Food Facts' })}</p> : null}
      {state.done && state.failed.length ? <button type="button" className="chip start" disabled={state.loading} onClick={() => now(q)}>{t('再搜一次')}</button> : null}
      {state.done && state.items.length === 0 && past.length === 0 && state.failed.length < 2 ? <p className="empty">{t('没有找到。试试更简单的词，或者手动输入。')}</p> : null}
      <ul className="results">
        {state.items.map((item, i) => (
          <li key={`${item.source}-${i}`}>
            <button type="button" onClick={() => onPick(itemToPending(item))}>
              <span><b>{item.name}</b><small>{[item.brand, `${Math.round(item.per100g.kcal)} kcal / 100 ${item.drink ? 'ml' : 'g'}`, item.source === 'usda' ? 'USDA' : 'Open Food Facts'].filter(Boolean).join(', ')}</small></span>
              <LevelDots per100g={item.per100g} drink={item.drink} />
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}

function Barcode({ onPick, entries }: { onPick: (p: Pending) => void; entries: LogEntry[] }) {
  const [code, setCode] = useState('')
  const [msg, setMsg] = useState('')
  const video = useRef<HTMLVideoElement | null>(null)
  const stream = useRef<MediaStream | null>(null)
  const [camera, setCamera] = useState(false)
  const stopCamera = () => { stream.current?.getTracks().forEach(tr => tr.stop()); stream.current = null; setCamera(false) }
  const gone = useRef(false)
  useEffect(() => {
    gone.current = false
    return () => { gone.current = true; stream.current?.getTracks().forEach(tr => tr.stop()); stream.current = null }
  }, [])

  const find = async (value = cleanBarcode(code)) => {
    if (!value) { setMsg(t('请输入或扫描一个条码')); return }
    const problem = barcodeProblem(value)
    if (problem) {
      setMsg(problem === 'length' ? t('条码是 8 位或 12 到 14 位数字，再数一下。') : t('这个条码里有一位不对，对照包装再看一下。'))
      return
    }
    const past = pastFoodByCode(entries, value)
    if (past) { setMsg(''); onPick(entryToPending(past)); return }
    setMsg(t('正在查询 {code} …', { code: value }))
    try {
      const item = await lookupBarcode(value)
      if (!item) { setMsg(t('Open Food Facts 里没有这个条码。可以手动输入营养信息。')); return }
      setMsg('')
      onPick(itemToPending(item))
    } catch {
      setMsg(t('查询失败，网络或接口暂时不可用'))
    }
  }
  const startCamera = async () => {
    if (!navigator.mediaDevices?.getUserMedia) { setMsg(t('这个浏览器不支持实时扫码，可以直接输入条码数字。')); return }
    let detector: Detector
    try {
      setMsg(t('正在准备扫码…'))
      detector = await createDetector()
      setMsg('')
    } catch { setMsg(t('扫码组件没能加载，可以直接输入条码数字。')); return }
    try {
      const opened = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false })
      // You may have left this screen while the browser was asking for permission.
      if (gone.current) { opened.getTracks().forEach(tr => tr.stop()); return }
      stream.current = opened
      if (video.current) { video.current.srcObject = stream.current; await video.current.play() }
      setCamera(true)
      const tick = async () => {
        if (!video.current || !stream.current) return
        const codes = await detector.detect(video.current).catch(() => [])
        if (codes[0]?.rawValue) {
          stopCamera()
          setCode(codes[0].rawValue); void find(codes[0].rawValue)
        } else requestAnimationFrame(() => void tick())
      }
      void tick()
    } catch { setMsg(t('无法打开相机，请检查浏览器权限')) }
  }
  return (
    <div className="panel">
      <form className="inline" onSubmit={e => { e.preventDefault(); void find() }}>
        <label className="field"><span>{t('条码数字')}</span><input inputMode="numeric" value={code} onChange={e => setCode(e.target.value)} placeholder="5000157024671" /></label>
        <button type="submit" className="primary primary--small">{t('查找')}</button>
      </form>
      <button type="button" className="chip" onClick={() => (camera ? stopCamera() : void startCamera())}>{camera ? t('关闭相机') : t('用相机扫码')}</button>
      <video ref={video} className={camera ? 'video' : 'video is-hidden'} muted playsInline />
      {msg ? <p className="fine" role="status">{msg}</p> : null}
    </div>
  )
}

function Manual({ onPick }: { onPick: (p: Pending) => void }) {
  const [errors, setErrors] = useState('')
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const result = readManual(key => String(f.get(key) ?? ''))
    if ('error' in result) setErrors(result.error)
    else { setErrors(''); onPick(result.food) }
  }
  return (
    <form className="panel manual" onSubmit={submit} noValidate>
      <p className="fine field--wide">{t('照着包装背面的“每 100 克”那一栏填。不知道的可以空着。')}</p>
      <label className="field field--wide"><span>{t('名称')}</span><input name="name" /></label>
      {MANUAL_FIELDS.map(([key, label]) => (
        <label key={key} className="field"><span>{label}</span><input name={key} inputMode="decimal" /></label>
      ))}
      <label className="check field--wide"><input type="checkbox" name="drink" /> {t('这是饮料，标签和份量按毫升算')}</label>
      {errors ? <p className="warn field--wide" role="alert">{errors}</p> : null}
      <button type="submit" className="primary field--wide">{t('下一步：看标签')}</button>
    </form>
  )
}

// No `capture` on the input: with it, phones open the camera at once and never offer your photos.
function Photo({ onPick }: { onPick: (p: Pending) => void }) {
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const analyse = async (file: File) => {
    setMsg(t('正在估算食物和营养...')); setBusy(true)
    try {
      const response = await fetch(`${API_BASE}/api/analyze-food`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(await preparePhoto(file)),
      })
      if (!response.ok) throw new Error(String(response.status))
      const est = await response.json() as AiEstimate
      // The AI answers "Unknown food" with zeros when it sees no food. That is not something to log.
      if (!est.name || !(est.calories > 0 || est.protein > 0 || est.carbs > 0 || est.fat > 0)) { setMsg(t('照片里没认出食物。换一张更近、更亮的，或者改用手动输入。')); return }
      setMsg('')
      onPick({ name: est.name, source: 'photo', amount: est.amount, fixed: { kcal: est.calories, protein: est.protein, carbs: est.carbs, fat: est.fat } })
    } catch {
      setMsg(t('暂时无法识别这张图片。你可以换一张照片，或者改用手动输入。'))
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="panel">
      <label className="primary as-button" aria-disabled={busy}>{t('拍一张或选一张照片')}<input type="file" accept="image/*" disabled={busy} className="sr-only" onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void analyse(f) }} /></label>
      <p className="fine">{t('AI 根据照片估算，结果是估计值，保存前可以看一下。')}</p>
      {msg ? <p className="fine" role="status">{msg}</p> : null}
    </div>
  )
}

function Describe({ onAddAll }: { onAddAll: (foods: Pending[]) => void }) {
  const [text, setText] = useState('')
  const [items, setItems] = useState<ParsedMealItem[]>([])
  const [dropped, setDropped] = useState<ReadonlySet<number>>(new Set())
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const chosen = items.filter((_, i) => !dropped.has(i))
  const parse = async () => {
    if (!text.trim() || busy) return
    setMsg(t('正在拆分…')); setItems([]); setDropped(new Set()); setBusy(true)
    try {
      const response = await fetch(`${API_BASE}/api/parse-meal`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text }) })
      if (!response.ok) throw new Error(String(response.status))
      const data = await response.json() as { items?: ParsedMealItem[] }
      if (!data.items?.length) { setMsg(t('没有识别出食物。试试更具体的描述，例如"两个鸡蛋和一片吐司"。')); return }
      setItems(data.items); setMsg('')
    } catch { setMsg(t('解析失败，请稍后再试，或改用其他录入方式。')) } finally { setBusy(false) }
  }
  return (
    <div className="panel">
      <label className="field field--wide"><span>{t('用一句话说你吃了什么')}</span><textarea rows={2} maxLength={2000} value={text} onChange={e => setText(e.target.value)} /></label>
      <button type="button" className="primary" disabled={busy || !text.trim()} onClick={() => void parse()}>{t('拆分成食物')}</button>
      {msg ? <p className="fine" role="status">{msg}</p> : null}
      {items.length ? (
        <>
          <ul className="results">{items.map((it, i) => (
            <li key={i}>
              <label className="check check--food">
                <input type="checkbox" checked={!dropped.has(i)} onChange={() => setDropped(old => {
                  const next = new Set(old)
                  if (!next.delete(i)) next.add(i)
                  return next
                })} />
                <span><b>{it.name}</b><small>{it.quantity_description}</small></span>
                <span className="kcal">{Math.round(it.calories)} kcal</span>
              </label>
            </li>
          ))}</ul>
          <p className="fine">{t('不对的去掉勾，只加上勾着的。')}</p>
          <button type="button" className="primary" disabled={chosen.length === 0} onClick={() => onAddAll(chosen.map(it => ({ name: it.name, source: 'photo', amount: it.quantity_description, fixed: { kcal: it.calories, protein: it.protein_g, carbs: it.carbs_g, fat: it.fat_g } })))}>{chosen.length === items.length ? t('全部加上') : t('加上勾着的 {n} 样', { n: chosen.length })}</button>
        </>
      ) : null}
    </div>
  )
}

// ── Find something in the whole log ───────────────────────────────

const FOUND_LIMIT = 30

function FindInLog({ entries, onEdit }: { entries: LogEntry[]; onEdit: (e: LogEntry) => void }) {
  const [q, setQ] = useState('')
  const found = useMemo(() => findEntries(entries, q), [entries, q])
  if (!entries.length) return null
  return (
    <section aria-labelledby="find-title">
      <h2 id="find-title">{t('在记录里找')}</h2>
      <label className="field">
        <span className="sr-only">{t('食物或品牌')}</span>
        <input type="search" value={q} placeholder={t('食物或品牌')} onChange={e => setQ(e.target.value)} />
      </label>
      {q.trim() ? <p className="fine" role="status">{found.length === 0 ? t('没有记过这个。') : found.length === 1 ? t('记过 1 次') : t('记过 {n} 次', { n: found.length })}{found.length > FOUND_LIMIT ? t('，下面是最近的 {n} 次', { n: FOUND_LIMIT }) : ''}</p> : null}
      <ul className="results">
        {found.slice(0, FOUND_LIMIT).map(e => (
          <li key={e.id}>
            <button type="button" onClick={() => onEdit(e)}>
              <span><b>{e.name}</b><small>{[new Date(e.createdAt).toLocaleDateString(DATE_LOCALE, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }), mealName(e.meal), e.grams ? portionText(e) : e.amount].filter(Boolean).join(', ')}</small></span>
              <span className="kcal">{e.calories} kcal</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}

// ── Your data: backup, restore and spreadsheet export ─────────────

function YourData({ entries, profile, onRestore }: { entries: LogEntry[]; profile: UserProfile | null; onRestore: (text: string) => void }) {
  const file = useRef<HTMLInputElement>(null)
  const days = new Set(entries.map(entryDay)).size
  const damaged = damagedLog()
  const [since, setSince] = useState(daysSinceBackup)
  return (
    <section aria-labelledby="data-title">
      <h2 id="data-title">{t('你的数据')}</h2>
      <p className="gentle">
        {t('记录只保存在这个浏览器里。存一份备份，换手机或清理浏览器以后可以恢复。')}
      </p>
      <p className="fine">
        {entries.length === 1 ? t('1 条记录') : t('{n} 条记录，天数 {days}', { n: entries.length, days })}{' · '}
        {since === null ? t('还没有备份过') : since === 0 ? t('今天备份过') : since === 1 ? t('昨天备份过') : t('{n} 天前备份过', { n: since })}
      </p>
      <div className="data-actions">
        <button type="button" className="chip" disabled={entries.length === 0 && !profile}
          onClick={() => { downloadBackup(entries, profile); setSince(0) }}>
          {t('下载备份')}
        </button>
        <button type="button" className="chip" disabled={entries.length === 0}
          onClick={() => download(backupFileName('csv'), 'text/csv;charset=utf-8', '\uFEFF' + entriesToCsv(entries))}>
          {t('导出表格 (CSV)')}
        </button>
        <button type="button" className="chip" onClick={() => file.current?.click()}>{t('从备份恢复')}</button>
        <input ref={file} type="file" accept=".json,application/json" hidden aria-hidden="true" tabIndex={-1}
          onChange={async e => {
            const f = e.currentTarget.files?.[0]
            e.currentTarget.value = ''
            if (f) onRestore(await f.text())
          }} />
      </div>
      {damaged ? (
        <p className="warn">
          {t('有一份以前的记录读不出来，原文已经留着。')}{' '}
          <button type="button" className="chip" onClick={() => download('calorie-snap-unreadable.txt', 'text/plain;charset=utf-8', damaged)}>{t('下载原文')}</button>
        </p>
      ) : null}
      <p className="fine">{t('恢复只会补上缺少的记录，不会覆盖或删除现有的记录。')}</p>
    </section>
  )
}

// ── Week ──────────────────────────────────────────────────────────────

function Week({ onShare, entries, goal, today, onEdit, onRemove, onRepeat }: { onShare: (day: string) => void; entries: LogEntry[]; goal: number; today: string; onEdit: (e: LogEntry) => void; onRemove: (id: string) => void; onRepeat: (list: LogEntry[], meal: MealType) => void }) {
  const [picked, setPicked] = useState<string | null>(null)
  // 0 = the 7 days ending today, 1 = the 7 days before those, and so on.
  const [back, setBack] = useState(0)
  const days = Array.from({ length: 7 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - (6 - i) - back * 7); return localKey(d) })
  const earliest = entries.reduce<string | null>((min, e) => { const k = entryDay(e); return min === null || k < min ? k : min }, null)
  const canGoBack = earliest !== null && earliest < days[0]
  const go = (n: number) => { setBack(n); setPicked(null) }
  const label = (key: string, opts: Intl.DateTimeFormatOptions) => new Date(key + 'T12:00').toLocaleDateString(DATE_LOCALE, opts)
  const byDay = days.map(key => {
    const list = entries.filter(e => entryDay(e) === key)
    return { key, list, total: totals(list.map(asNutrients)) }
  })
  const logged = byDay.filter(d => d.list.length && d.key !== today)
  const avg = (k: keyof typeof REFERENCE_INTAKE) => logged.length ? logged.reduce((s, d) => s + d.total[k], 0) / logged.length : null
  const max = Math.max(goal * 1.3, ...byDay.map(d => d.total.kcal))
  const counts = new Map<string, number>()
  for (const e of entries.filter(e => days.includes(entryDay(e)))) counts.set(e.name, (counts.get(e.name) ?? 0) + 1)
  const top = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5)
  const near = logged.filter(d => Math.abs(d.total.kcal - goal) <= goal * 0.1).length
  return (
    <section aria-labelledby="week-title">
      <div className="week-head">
        <h2 id="week-title">{back === 0 ? t('最近 7 天') : t('{from} 到 {to}', { from: label(days[0], { day: 'numeric', month: 'short' }), to: label(days[6], { day: 'numeric', month: 'short' }) })}</h2>
        <div className="week-nav">
          <button type="button" className="chip" onClick={() => go(back + 1)} disabled={!canGoBack}>{t('← 前 7 天')}</button>
          {back > 0 ? <button type="button" className="chip" onClick={() => go(back - 1)}>{back === 1 ? t('回到最近 7 天') : t('后 7 天 →')}</button> : null}
        </div>
      </div>
      <p className="gentle">
        {logged.length === 0 ? (back === 0 ? t('记录几天以后，这里会出现你的一周。') : t('这 7 天没有记录。')) : logged.length === 1 ? (near ? t('有记录的这 1 天在目标的 10% 以内。') : t('有记录的这 1 天不在目标的 10% 以内。偶尔多吃一天很正常。')) : t('有记录的 {n} 天里，{near} 天在目标的 10% 以内。偶尔多吃一天很正常。', { n: logged.length, near })}
      </p>
      <div className="bars" role="group" aria-label={t('每天的热量，点一下看那天吃了什么')}>
        <i className="bars__goal" style={{ bottom: `${(goal / max) * 100}%` }} aria-hidden="true"><span>{t('目标')} {goal}</span></i>
        {byDay.map(d => (
          <button key={d.key} type="button" className={'bar' + (d.key === today ? ' is-today' : '') + (d.key === picked ? ' is-picked' : '')}
            aria-pressed={d.key === picked} onClick={() => setPicked(d.key === picked ? null : d.key)}>
            <b style={{ height: `${(d.total.kcal / max) * 100}%` }} />
            <small>{new Date(d.key + 'T12:00').toLocaleDateString(DATE_LOCALE, { weekday: 'short' })}</small>
            <span className="sr-only">{`${new Date(d.key + 'T12:00').toLocaleDateString(DATE_LOCALE, { day: 'numeric', month: 'long' })}, ${Math.round(d.total.kcal)} kcal`}</span>
          </button>
        ))}
      </div>
      <p className="fine">{back === 0 ? t('今天还没结束，所以今天的柱子短。平均值不算今天。点一根柱子，看那天吃了什么。') : t('点一根柱子，看那天吃了什么。')}</p>
      {picked ? (() => {
        const d = byDay.find(x => x.key === picked)!
        return (
          <div className="day-detail">
            <h3>{new Date(picked + 'T12:00').toLocaleDateString(DATE_LOCALE, { weekday: 'long', day: 'numeric', month: 'long' })}<span>{Math.round(d.total.kcal)} kcal</span></h3>
            {d.list.length ? <FoodLabel portion={d.total} /> : null}
            {d.list.length ? <MealList entries={d.list} onEdit={onEdit} onRemove={onRemove} onRepeat={picked === today ? undefined : onRepeat} level={4} /> : <p className="empty">{t('这天没有记录。')}</p>}
            {d.list.length ? <button type="button" className="chip share" onClick={() => onShare(picked)}>{t('分享这一天')}</button> : null}
          </div>
        )
      })() : null}
      {logged.length ? (
        <>
          <h3 id="week-avg-title">{t('每天平均，和参考摄入量比')}</h3>
          <table className="table" aria-labelledby="week-avg-title">
            <tbody>
              {([['kcal', t('能量'), 'kcal'], ['fat', t('脂肪'), 'g'], ['sat', t('饱和脂肪'), 'g'], ['carbs', t('碳水'), 'g'], ['sugars', t('糖'), 'g'], ['protein', t('蛋白质'), 'g'], ['salt', t('盐'), 'g']] as const).map(([k, n, unit]) => {
                const v = avg(k)!
                return <tr key={k}><th scope="row">{n}</th><td>{k === 'kcal' ? Math.round(v) : v.toFixed(1)} {unit}</td><td>{Math.round((v / REFERENCE_INTAKE[k]) * 100)}%</td></tr>
              })}
            </tbody>
          </table>
        </>
      ) : null}
      {top.length ? (
        <>
          <h3>{back === 0 ? t('这周最常吃') : t('这 7 天最常吃')}</h3>
          <ul className="plain">{top.map(([name, c]) => <li key={name}><span>{name}</span><span>{c === 1 ? t('1 次') : t('{n} 次', { n: c })}</span></li>)}</ul>
        </>
      ) : null}
    </section>
  )
}
