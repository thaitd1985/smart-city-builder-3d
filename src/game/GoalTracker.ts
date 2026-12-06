import { loadGoalsCompleted, saveGoalsCompleted } from './CityStorage'
import { GOALS, claimGoals, goalStatus } from './goals'
import type { Goal, GoalStatus } from './goals'
import type { CityStats } from './cityStats'

// Remembers how many goals the player has finished (saved between visits).
export class GoalTracker {
  private completed = Math.min(loadGoalsCompleted(0), GOALS.length)

  // Call whenever the city changes. Returns the goals finished just now.
  check(stats: CityStats): Goal[] {
    const result = claimGoals(this.completed, stats)
    if (result.claimed.length > 0) {
      this.completed = result.completed
      saveGoalsCompleted(this.completed)
    }
    return result.claimed
  }

  status(stats: CityStats): GoalStatus {
    return goalStatus(this.completed, stats)
  }

  reset() {
    this.completed = 0
    saveGoalsCompleted(0)
  }
}
