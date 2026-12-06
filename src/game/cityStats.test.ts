import { describe, expect, it } from 'vitest'
import { computeStats } from './cityStats'
import type { BuildingRecord } from './CityStorage'

const building = (col: number, row: number, type: BuildingRecord['type']): BuildingRecord => ({
  col,
  row,
  type,
  height: 1,
})

// Build a city quickly.
// Houses are in row 0 (columns 0, 1, 2...). With `withRoads`, each house gets
// a road tile right below it (row 1), so every house is connected.
// Shops and parks are far away in row 10, where they touch nothing.
function city(houses: number, shops: number, parks: number, withRoads = true): BuildingRecord[] {
  const records: BuildingRecord[] = []
  for (let i = 0; i < houses; i++) {
    records.push(building(i, 0, 'house'))
    if (withRoads) records.push(building(i, 1, 'road'))
  }
  for (let i = 0; i < shops; i++) records.push(building(i, 10, 'shop'))
  for (let i = 0; i < parks; i++) records.push(building(i + shops, 10, 'park'))
  return records
}

describe('computeStats: counting', () => {
  it('returns an empty city with full happiness and no income', () => {
    expect(computeStats([])).toEqual({
      total: 0,
      byType: { house: 0, shop: 0, park: 0, road: 0 },
      disconnectedHouses: 0,
      population: 0,
      jobs: 0,
      employed: 0,
      happiness: 100,
      income: 0,
    })
  })

  it('counts buildings by type', () => {
    const stats = computeStats(city(3, 1, 1, false))
    expect(stats.total).toBe(5)
    expect(stats.byType).toEqual({ house: 3, shop: 1, park: 1, road: 0 })
  })

  it('counts roads too', () => {
    const stats = computeStats(city(2, 0, 0))
    expect(stats.byType).toEqual({ house: 2, shop: 0, park: 0, road: 2 })
    expect(stats.total).toBe(4)
  })

  it('does not change the records it is given', () => {
    const records = city(1, 1, 1)
    const copy = structuredClone(records)
    computeStats(records)
    expect(records).toEqual(copy)
  })
})

describe('computeStats: houses need a road', () => {
  it('gives a house without a road no residents', () => {
    const stats = computeStats([building(5, 5, 'house')])
    expect(stats.population).toBe(0)
    expect(stats.disconnectedHouses).toBe(1)
  })

  it('gives a house beside a road its residents', () => {
    const stats = computeStats([building(5, 5, 'house'), building(6, 5, 'road')])
    expect(stats.population).toBe(4)
    expect(stats.disconnectedHouses).toBe(0)
  })

  it('accepts a road on any of the four sides', () => {
    for (const [col, row] of [
      [5, 4],
      [6, 5],
      [5, 6],
      [4, 5],
    ]) {
      const stats = computeStats([building(5, 5, 'house'), building(col, row, 'road')])
      expect(stats.population).toBe(4)
    }
  })

  it('does not count a road on a diagonal', () => {
    const stats = computeStats([building(5, 5, 'house'), building(6, 6, 'road')])
    expect(stats.population).toBe(0)
    expect(stats.disconnectedHouses).toBe(1)
  })

  it('lets one road tile serve up to four houses', () => {
    const stats = computeStats([
      building(5, 5, 'road'),
      building(5, 4, 'house'),
      building(6, 5, 'house'),
      building(5, 6, 'house'),
      building(4, 5, 'house'),
    ])
    expect(stats.population).toBe(16)
    expect(stats.disconnectedHouses).toBe(0)
  })

  it('does not count a shop or a park as a road', () => {
    const stats = computeStats([building(5, 5, 'house'), building(6, 5, 'shop'), building(4, 5, 'park')])
    expect(stats.disconnectedHouses).toBe(1)
  })

  it('counts connected and unconnected houses separately', () => {
    const stats = computeStats([
      building(0, 0, 'house'),
      building(0, 1, 'road'),
      building(10, 10, 'house'), // far from any road
    ])
    expect(stats.population).toBe(4)
    expect(stats.disconnectedHouses).toBe(1)
  })
})

describe('computeStats: population and jobs', () => {
  it('gives each connected house 4 residents and each shop 3 jobs', () => {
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

  it('gives no workers when the houses have no road', () => {
    expect(computeStats(city(4, 2, 0, false)).employed).toBe(0)
  })
})

describe('computeStats: happiness', () => {
  it('is 100 with no houses', () => {
    expect(computeStats(city(0, 2, 0)).happiness).toBe(100)
  })

  it('is 0 with connected houses but no parks', () => {
    expect(computeStats(city(4, 0, 0)).happiness).toBe(0)
  })

  it('is the share of connected houses covered by parks (1 park covers 3 houses)', () => {
    expect(computeStats(city(6, 0, 1)).happiness).toBe(50)
  })

  it('never goes above 100', () => {
    expect(computeStats(city(1, 0, 5)).happiness).toBe(100)
  })

  it('ignores houses without a road', () => {
    // 3 connected houses + 1 park = 100%, even with 4 more houses lacking a road
    const records = [...city(3, 0, 1), ...[0, 1, 2, 3].map((i) => building(i + 10, 5, 'house'))]
    const stats = computeStats(records)
    expect(stats.disconnectedHouses).toBe(4)
    expect(stats.happiness).toBe(100)
  })
})

describe('computeStats: income', () => {
  it('is negative when nobody has a job: the park still costs upkeep', () => {
    expect(computeStats(city(4, 0, 1)).income).toBe(-2)
  })

  it('pays full tax at 100% happiness, minus upkeep', () => {
    // 3 houses + 1 park -> happiness 100; 1 shop -> 3 jobs; 3 workers x 2 coins = 6
    // upkeep: shop 1 + park 2
    expect(computeStats(city(3, 1, 1)).income).toBe(3)
  })

  it('pays only 30% of the tax at 0% happiness', () => {
    // 4 houses, no park -> happiness 0; 3 workers x 2 coins x 0.3 = 1.8, rounded to 2; upkeep: shop 1
    expect(computeStats(city(4, 1, 0)).income).toBe(1)
  })

  it('pays no tax when the houses have no road, but the upkeep still costs', () => {
    expect(computeStats(city(4, 1, 1, false)).income).toBe(-3)
  })
})
