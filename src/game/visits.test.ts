import { describe, expect, it } from 'vitest'
import { visitableNeighbour } from './roadNetwork'

// A tiny map: "col,row" -> what is there
const map = (cells: Record<string, string>) => (col: number, row: number) =>
  cells[`${col},${row}`] ?? null

const first = () => 0

describe('visitableNeighbour', () => {
  const here = { col: 5, row: 5 }

  it('returns null when nothing is next to the tile', () => {
    expect(visitableNeighbour(here, map({}), first)).toBeNull()
  })

  it('finds a house, a shop or a park beside the tile', () => {
    expect(visitableNeighbour(here, map({ '5,4': 'house' }), first)).toEqual({
      cell: { col: 5, row: 4 },
      kind: 'house',
    })
    expect(visitableNeighbour(here, map({ '6,5': 'shop' }), first)?.kind).toBe('shop')
    expect(visitableNeighbour(here, map({ '4,5': 'park' }), first)?.kind).toBe('park')
  })

  it('ignores roads and empty cells', () => {
    expect(visitableNeighbour(here, map({ '5,4': 'road', '5,6': 'road' }), first)).toBeNull()
  })

  it('ignores buildings on the diagonal', () => {
    expect(visitableNeighbour(here, map({ '6,6': 'house', '4,4': 'shop' }), first)).toBeNull()
  })

  it('chooses among several buildings using the random number', () => {
    const cells = map({ '5,4': 'house', '6,5': 'shop', '5,6': 'park' })
    expect(visitableNeighbour(here, cells, () => 0)?.kind).toBe('house')
    expect(visitableNeighbour(here, cells, () => 0.5)?.kind).toBe('shop')
    expect(visitableNeighbour(here, cells, () => 0.99)?.kind).toBe('park')
  })
})
