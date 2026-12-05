import * as THREE from 'three'
import { GROUND_SIZE } from './Ground'

export const GRID_CELLS = 20 // 20 x 20 cells
export const CELL_SIZE = GROUND_SIZE / GRID_CELLS // 1 world unit per cell

// ---------- Visible part: the lines drawn over the ground ----------
export function createGridLines(): THREE.GridHelper {
  const grid = new THREE.GridHelper(GROUND_SIZE, GRID_CELLS, 0x2f4f3a, 0x2f4f3a)
  grid.position.y = 0.01 // slightly above the ground to avoid flickering
  return grid
}

// ---------- Coordinate conversion ----------
// A cell is identified by (col, row), each from 0 to GRID_CELLS - 1.
// The grid is centered on the world origin (0, 0).

// World position (x, z) -> the cell that contains it
export function worldToCell(x: number, z: number): { col: number; row: number } {
  const half = GROUND_SIZE / 2
  return {
    col: Math.floor((x + half) / CELL_SIZE),
    row: Math.floor((z + half) / CELL_SIZE),
  }
}

// A cell -> the world position of its center
export function cellToWorld(col: number, row: number): { x: number; z: number } {
  const half = GROUND_SIZE / 2
  return {
    x: (col + 0.5) * CELL_SIZE - half,
    z: (row + 0.5) * CELL_SIZE - half,
  }
}

// ---------- Data part: what is in each cell ----------
export type CellContent = string | null // null = empty, otherwise a building type

export class GridData {
  private cells: CellContent[][]

  constructor() {
    // Build a 20 x 20 table, every cell empty
    this.cells = Array.from({ length: GRID_CELLS }, () =>
      Array<CellContent>(GRID_CELLS).fill(null),
    )
  }

  isInside(col: number, row: number): boolean {
    return col >= 0 && col < GRID_CELLS && row >= 0 && row < GRID_CELLS
  }

  get(col: number, row: number): CellContent {
    return this.isInside(col, row) ? this.cells[row][col] : null
  }

  set(col: number, row: number, content: CellContent): boolean {
    if (!this.isInside(col, row)) return false
    this.cells[row][col] = content
    return true
  }
}
