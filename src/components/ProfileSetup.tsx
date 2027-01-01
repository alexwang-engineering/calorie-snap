import { Salad, Sparkles } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ACTIVITY_LABELS,
  GOAL_LABELS,
  computeGoals,
  isOwnKcal,
  OWN_KCAL,
  type ActivityLevel,
  type GoalType,
  type Sex,
  type UserProfile,
} from '../services/profileService'
import { t } from '../i18n'
import { useBackCloses, useDialogFocus } from '../ui/dialogFocus'
import { cmToFeet, feetToCm, kgToStone, stoneToKg } from '../domain/units'

type ProfileSetupProps = {
  // null = first run (onboarding, not dismissible); existing profile = editing
  profile: UserProfile | null
  onSave: (fields: Omit<UserProfile, 'createdAt' | 'updatedAt'>) => void
  onCancel?: () => void
  // first run only: carry on with the default goals and no personal details
  onSkip?: () => void
}

const SEX_OPTIONS: Array<{ value: Sex; label: string }> = [
  { value: 'male',   label: t('男') },
  { value: 'female', label: t('女') },
]

// Native (Capacitor) builds talk to the Mac-hosted AI proxy over LAN; the
// address is user-editable because the Mac's IP changes between networks.
const isNativePlatform = Boolean(
  (window as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.(),
)

const UNITS_KEY = 'cs_units'
type Body = Record<'ft' | 'inch' | 'st' | 'lb', string>
function inFeetAndStone(heightCm: string, weightKg: string): Body {
  const h = Number(heightCm) > 0 ? cmToFeet(Number(heightCm)) : null
  const w = Number(weightKg) > 0 ? kgToStone(Number(weightKg)) : null
  return { ft: h ? String(h.ft) : '', inch: h ? String(h.inch) : '', st: w ? String(w.st) : '', lb: w ? String(w.lb) : '' }
}

export function ProfileSetup({ profile, onSave, onCancel, onSkip }: ProfileSetupProps) {
  const isFirstRun = profile === null
  const dialog = useRef<HTMLDivElement>(null)
  useDialogFocus(dialog)
  useBackCloses(isFirstRun ? undefined : onCancel)
  const cancel = useRef(onCancel)
  useEffect(() => { cancel.current = isFirstRun ? undefined : onCancel }, [isFirstRun, onCancel])
  useEffect(() => {
    dialog.current?.querySelector<HTMLElement>('input, select, button')?.focus()
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') cancel.current?.() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const [name, setName]         = useState(profile?.name ?? '')
  const [sex, setSex]           = useState<Sex>(profile?.sex ?? 'male')
  const [age, setAge]           = useState(profile ? String(profile.age) : '')
  const [heightCm, setHeightCm] = useState(profile ? String(profile.heightCm) : '')
  const [weightKg, setWeightKg] = useState(profile ? String(profile.weightKg) : '')
  const [imperial, setImperial] = useState(() => localStorage.getItem(UNITS_KEY) === 'imperial')
  const [body, setBody]         = useState(() => inFeetAndStone(heightCm, weightKg))
  const [activity, setActivity] = useState<ActivityLevel>(profile?.activity ?? 'light')
  const [goal, setGoal]         = useState<GoalType>(profile?.goal ?? 'maintain')
  const [ownKcal, setOwnKcal]   = useState(profile?.ownKcal ? String(profile.ownKcal) : '')
  const [apiBase, setApiBase]   = useState(() => localStorage.getItem('cs_api_base') ?? '')

  const pickImperial = (on: boolean) => {
    if (on) setBody(inFeetAndStone(heightCm, weightKg))
    setImperial(on)
    try { localStorage.setItem(UNITS_KEY, on ? 'imperial' : 'metric') } catch { /* asked again next time */ }
  }
  // cm and kg stay the one truth; feet and stone are only another way to type them.
  const setBodyPart = (key: keyof Body, value: string) => {
    const next = { ...body, [key]: value }
    setBody(next)
    if (key === 'ft' || key === 'inch') setHeightCm(next.ft ? String(feetToCm(Number(next.ft), Number(next.inch))) : '')
    else setWeightKg(next.st ? String(stoneToKg(Number(next.st), Number(next.lb))) : '')
  }

  const parsed = useMemo(() => {
    const ageNum    = Number(age)
    const heightNum = Number(heightCm)
    const weightNum = Number(weightKg)
    const valid =
      Number.isFinite(ageNum) && ageNum >= 10 && ageNum <= 100 &&
      Number.isFinite(heightNum) && heightNum >= 100 && heightNum <= 250 &&
      Number.isFinite(weightNum) && weightNum >= 25 && weightNum <= 300
    const own = ownKcal.trim() === '' ? undefined : Number(ownKcal)
    const ownOk = own === undefined || isOwnKcal(own)
    return { ageNum, heightNum, weightNum, own, ownOk, valid: valid && ownOk, bodyOk: valid }
  }, [age, heightCm, weightKg, ownKcal])

  // Live goal preview so the user sees their targets before saving
  const previewGoals = useMemo(() => {
    if (!parsed.valid) return null
    return computeGoals({
      name, sex, age: parsed.ageNum, heightCm: parsed.heightNum, weightKg: parsed.weightNum,
      activity, goal, ownKcal: parsed.own, createdAt: '', updatedAt: '',
    })
  }, [name, sex, parsed, activity, goal])

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!parsed.valid) return
    if (isNativePlatform) {
      const previous = localStorage.getItem('cs_api_base') ?? ''
      const next = apiBase.trim().replace(/\/+$/, '')
      if (next) localStorage.setItem('cs_api_base', next)
      else localStorage.removeItem('cs_api_base')
      // API_BASE is resolved once at module load — apply the change via reload
      if (next !== previous) {
        onSave({
          name: name.trim(), sex, age: parsed.ageNum, heightCm: parsed.heightNum,
          weightKg: parsed.weightNum, activity, goal, ownKcal: parsed.own,
        })
        window.location.reload()
        return
      }
    }
    onSave({
      name: name.trim(),
      sex,
      age: parsed.ageNum,
      heightCm: parsed.heightNum,
      weightKg: parsed.weightNum,
      activity,
      goal,
      ownKcal: parsed.own,
    })
  }

  return (
    <div ref={dialog} className="profile-overlay" role="dialog" aria-modal="true" aria-label={t('设置个人信息')}>
      <form className="profile-modal" onSubmit={handleSubmit}>
        <div className="profile-modal-head">
          <span className="profile-modal-mark"><Salad size={18} aria-hidden="true" /></span>
          <div>
            <h2>{isFirstRun ? t('欢迎使用 Calorie Snap') : t('编辑个人信息')}</h2>
            <p>{isFirstRun ? t('花 30 秒告诉我们你的情况，热量和营养目标将为你量身计算。') : t('修改后目标会立即重新计算。')}</p>
          </div>
        </div>

        <label className="profile-field">
          {t('怎么称呼你（可选）')}
          <input
            value={name}
            onChange={e => setName(e.target.value)}
            placeholder={t('例如：小李')}
            maxLength={20}
          />
        </label>

        <div className="profile-field-row">
          <div className="profile-field">
            <span className="profile-field-label">{t('性别')}</span>
            <div className="profile-segment">
              {SEX_OPTIONS.map(opt => (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={sex === opt.value}
                  className={sex === opt.value ? 'segment--active' : ''}
                  onClick={() => setSex(opt.value)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
          <label className="profile-field">
            {t('年龄')}
            <input
              type="number" inputMode="numeric" min={10} max={100} required
              value={age} onChange={e => setAge(e.target.value)} placeholder="25"
            />
          </label>
        </div>

        <div className="profile-segment profile-units" role="group" aria-label={t('单位')}>
          <button type="button" aria-pressed={!imperial} className={imperial ? '' : 'segment--active'} onClick={() => pickImperial(false)}>{t('厘米和公斤')}</button>
          <button type="button" aria-pressed={imperial} className={imperial ? 'segment--active' : ''} onClick={() => pickImperial(true)}>{t('英尺和英石')}</button>
        </div>
        {imperial ? (
          <div className="profile-field-row">
            {([['ft', t('身高：英尺'), 8], ['inch', t('身高：英寸'), 11], ['st', t('体重：英石'), 47], ['lb', t('体重：磅'), 13]] as const).map(([key, label, max]) => (
              <label key={key} className="profile-field">
                {label}
                <input type="number" inputMode="numeric" min={0} max={max} required={key === 'ft' || key === 'st'}
                  value={body[key]} onChange={e => setBodyPart(key, e.target.value)} />
              </label>
            ))}
          </div>
        ) : (
          <div className="profile-field-row">
            <label className="profile-field">
              {t('身高 (cm)')}
              <input
                type="number" inputMode="decimal" min={100} max={250} step="0.1" required
                value={heightCm} onChange={e => setHeightCm(e.target.value)} placeholder="175"
              />
            </label>
            <label className="profile-field">
              {t('体重 (kg)')}
              <input
                type="number" inputMode="decimal" min={25} max={300} step="0.1" required
                value={weightKg} onChange={e => setWeightKg(e.target.value)} placeholder="65"
              />
            </label>
          </div>
        )}

        <div className="profile-field">
          <span className="profile-field-label">{t('日常活动量')}</span>
          <div className="profile-option-grid">
            {(Object.keys(ACTIVITY_LABELS) as ActivityLevel[]).map(level => (
              <button
                key={level}
                type="button"
                aria-pressed={activity === level}
                className={`profile-option${activity === level ? ' profile-option--active' : ''}`}
                onClick={() => setActivity(level)}
              >
                <strong>{ACTIVITY_LABELS[level].label}</strong>
                <span>{ACTIVITY_LABELS[level].hint}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="profile-field">
          <span className="profile-field-label">{t('目标')}</span>
          <div className="profile-option-grid profile-option-grid--three">
            {(Object.keys(GOAL_LABELS) as GoalType[]).map(g => (
              <button
                key={g}
                type="button"
                aria-pressed={goal === g}
                className={`profile-option${goal === g ? ' profile-option--active' : ''}`}
                onClick={() => setGoal(g)}
              >
                <strong>{GOAL_LABELS[g].label}</strong>
                <span>{GOAL_LABELS[g].hint}</span>
              </button>
            ))}
          </div>
        </div>

        <label className="profile-field">
          {t('自己定每天的千卡（可选）')}
          <input
            type="number" inputMode="numeric" min={OWN_KCAL.min} max={OWN_KCAL.max} aria-invalid={!parsed.ownOk}
            value={ownKcal} onChange={e => setOwnKcal(e.target.value)}
          />
        </label>
        <p className="profile-hint">{t('医生或营养师给过数字就填在这里，范围 {min} 到 {max}；空着就用上面算出的目标。', { ...OWN_KCAL })}</p>

        {isNativePlatform && (
          <label className="profile-field">
            {t('AI 服务器地址（Mac 的局域网 IP）')}
            <input
              value={apiBase}
              onChange={e => setApiBase(e.target.value)}
              placeholder={t('例如：http://172.20.10.6:5174')}
              inputMode="url"
              autoCapitalize="off"
              autoCorrect="off"
            />
          </label>
        )}

        {previewGoals && (
          <div className="profile-preview" aria-live="polite">
            <Sparkles size={14} aria-hidden="true" />
            <span>
              {t('每日目标')} <strong>{previewGoals.calories} kcal</strong>
              &nbsp;·&nbsp;{t('蛋白')} {previewGoals.protein}g
              &nbsp;·&nbsp;{t('碳水')} {previewGoals.carbs}g
              &nbsp;·&nbsp;{t('脂肪')} {previewGoals.fat}g
            </span>
          </div>
        )}

        {parsed.bodyOk ? null : <p className="profile-hint">{imperial ? t('填好年龄（10 到 100）、身高和体重就能算出目标。') : t('填好年龄（10 到 100）、身高（100 到 250 cm）和体重（25 到 300 kg）就能算出目标。')}</p>}

        <div className="profile-modal-actions">
          {!isFirstRun && onCancel && (
            <button type="button" className="profile-cancel" onClick={onCancel}>{t('取消')}</button>
          )}
          {isFirstRun && onSkip && (
            <button type="button" className="profile-cancel" onClick={onSkip}>{t('先用默认目标')}</button>
          )}
          <button type="submit" className="profile-save" disabled={!parsed.valid}>
            {isFirstRun ? t('开始记录') : t('保存')}
          </button>
        </div>
      </form>
    </div>
  )
}
