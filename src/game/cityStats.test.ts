import { describe, expect, it } from 'vitest'
import { computeStats } from './cityStats'
import type { BuildingRecord } from './CityStorage'

const record = (col: number, type: BuildingRecord['type']): BuildingRecord => ({
  col,
  row: 0,
  type,
  height: 1,
})

describe('computeStats', () => {
  it('returns zeros for an empty city', () => {
    expect(computeStats([])).toEqual({
      total: 0,
      byType: { house: 0, shop: 0, park: 0 },
    })
  })

  it('counts buildings by type', () => {
    const stats = computeStats([
      record(0, 'house'),
      record(1, 'house'),
      record(2, 'shop'),
      record(3, 'park'),
      record(4, 'house'),
    ])
    expect(stats.total).toBe(5)
    expect(stats.byType).toEqual({ house: 3, shop: 1, park: 1 })
  })

  it('does not change the records it is given', () => {
    const records = [record(0, 'house')]
    const copy = structuredClone(records)
    computeStats(records)
    expect(records).toEqual(copy)
  })
})
