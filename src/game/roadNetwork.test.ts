import { describe, expect, it } from 'vitest'
import { nextRoadCell, roadLinks } from './roadNetwork'
import type { IsRoad } from './roadNetwork'

// Make an isRoad function from a list of "col,row" cells
const roads = (...cells: string[]): IsRoad => {
  const set = new Set(cells)
  return (col, row) => set.has(`${col},${row}`)
}

describe('roadLinks', () => {
  it('has no links for a lonely road', () => {
    expect(roadLinks(5, 5, roads('5,5'))).toEqual({ n: false, e: false, s: false, w: false })
  })

  it('links to neighbours on each side (n is row - 1, e is col + 1)', () => {
    const isRoad = roads('5,4', '6,5', '5,6', '4,5')
    expect(roadLinks(5, 5, isRoad)).toEqual({ n: true, e: true, s: true, w: true })
    expect(roadLinks(5, 5, roads('5,4'))).toEqual({ n: true, e: false, s: false, w: false })
    expect(roadLinks(5, 5, roads('6,5'))).toEqual({ n: false, e: true, s: false, w: false })
  })

  it('ignores diagonal neighbours', () => {
    expect(roadLinks(5, 5, roads('6,6', '4,4'))).toEqual({ n: false, e: false, s: false, w: false })
  })
})

describe('nextRoadCell', () => {
  const first = () => 0 // always picks the first choice

  it('returns null when there is no neighbouring road', () => {
    expect(nextRoadCell({ col: 5, row: 5 }, null, roads('5,5'), first)).toBeNull()
  })

  it('walks along a straight road without turning back', () => {
    const isRoad = roads('4,5', '5,5', '6,5')
    expect(nextRoadCell({ col: 5, row: 5 }, { col: 4, row: 5 }, isRoad, first)).toEqual({ col: 6, row: 5 })
    expect(nextRoadCell({ col: 5, row: 5 }, { col: 6, row: 5 }, isRoad, first)).toEqual({ col: 4, row: 5 })
  })

  it('turns around at a dead end', () => {
    const isRoad = roads('4,5', '5,5')
    expect(nextRoadCell({ col: 5, row: 5 }, { col: 4, row: 5 }, isRoad, first)).toEqual({ col: 4, row: 5 })
  })

  it('chooses among the forward options at a junction', () => {
    // coming from the west into a crossroads: north, east or south
    const isRoad = roads('4,5', '5,5', '5,4', '6,5', '5,6')
    const from = { col: 4, row: 5 }
    const picks = [0, 0.5, 0.99].map((r) => nextRoadCell({ col: 5, row: 5 }, from, isRoad, () => r))
    expect(picks).toEqual([
      { col: 5, row: 4 }, // north
      { col: 6, row: 5 }, // east
      { col: 5, row: 6 }, // south
    ])
  })

  it('works from a start with no previous cell', () => {
    const isRoad = roads('5,5', '6,5')
    expect(nextRoadCell({ col: 5, row: 5 }, null, isRoad, first)).toEqual({ col: 6, row: 5 })
  })
})
