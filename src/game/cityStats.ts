import type { BuildingRecord } from './CityStorage'
import type { BuildingTypeId } from './buildingTypes'

// ---------- Game rules (change these numbers to rebalance the game) ----------
export const RESIDENTS_PER_HOUSE = 4
export const JOBS_PER_SHOP = 3
export const HOUSES_PER_PARK = 4 // how many houses one park keeps happy
export const TAX_PER_WORKER = 2 // coins per employed resident, per tick

export interface CityStats {
  total: number
  byType: Record<BuildingTypeId, number>
  population: number // residents
  jobs: number
  employed: number // residents who have a job
  happiness: number // 0 to 100
  income: number // coins earned per tick
}

// What the UI shows: the city stats plus the player's money.
export interface CityStatus extends CityStats {
  money: number
}

// Pure function: the same records always give the same stats.
// No Three.js and no React in here, so it is easy to test.
export function computeStats(records: readonly BuildingRecord[]): CityStats {
  const byType: Record<BuildingTypeId, number> = { house: 0, shop: 0, park: 0, road: 0 }
  for (const record of records) {
    byType[record.type] += 1
  }

  const population = byType.house * RESIDENTS_PER_HOUSE
  const jobs = byType.shop * JOBS_PER_SHOP
  const employed = Math.min(population, jobs)

  // Share of houses covered by parks. No houses means nobody to be unhappy.
  const happiness =
    byType.house === 0
      ? 100
      : Math.min(100, Math.round(((byType.park * HOUSES_PER_PARK) / byType.house) * 100))

  // Unhappy workers pay less: from 50% (happiness 0) to 100% (happiness 100)
  const income = Math.round(employed * TAX_PER_WORKER * (0.5 + (0.5 * happiness) / 100))

  return {
    total: records.length,
    byType,
    population,
    jobs,
    employed,
    happiness,
    income,
  }
}
