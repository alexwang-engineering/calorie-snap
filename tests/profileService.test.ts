import { beforeEach, describe, expect, it } from 'vitest'
import { computeGoals, loadProfile, saveProfile, type UserProfile } from '../src/services/profileService'

const base: UserProfile = {
  name: 'Test', sex: 'female', age: 30, heightCm: 165, weightKg: 60,
  activity: 'moderate', goal: 'maintain', createdAt: '', updatedAt: '',
}

describe('computeGoals (Mifflin-St Jeor)', () => {
  it('matches a hand-worked maintenance target', () => {
    // BMR = 10*60 + 6.25*165 - 5*30 - 161 = 1320.25; TDEE = 1320.25 * 1.55 = 2046.4 → 2050
    const goals = computeGoals(base)
    expect(goals.calories).toBe(2050)
    expect(goals.protein).toBe(96) // 60 kg * 1.6 g/kg
    expect(goals.fat).toBe(57) // 25% of 2050 kcal / 9
  })

  it('makes macro energy add back up to the calorie target', () => {
    const g = computeGoals(base)
    expect(Math.abs(g.protein * 4 + g.carbs * 4 + g.fat * 9 - g.calories)).toBeLessThan(10)
  })

  it('applies a deficit for cut and a surplus for bulk', () => {
    const maintain = computeGoals(base).calories
    expect(computeGoals({ ...base, goal: 'cut' }).calories).toBeLessThan(maintain)
    expect(computeGoals({ ...base, goal: 'bulk' }).calories).toBeGreaterThan(maintain)
  })

  it('gives a higher BMR to male than female for identical inputs', () => {
    expect(computeGoals({ ...base, sex: 'male' }).calories).toBeGreaterThan(computeGoals(base).calories)
  })
})

describe('profile persistence', () => {
  beforeEach(() => localStorage.clear())

  it('round-trips a saved profile and keeps createdAt on update', () => {
    const { createdAt: _c, updatedAt: _u, ...fields } = base
    const first = saveProfile(fields)
    const second = saveProfile({ ...fields, weightKg: 58 }, first)
    expect(second.createdAt).toBe(first.createdAt)
    expect(loadProfile()?.weightKg).toBe(58)
  })

  it('rejects stored profiles with invalid fields', () => {
    localStorage.setItem('calorie-snap-profile', JSON.stringify({ ...base, age: -1 }))
    expect(loadProfile()).toBeNull()
    localStorage.setItem('calorie-snap-profile', '{not json')
    expect(loadProfile()).toBeNull()
  })
})

describe('a kcal goal set by hand', () => {
  it('replaces the worked-out goal, and the macros follow it', () => {
    const g = computeGoals({ ...base, ownKcal: 1800 })
    expect(g.calories).toBe(1800)
    expect(Math.abs(g.protein * 4 + g.carbs * 4 + g.fat * 9 - 1800)).toBeLessThan(10)
  })

  it('is ignored when it makes no sense', () => {
    for (const ownKcal of [0, 20, 99999, NaN, '1800' as unknown as number]) expect(computeGoals({ ...base, ownKcal }).calories).toBe(2050)
  })
})
