import { describe, expect, it } from 'vitest'
import { computeStats } from './cityStats'
import type { BuildingRecord } from './CityStorage'

const record = (col: number, type: BuildingRecord['type']): BuildingRecord => ({
  col,
  row: 0,
  type,
  height: 1,
})

// Build a city quickly: houses(2) shops(1) parks(1) -> 2 houses, 1 shop, 1 park
function city(houses: number, shops: number, parks: number): BuildingRecord[] {
  const records: BuildingRecord[] = []
  let col = 0
  for (let i = 0; i < houses; i++) records.push(record(col++, 'house'))
  for (let i = 0; i < shops; i++) records.push(record(col++, 'shop'))
  for (let i = 0; i < parks; i++) records.push(record(col++, 'park'))
  return records
}

describe('computeStats: counting', () => {
  it('returns an empty city with full happiness and no income', () => {
    expect(computeStats([])).toEqual({
      total: 0,
      byType: { house: 0, shop: 0, park: 0, road: 0 },
      population: 0,
      jobs: 0,
      employed: 0,
      happiness: 100,
      income: 0,
    })
  })

  it('counts buildings by type', () => {
    const stats = computeStats(city(3, 1, 1))
    expect(stats.total).toBe(5)
    expect(stats.byType).toEqual({ house: 3, shop: 1, park: 1, road: 0 })
  })

  it('does not change the records it is given', () => {
    const records = city(1, 0, 0)
    const copy = structuredClone(records)
    computeStats(records)
    expect(records).toEqual(copy)
  })
})

describe('computeStats: population and jobs', () => {
  it('gives each house 4 residents and each shop 3 jobs', () => {
    const stats = computeStats(city(2, 1, 0))
    expect(stats.population).toBe(8)
    expect(stats.jobs).toBe(3)
  })

  it('employs only as many residents as there are jobs', () => {
    expect(computeStats(city(2, 1, 0)).employed).toBe(3) // 8 residents, 3 jobs
  })

  it('employs only as many as there are residents', () => {
    expect(computeStats(city(1, 3, 0)).employed).toBe(4) // 4 residents, 9 jobs
  })
})

describe('computeStats: happiness', () => {
  it('is 100 with no houses', () => {
    expect(computeStats(city(0, 2, 0)).happiness).toBe(100)
  })

  it('is 0 with houses but no parks', () => {
    expect(computeStats(city(4, 0, 0)).happiness).toBe(0)
  })

  it('is the share of houses covered by parks (1 park covers 4 houses)', () => {
    expect(computeStats(city(8, 0, 1)).happiness).toBe(50)
  })

  it('never goes above 100', () => {
    expect(computeStats(city(1, 0, 5)).happiness).toBe(100)
  })
})

describe('computeStats: income', () => {
  it('is 0 when nobody has a job', () => {
    expect(computeStats(city(4, 0, 1)).income).toBe(0)
  })

  it('pays full tax at 100% happiness', () => {
    // 4 houses + 1 park -> happiness 100; 1 shop -> 3 jobs; 3 workers x 2 coins
    expect(computeStats(city(4, 1, 1)).income).toBe(6)
  })

  it('pays half the tax at 0% happiness', () => {
    // 4 houses, no park -> happiness 0; 3 workers x 2 coins x 0.5
    expect(computeStats(city(4, 1, 0)).income).toBe(3)
  })
})
