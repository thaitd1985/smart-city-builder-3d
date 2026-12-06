import type { BuildingRecord } from './CityStorage'
import type { BuildingTypeId } from './buildingTypes'

export interface CityStats {
  total: number
  byType: Record<BuildingTypeId, number>
}

// Pure function: the same records always give the same stats.
// No Three.js and no React in here, so it is easy to test.
export function computeStats(records: readonly BuildingRecord[]): CityStats {
  const stats: CityStats = {
    total: records.length,
    byType: { house: 0, shop: 0, park: 0 },
  }
  for (const record of records) {
    stats.byType[record.type] += 1
  }
  return stats
}
