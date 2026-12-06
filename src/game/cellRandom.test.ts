import { describe, expect, it } from 'vitest'
import { cellRandom } from './cellRandom'
import { MAX_PEOPLE, targetPeople } from './People'

describe('cellRandom', () => {
  it('gives the same number for the same cell every time', () => {
    expect(cellRandom(3, 7, 1)).toBe(cellRandom(3, 7, 1))
  })

  it('stays in the range 0 (included) to 1 (excluded)', () => {
    for (let col = 0; col < 20; col++) {
      for (let row = 0; row < 20; row++) {
        const value = cellRandom(col, row, 5)
        expect(value).toBeGreaterThanOrEqual(0)
        expect(value).toBeLessThan(1)
      }
    }
  })

  it('differs between cells and between salts', () => {
    expect(cellRandom(1, 2, 0)).not.toBe(cellRandom(2, 1, 0))
    expect(cellRandom(1, 2, 0)).not.toBe(cellRandom(1, 2, 1))
  })

  it('spreads values over the whole range', () => {
    const values = new Set<number>()
    let low = 0
    let high = 0
    for (let col = 0; col < 20; col++) {
      for (let row = 0; row < 20; row++) {
        const value = cellRandom(col, row)
        values.add(value)
        if (value < 0.5) low++
        else high++
      }
    }
    expect(values.size).toBeGreaterThan(350) // 400 cells: almost all different
    expect(low).toBeGreaterThan(120) // neither half is nearly empty
    expect(high).toBeGreaterThan(120)
  })
})

describe('targetPeople', () => {
  it('is one person for every 2 residents', () => {
    expect(targetPeople(0)).toBe(0)
    expect(targetPeople(1)).toBe(0)
    expect(targetPeople(8)).toBe(4)
  })

  it('never goes above the maximum', () => {
    expect(targetPeople(10000)).toBe(MAX_PEOPLE)
  })
})
