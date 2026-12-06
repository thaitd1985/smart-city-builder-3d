// The rules of traffic lights. No Three.js here, so they are easy to test.
import type { RoadLinks, Vec2 } from './roadNetwork'

export type Axis = 'ns' | 'ew' // north-south traffic, or east-west traffic
export type Light = 'green' | 'yellow' | 'red'

export const GREEN_SECONDS = 6
export const YELLOW_SECONDS = 1
export const CLEAR_SECONDS = 1 // everybody has red, so the junction empties
export const HALF_CYCLE = GREEN_SECONDS + YELLOW_SECONDS + CLEAR_SECONDS
export const CYCLE = HALF_CYCLE * 2

// A junction is a road tile where 3 or 4 roads meet (a T or a crossing).
export function isJunction(links: RoadLinks): boolean {
  return [links.n, links.e, links.s, links.w].filter(Boolean).length >= 3
}

// A car driving in `dir` is on the east-west axis if it moves sideways.
export function axisOf(dir: Vec2): Axis {
  return dir.x !== 0 ? 'ew' : 'ns'
}

// Each junction starts its cycle at a different moment, so lights do not all change together.
export function junctionOffset(col: number, row: number): number {
  return (col * 3 + row * 5) % HALF_CYCLE
}

// What colour the light shows for one axis, `time` seconds after the game started.
// North-south goes first, then east-west gets the second half of the cycle.
export function lightAt(time: number, axis: Axis, offset = 0): Light {
  let t = (((time + offset) % CYCLE) + CYCLE) % CYCLE
  if (axis === 'ew') t = (t + HALF_CYCLE) % CYCLE
  if (t < GREEN_SECONDS) return 'green'
  if (t < GREEN_SECONDS + YELLOW_SECONDS) return 'yellow'
  return 'red'
}
