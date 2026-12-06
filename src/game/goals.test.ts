import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { GOALS_KEY } from './CityStorage'
import { GoalTracker } from './GoalTracker'
import { computeStats } from './cityStats'
import type { CityStats } from './cityStats'
import { GOALS, claimGoals, goalStatus } from './goals'

function createFakeStorage() {
  const data = new Map<string, string>()
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    removeItem: (key: string) => void data.delete(key),
  }
}

beforeEach(() => vi.stubGlobal('localStorage', createFakeStorage()))
afterEach(() => vi.unstubAllGlobals())

const empty = computeStats([])
const city = (changes: Partial<CityStats>): CityStats => ({ ...empty, ...changes })
const withRoads = (count: number) => city({ byType: { ...empty.byType, road: count } })

describe('goal list', () => {
  it('has positive targets and rewards', () => {
    for (const goal of GOALS) {
      expect(goal.target).toBeGreaterThan(0)
      expect(goal.reward).toBeGreaterThan(0)
    }
  })

  it('starts with nothing reached in an empty city', () => {
    for (const goal of GOALS) expect(goal.measure(empty)).toBeLessThan(goal.target)
  })
})

describe('goalStatus', () => {
  it('shows the first goal and its progress', () => {
    const status = goalStatus(0, withRoads(3))
    expect(status.number).toBe(1)
    expect(status.progress).toBe(3)
    expect(status.target).toBe(6)
    expect(status.allDone).toBe(false)
  })

  it('never shows more progress than the target', () => {
    expect(goalStatus(0, withRoads(50)).progress).toBe(6)
  })

  it('says all done after the last goal', () => {
    expect(goalStatus(GOALS.length, empty).allDone).toBe(true)
  })
})

describe('claimGoals', () => {
  it('claims nothing when the goal is not reached', () => {
    expect(claimGoals(0, withRoads(5))).toEqual({ completed: 0, claimed: [] })
  })

  it('claims the first goal when it is reached', () => {
    const result = claimGoals(0, withRoads(6))
    expect(result.completed).toBe(1)
    expect(result.claimed).toHaveLength(1)
  })

  it('claims several goals at once, but only in order', () => {
    // 20 residents and 2 parks: goal 2 (12 residents) is done, but goal 3 (6 jobs) comes first
    const stats = city({ population: 20, byType: { ...empty.byType, road: 6, park: 2 } })
    expect(claimGoals(0, stats).completed).toBe(2) // roads, residents; stops at jobs
  })

  it('keeps goals completed even when the city shrinks', () => {
    expect(claimGoals(3, empty)).toEqual({ completed: 3, claimed: [] })
  })

  it('does not go past the last goal', () => {
    const huge = city({
      population: 999, jobs: 999, employed: 999, happiness: 100, income: 999,
      byType: { ...empty.byType, road: 99, park: 9 },
    })
    expect(claimGoals(0, huge).completed).toBe(GOALS.length)
    expect(claimGoals(GOALS.length, huge).claimed).toEqual([])
  })
})

describe('Goals (saved between visits)', () => {
  it('pays out once and remembers it', () => {
    const goals = new GoalTracker()
    expect(goals.check(withRoads(6))).toHaveLength(1)
    expect(goals.check(withRoads(6))).toHaveLength(0)
    expect(new GoalTracker().status(empty).number).toBe(2) // a new visit continues from goal 2
  })

  it('starts over on reset', () => {
    const goals = new GoalTracker()
    goals.check(withRoads(6))
    goals.reset()
    expect(goals.status(empty).number).toBe(1)
  })

  it('ignores a corrupted save', () => {
    localStorage.setItem(GOALS_KEY, 'banana')
    expect(new GoalTracker().status(empty).number).toBe(1)
  })

  it('ignores a save bigger than the goal list', () => {
    localStorage.setItem(GOALS_KEY, '9999')
    expect(new GoalTracker().status(empty).allDone).toBe(true)
  })
})
