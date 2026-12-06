import { describe, expect, it } from 'vitest'
import { MAX_CARS, targetCars } from './Cars'
import { blendLane, directionBetween, rightOf } from './roadNetwork'

describe('directionBetween', () => {
  it('points from one tile to the next', () => {
    const here = { col: 5, row: 5 }
    expect(directionBetween(here, { col: 6, row: 5 })).toEqual({ x: 1, z: 0 }) // east
    expect(directionBetween(here, { col: 4, row: 5 })).toEqual({ x: -1, z: 0 }) // west
    expect(directionBetween(here, { col: 5, row: 4 })).toEqual({ x: 0, z: -1 }) // north
    expect(directionBetween(here, { col: 5, row: 6 })).toEqual({ x: 0, z: 1 }) // south
  })

  it('is zero for the same tile', () => {
    expect(directionBetween({ col: 3, row: 3 }, { col: 3, row: 3 })).toEqual({ x: 0, z: 0 })
  })
})

describe('rightOf', () => {
  it('turns a direction a quarter turn clockwise (seen from above)', () => {
    expect(rightOf({ x: 0, z: -1 })).toEqual({ x: 1, z: 0 }) // facing north: right is east
    expect(rightOf({ x: 1, z: 0 })).toEqual({ x: 0, z: 1 }) // facing east: right is south
    expect(rightOf({ x: 0, z: 1 })).toEqual({ x: -1, z: 0 }) // facing south: right is west
    expect(rightOf({ x: -1, z: 0 })).toEqual({ x: 0, z: -1 }) // facing west: right is north
  })

  it('gives opposite sides for opposite directions (so traffic keeps apart)', () => {
    const east = rightOf({ x: 1, z: 0 })
    const west = rightOf({ x: -1, z: 0 })
    expect(east.z).toBe(-west.z)
  })
})

describe('blendLane', () => {
  const north = { x: 0, z: -1 }
  const east = { x: 1, z: 0 }

  it('keeps one lane on a straight road', () => {
    for (const t of [0, 0.25, 0.5, 1]) {
      const { side, heading } = blendLane(east, east, t)
      expect(side).toEqual({ x: 0, z: 1 })
      expect(heading).toEqual({ x: 1, z: 0 })
    }
  })

  it('starts a turn in the lane of the previous direction', () => {
    const { side, heading } = blendLane(north, east, 0)
    expect(side).toEqual(rightOf(north))
    expect(heading).toEqual(north)
  })

  it('finishes a turn in the lane of the new direction', () => {
    const { side, heading } = blendLane(north, east, 0.5)
    expect(side.x).toBeCloseTo(rightOf(east).x)
    expect(side.z).toBeCloseTo(rightOf(east).z)
    expect(heading.x).toBeCloseTo(east.x)
    expect(heading.z).toBeCloseTo(east.z)
  })

  it('moves smoothly in between (no jump)', () => {
    const early = blendLane(north, east, 0.1)
    const late = blendLane(north, east, 0.4)
    expect(early.side.x).toBeLessThan(1)
    expect(early.side.x).toBeGreaterThan(0)
    expect(late.side.z).toBeGreaterThan(early.side.z)
  })

  it('still gives a heading in the middle of a U-turn', () => {
    const south = { x: 0, z: 1 }
    const { heading } = blendLane(north, south, 0.25)
    expect(Math.hypot(heading.x, heading.z)).toBeGreaterThan(0.05)
  })
})

describe('targetCars', () => {
  it('is one car for every 4 residents', () => {
    expect(targetCars(0)).toBe(0)
    expect(targetCars(3)).toBe(0)
    expect(targetCars(4)).toBe(1)
    expect(targetCars(16)).toBe(4)
  })

  it('never goes above the maximum', () => {
    expect(targetCars(10000)).toBe(MAX_CARS)
  })
})
