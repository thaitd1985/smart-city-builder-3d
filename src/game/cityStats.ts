import type { BuildingRecord } from './CityStorage'
import type { BuildingTypeId } from './buildingTypes'
import { hasRoadAccess, roadLinks } from './roadNetwork'
import type { GoalStatus, RewardEvent } from './goals'

// ---------- Game rules (change these numbers to rebalance the game) ----------
export const RESIDENTS_PER_HOUSE = 4
export const JOBS_PER_SHOP = 3
export const HOUSES_PER_PARK = 3 // how many houses one park keeps happy
export const TAX_PER_WORKER = 2 // coins per employed resident, per tick
export const UPKEEP_PER_SHOP = 1 // running costs, per tick
export const UPKEEP_PER_PARK = 2
export const MIN_TAX_SHARE = 0.3 // unhappy workers still pay this share of the tax

export interface CityStats {
  total: number
  byType: Record<BuildingTypeId, number>
  disconnectedHouses: number // houses with no road beside them (nobody lives there)
  population: number // residents (only houses touching a road have any)
  jobs: number
  employed: number // residents who have a job
  happiness: number // 0 to 100
  income: number // coins earned per tick, after upkeep (negative: losing money)
}

// What the UI shows: the city stats, the money and the goal.
export interface CityStatus extends CityStats {
  money: number
  goal: GoalStatus
  reward: RewardEvent | null // the most recent reward (null until one is earned)
}

// Pure function: the same records always give the same stats.
// No Three.js and no React in here, so it is easy to test.
export function computeStats(records: readonly BuildingRecord[]): CityStats {
  const byType: Record<BuildingTypeId, number> = { house: 0, shop: 0, park: 0, road: 0 }
  const roadCells = new Set<string>()
  for (const record of records) {
    byType[record.type] += 1
    if (record.type === 'road') roadCells.add(`${record.col},${record.row}`)
  }

  // A house only counts if a road touches it
  const isRoad = (col: number, row: number) => roadCells.has(`${col},${row}`)
  let connectedHouses = 0
  for (const record of records) {
    if (record.type === 'house' && hasRoadAccess(roadLinks(record.col, record.row, isRoad))) {
      connectedHouses += 1
    }
  }

  const population = connectedHouses * RESIDENTS_PER_HOUSE
  const jobs = byType.shop * JOBS_PER_SHOP
  const employed = Math.min(population, jobs)

  // Share of (connected) houses covered by parks. Nobody to be unhappy if none.
  const happiness =
    connectedHouses === 0
      ? 100
      : Math.min(100, Math.round(((byType.park * HOUSES_PER_PARK) / connectedHouses) * 100))

  // Unhappy workers pay less: from MIN_TAX_SHARE (happiness 0) to 100% (happiness 100)
  const tax = Math.round(employed * TAX_PER_WORKER * (MIN_TAX_SHARE + ((1 - MIN_TAX_SHARE) * happiness) / 100))
  // Shops and parks cost money to run, so a careless city loses money
  const income = tax - byType.shop * UPKEEP_PER_SHOP - byType.park * UPKEEP_PER_PARK

  return {
    total: records.length,
    byType,
    disconnectedHouses: byType.house - connectedHouses,
    population,
    jobs,
    employed,
    happiness,
    income,
  }
}
