// Pure helpers about roads. No Three.js here, so they are easy to test.

export interface Cell {
  col: number
  row: number
}

// Which of the four sides of a road tile continue into another road.
// n = row - 1, s = row + 1, w = col - 1, e = col + 1
export interface RoadLinks {
  n: boolean
  e: boolean
  s: boolean
  w: boolean
}

export type IsRoad = (col: number, row: number) => boolean

export function roadLinks(col: number, row: number, isRoad: IsRoad): RoadLinks {
  return {
    n: isRoad(col, row - 1),
    e: isRoad(col + 1, row),
    s: isRoad(col, row + 1),
    w: isRoad(col - 1, row),
  }
}

// Buildings a person can walk into
export type VisitKind = 'house' | 'shop' | 'park'

// Pick a building right next to `current` (not diagonal) for a person to visit.
// `kindAt` says what is in a cell: 'house', 'road', null for empty, and so on.
// Returns null if no visitable building is next to the tile.
export function visitableNeighbour(
  current: Cell,
  kindAt: (col: number, row: number) => string | null,
  random: () => number,
): { cell: Cell; kind: VisitKind } | null {
  const options: { cell: Cell; kind: VisitKind }[] = []
  const sides: Cell[] = [
    { col: current.col, row: current.row - 1 },
    { col: current.col + 1, row: current.row },
    { col: current.col, row: current.row + 1 },
    { col: current.col - 1, row: current.row },
  ]
  for (const cell of sides) {
    const kind = kindAt(cell.col, cell.row)
    if (kind === 'house' || kind === 'shop' || kind === 'park') {
      options.push({ cell, kind })
    }
  }
  if (options.length === 0) return null
  return options[Math.floor(random() * options.length)]
}

// Where should a walker on `current` go next?
// - It never turns back, unless it is at a dead end.
// - Returns null only if the road tile has no road neighbours at all.
export function nextRoadCell(
  current: Cell,
  previous: Cell | null,
  isRoad: IsRoad,
  random: () => number,
): Cell | null {
  const neighbours: Cell[] = [
    { col: current.col, row: current.row - 1 },
    { col: current.col + 1, row: current.row },
    { col: current.col, row: current.row + 1 },
    { col: current.col - 1, row: current.row },
  ].filter((cell) => isRoad(cell.col, cell.row))

  if (neighbours.length === 0) return null

  const forward = previous
    ? neighbours.filter((cell) => cell.col !== previous.col || cell.row !== previous.row)
    : neighbours
  const choices = forward.length > 0 ? forward : neighbours // dead end: turn around

  return choices[Math.floor(random() * choices.length)]
}
