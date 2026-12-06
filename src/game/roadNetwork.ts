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

// Does a road touch this cell on any of its four sides?
export function hasRoadAccess(links: RoadLinks): boolean {
  return links.n || links.e || links.s || links.w
}

export function roadLinks(col: number, row: number, isRoad: IsRoad): RoadLinks {
  return {
    n: isRoad(col, row - 1),
    e: isRoad(col + 1, row),
    s: isRoad(col, row + 1),
    w: isRoad(col - 1, row),
  }
}

// ---------- Directions and lanes ----------
// x grows to the east and z grows to the south (the same as columns and rows).

export interface Vec2 {
  x: number
  z: number
}

// The direction from one tile to a neighbouring tile: (1,0), (0,-1), and so on.
// It is (0,0) if the two cells are the same.
export function directionBetween(from: Cell, to: Cell): Vec2 {
  return { x: Math.sign(to.col - from.col), z: Math.sign(to.row - from.row) }
}

// The direction to the right of someone facing `dir`.
// Facing north (0,-1) gives east (1,0); facing east (1,0) gives south (0,1).
export function rightOf(dir: Vec2): Vec2 {
  return { x: 0 - dir.z, z: dir.x } // "0 -" avoids a negative zero (-0)
}

function smoothstep(t: number): number {
  const x = Math.min(1, Math.max(0, t))
  return x * x * (3 - 2 * x)
}

// Where to keep to on the road while moving along a tile-to-tile segment.
// Right after a turn the lane is still the one of the PREVIOUS direction, and
// it slides into the lane of the NEW direction during the first half of the
// segment. That makes corners smooth instead of jumping sideways.
//   side    = which way is "right", blended (multiply by the lane distance)
//   heading = which way to face, blended
// `t` is the progress along the segment, from 0 to 1.
export function blendLane(prevDir: Vec2, dir: Vec2, t: number): { side: Vec2; heading: Vec2 } {
  const s = smoothstep(t / 0.5)
  const rp = rightOf(prevDir)
  const rc = rightOf(dir)
  const side = { x: rp.x + (rc.x - rp.x) * s, z: rp.z + (rc.z - rp.z) * s }
  let heading = {
    x: prevDir.x + (dir.x - prevDir.x) * s,
    z: prevDir.z + (dir.z - prevDir.z) * s,
  }
  // A U-turn blends to nothing halfway: then simply face the new direction
  if (Math.hypot(heading.x, heading.z) < 0.05) heading = { ...dir }
  return { side, heading }
}

// ---------- Curved paths through one tile ----------
// A vehicle enters a tile through one edge and leaves through another.
// All positions below are relative to the tile's center; a tile is 1 wide.

export interface PathPoint {
  x: number
  z: number
  hx: number // heading (a unit vector): which way to face
  hz: number
}

const dot = (a: Vec2, b: Vec2) => a.x * b.x + a.z * b.z

function headingOf(x: number, z: number): { hx: number; hz: number } {
  const length = Math.hypot(x, z) || 1
  return { hx: x / length, hz: z / length }
}

// The path of a vehicle through a tile, in its lane.
//   entry = the direction it was travelling when it came in
//   exit  = the direction it travels when it leaves
//   lane  = distance from the tile's center line to the right (negative = left)
//   t     = how far along the path, 0 (entering) to 1 (leaving)
// Straight on is a line, a 90 degree turn is a smooth curve, and turning round
// (a dead end) is a loop. Right turns come out tight, left turns wide: just
// like real roads, because the lane is kept on the car's right.
export function lanePath(entry: Vec2, exit: Vec2, lane: number, t: number): PathPoint {
  const rIn = rightOf(entry)
  const rOut = rightOf(exit)
  const p0 = { x: -0.5 * entry.x + lane * rIn.x, z: -0.5 * entry.z + lane * rIn.z } // where it enters
  const p1 = { x: 0.5 * exit.x + lane * rOut.x, z: 0.5 * exit.z + lane * rOut.z } // where it leaves
  const alignment = dot(entry, exit)
  const u = 1 - t

  if (alignment > 0) {
    // straight on
    return {
      x: p0.x + (p1.x - p0.x) * t,
      z: p0.z + (p1.z - p0.z) * t,
      ...headingOf(entry.x, entry.z),
    }
  }

  if (alignment === 0) {
    // 90 degree turn: a curve whose pull-point is where the two lanes cross
    const along = dot(p1, entry) // distance along the entry direction
    const across = dot(p0, exit) // distance along the exit direction
    const c = { x: entry.x * along + exit.x * across, z: entry.z * along + exit.z * across }
    return {
      x: u * u * p0.x + 2 * u * t * c.x + t * t * p1.x,
      z: u * u * p0.z + 2 * u * t * c.z + t * t * p1.z,
      ...headingOf(
        2 * u * (c.x - p0.x) + 2 * t * (p1.x - c.x),
        2 * u * (c.z - p0.z) + 2 * t * (p1.z - c.z),
      ),
    }
  }

  // turning round: go forward, loop, and come back in the other lane
  const reach = 0.9
  const q1 = { x: p0.x + entry.x * reach, z: p0.z + entry.z * reach }
  const q2 = { x: p1.x + entry.x * reach, z: p1.z + entry.z * reach }
  return {
    x: u * u * u * p0.x + 3 * u * u * t * q1.x + 3 * u * t * t * q2.x + t * t * t * p1.x,
    z: u * u * u * p0.z + 3 * u * u * t * q1.z + 3 * u * t * t * q2.z + t * t * t * p1.z,
    ...headingOf(
      3 * u * u * (q1.x - p0.x) + 6 * u * t * (q2.x - q1.x) + 3 * t * t * (p1.x - q2.x),
      3 * u * u * (q1.z - p0.z) + 6 * u * t * (q2.z - q1.z) + 3 * t * t * (p1.z - q2.z),
    ),
  }
}

// How long the path through a tile is (1 for straight on, other for turns).
// Vehicles divide their speed by it, so they drive at the same speed everywhere.
export function pathLength(entry: Vec2, exit: Vec2, lane: number): number {
  if (dot(entry, exit) > 0) return 1
  const steps = 12
  let length = 0
  let last = lanePath(entry, exit, lane, 0)
  for (let i = 1; i <= steps; i++) {
    const next = lanePath(entry, exit, lane, i / steps)
    length += Math.hypot(next.x - last.x, next.z - last.z)
    last = next
  }
  return length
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
