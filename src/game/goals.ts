// The goals the player works through, one after another. No Three.js, no React.
import type { CityStats } from './cityStats'

export interface Goal {
  title: string
  target: number
  reward: number // coins
  measure: (stats: CityStats) => number // how close the city is to the target
}

// Change this list to change the game. Easy goals first.
export const GOALS: readonly Goal[] = [
  { title: 'Build 6 road tiles', target: 6, reward: 15, measure: (s) => s.byType.road },
  { title: 'Reach 12 residents', target: 12, reward: 25, measure: (s) => s.population },
  { title: 'Create 6 jobs', target: 6, reward: 25, measure: (s) => s.jobs },
  { title: 'Build 2 parks', target: 2, reward: 25, measure: (s) => s.byType.park },
  { title: 'Reach 32 residents', target: 32, reward: 50, measure: (s) => s.population },
  { title: 'Employ 20 residents', target: 20, reward: 60, measure: (s) => s.employed },
  {
    title: 'Reach 90% happiness with 24+ residents',
    target: 90,
    reward: 80,
    measure: (s) => (s.population >= 24 ? s.happiness : 0),
  },
  { title: 'Earn +30 income per tick', target: 30, reward: 100, measure: (s) => s.income },
  { title: 'Reach 80 residents', target: 80, reward: 150, measure: (s) => s.population },
  { title: 'Reach 120 residents', target: 120, reward: 250, measure: (s) => s.population },
]

// What the UI shows about the goal the player is working on.
export interface GoalStatus {
  number: number // 1-based position of the current goal
  total: number
  title: string
  progress: number // never above target
  target: number
  reward: number
  allDone: boolean
}

// A reward the player just earned (the id lets the UI notice a new one).
export interface RewardEvent {
  id: number
  title: string
  reward: number
}

// The goal the player is on, and how far along it is.
export function goalStatus(completed: number, stats: CityStats): GoalStatus {
  const goal = GOALS[completed]
  if (!goal) {
    return { number: GOALS.length, total: GOALS.length, title: 'All goals complete!', progress: 1, target: 1, reward: 0, allDone: true }
  }
  return {
    number: completed + 1,
    total: GOALS.length,
    title: goal.title,
    progress: Math.min(goal.measure(stats), goal.target),
    target: goal.target,
    reward: goal.reward,
    allDone: false,
  }
}

// Finish every goal the city has reached, in order. Returns the new number of
// completed goals and the goals that were finished just now.
// A goal stays completed even if the city later shrinks.
export function claimGoals(completed: number, stats: CityStats): { completed: number; claimed: Goal[] } {
  const claimed: Goal[] = []
  let count = completed
  while (count < GOALS.length && GOALS[count].measure(stats) >= GOALS[count].target) {
    claimed.push(GOALS[count])
    count++
  }
  return { completed: count, claimed }
}
