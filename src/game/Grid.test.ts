import { describe, expect, it } from 'vitest'
import { GRID_CELLS, GridData, cellToWorld, worldToCell } from './Grid'

describe('cellToWorld', () => {
  it('returns the center of a cell', () => {
    expect(cellToWorld(0, 0)).toEqual({ x: -9.5, z: -9.5 })
    expect(cellToWorld(10, 10)).toEqual({ x: 0.5, z: 0.5 })
    expect(cellToWorld(19, 19)).toEqual({ x: 9.5, z: 9.5 })
  })
})

describe('worldToCell', () => {
  it('finds the cell containing a world position', () => {
    expect(worldToCell(0.5, 0.5)).toEqual({ col: 10, row: 10 })
    expect(worldToCell(-9.9, -9.9)).toEqual({ col: 0, row: 0 })
    expect(worldToCell(9.9, 9.9)).toEqual({ col: 19, row: 19 })
  })

  it('puts a position on a line into the next cell', () => {
    expect(worldToCell(0, 0)).toEqual({ col: 10, row: 10 })
  })

  it('returns out-of-range numbers outside the ground', () => {
    expect(worldToCell(-10.5, 0).col).toBe(-1)
    expect(worldToCell(10.5, 0).col).toBe(GRID_CELLS)
  })

  it('is the inverse of cellToWorld for every cell', () => {
    for (let col = 0; col < GRID_CELLS; col++) {
      for (let row = 0; row < GRID_CELLS; row++) {
        const { x, z } = cellToWorld(col, row)
        expect(worldToCell(x, z)).toEqual({ col, row })
      }
    }
  })
})

describe('GridData', () => {
  it('starts empty', () => {
    const grid = new GridData()
    expect(grid.get(0, 0)).toBeNull()
    expect(grid.get(19, 19)).toBeNull()
  })

  it('stores and reads cell contents, with row and column in the right order', () => {
    const grid = new GridData()
    expect(grid.set(3, 7, 'house')).toBe(true)
    expect(grid.get(3, 7)).toBe('house')
    expect(grid.get(7, 3)).toBeNull() // swapped col/row must not match
  })

  it('can empty a cell again', () => {
    const grid = new GridData()
    grid.set(2, 2, 'shop')
    grid.set(2, 2, null)
    expect(grid.get(2, 2)).toBeNull()
  })

  it('rejects positions outside the grid', () => {
    const grid = new GridData()
    expect(grid.set(-1, 0, 'house')).toBe(false)
    expect(grid.set(0, GRID_CELLS, 'house')).toBe(false)
    expect(grid.get(-1, 0)).toBeNull()
    expect(grid.get(GRID_CELLS, 0)).toBeNull()
  })

  it('checks the edges with isInside', () => {
    const grid = new GridData()
    expect(grid.isInside(0, 0)).toBe(true)
    expect(grid.isInside(GRID_CELLS - 1, GRID_CELLS - 1)).toBe(true)
    expect(grid.isInside(GRID_CELLS, 0)).toBe(false)
    expect(grid.isInside(0, -1)).toBe(false)
  })
})
