import { describe, expect, it } from 'vitest'
import { lanePath, pathLength, rightOf } from './roadNetwork'

const north = { x: 0, z: -1 }
const east = { x: 1, z: 0 }
const south = { x: 0, z: 1 }
const west = { x: -1, z: 0 }
const LANE = 0.2

// Sample a whole path
const samples = (entry: typeof north, exit: typeof north, lane = LANE) =>
  Array.from({ length: 21 }, (_, i) => lanePath(entry, exit, lane, i / 20))

describe('lanePath: straight on', () => {
  it('goes from one edge of the tile to the opposite edge, in the right-hand lane', () => {
    // heading east, the right-hand lane is on the south side (z positive)
    const start = lanePath(east, east, LANE, 0)
    const end = lanePath(east, east, LANE, 1)
    expect(start.x).toBeCloseTo(-0.5)
    expect(start.z).toBeCloseTo(LANE)
    expect(end.x).toBeCloseTo(0.5)
    expect(end.z).toBeCloseTo(LANE)
    expect(start.hx).toBeCloseTo(1)
  })

  it('has length 1', () => {
    expect(pathLength(east, east, LANE)).toBe(1)
  })
})

describe('lanePath: turns', () => {
  const turns = [
    ['north to east (right turn)', north, east],
    ['north to west (left turn)', north, west],
    ['east to south (right turn)', east, south],
    ['east to north (left turn)', east, north],
    ['south to west (right turn)', south, west],
    ['west to north (right turn)', west, north],
  ] as const

  it.each(turns)('%s starts and ends on the tile edges, facing the right way', (_name, entry, exit) => {
    const start = lanePath(entry, exit, LANE, 0)
    const end = lanePath(entry, exit, LANE, 1)

    // starts on the edge it came in through, facing the entry direction
    expect(start.x).toBeCloseTo(-0.5 * entry.x + LANE * rightOf(entry).x)
    expect(start.z).toBeCloseTo(-0.5 * entry.z + LANE * rightOf(entry).z)
    expect(start.hx).toBeCloseTo(entry.x)
    expect(start.hz).toBeCloseTo(entry.z)

    // ends on the edge it leaves through, facing the exit direction
    expect(end.x).toBeCloseTo(0.5 * exit.x + LANE * rightOf(exit).x)
    expect(end.z).toBeCloseTo(0.5 * exit.z + LANE * rightOf(exit).z)
    expect(end.hx).toBeCloseTo(exit.x)
    expect(end.hz).toBeCloseTo(exit.z)
  })

  it.each(turns)('%s stays inside the tile and turns gradually', (_name, entry, exit) => {
    const points = samples(entry, exit)
    for (const point of points) {
      expect(Math.abs(point.x)).toBeLessThanOrEqual(0.5 + 1e-9)
      expect(Math.abs(point.z)).toBeLessThanOrEqual(0.5 + 1e-9)
    }
    // the heading never jumps: neighbouring samples are close together
    for (let i = 1; i < points.length; i++) {
      const turned = Math.hypot(points[i].hx - points[i - 1].hx, points[i].hz - points[i - 1].hz)
      expect(turned).toBeLessThan(0.3)
    }
  })

  it('makes right turns tighter than left turns', () => {
    const right = pathLength(north, east, LANE)
    const left = pathLength(north, west, LANE)
    expect(right).toBeLessThan(left)
  })

  it('has a length between a straight line and two tile edges', () => {
    for (const [, entry, exit] of turns) {
      const length = pathLength(entry, exit, LANE)
      expect(length).toBeGreaterThan(0.4)
      expect(length).toBeLessThan(1.5)
    }
  })
})

describe('lanePath: turning round at a dead end', () => {
  it('leaves through the same edge it came in, in the other lane, facing back', () => {
    const start = lanePath(north, south, LANE, 0)
    const end = lanePath(north, south, LANE, 1)
    expect(start.hz).toBeCloseTo(-1) // heading north
    expect(end.hz).toBeCloseTo(1) // heading south
    expect(start.z).toBeCloseTo(0.5) // enters at the south edge
    expect(end.z).toBeCloseTo(0.5) // and leaves at the same (south) edge
    expect(start.x).toBeCloseTo(-end.x) // but on the other side of the road
    expect(start.x).not.toBeCloseTo(0)
  })

  it('stays inside the tile', () => {
    for (const point of samples(north, south)) {
      expect(Math.abs(point.x)).toBeLessThanOrEqual(0.5)
      expect(Math.abs(point.z)).toBeLessThanOrEqual(0.5)
    }
  })
})
