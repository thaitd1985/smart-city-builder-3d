import { describe, expect, it } from 'vitest'
import { CYCLE, axisOf, isJunction, junctionOffset, lightAt } from './trafficSignal'

const links = (n: boolean, e: boolean, s: boolean, w: boolean) => ({ n, e, s, w })

describe('isJunction', () => {
  it('is true for T junctions and crossings only', () => {
    expect(isJunction(links(true, true, true, true))).toBe(true)
    expect(isJunction(links(true, true, true, false))).toBe(true)
    expect(isJunction(links(true, false, true, false))).toBe(false) // straight road
    expect(isJunction(links(true, true, false, false))).toBe(false) // corner
    expect(isJunction(links(true, false, false, false))).toBe(false) // dead end
  })
})

describe('axisOf', () => {
  it('splits directions into east-west and north-south', () => {
    expect(axisOf({ x: 1, z: 0 })).toBe('ew')
    expect(axisOf({ x: -1, z: 0 })).toBe('ew')
    expect(axisOf({ x: 0, z: 1 })).toBe('ns')
    expect(axisOf({ x: 0, z: -1 })).toBe('ns')
  })
})

describe('lightAt', () => {
  it('goes green, yellow, red for north-south at the start', () => {
    expect(lightAt(0, 'ns')).toBe('green')
    expect(lightAt(5.9, 'ns')).toBe('green')
    expect(lightAt(6.5, 'ns')).toBe('yellow')
    expect(lightAt(7.5, 'ns')).toBe('red')
  })

  it('never shows green to both axes, at any moment or offset', () => {
    for (let offset = 0; offset < 8; offset++) {
      for (let time = 0; time < CYCLE * 2; time += 0.1) {
        const both = lightAt(time, 'ns', offset) === 'green' && lightAt(time, 'ew', offset) === 'green'
        expect(both).toBe(false)
      }
    }
  })

  it('gives each axis a green turn in every cycle', () => {
    for (const axis of ['ns', 'ew'] as const) {
      let sawGreen = false
      for (let time = 0; time < CYCLE; time += 0.5) if (lightAt(time, axis) === 'green') sawGreen = true
      expect(sawGreen).toBe(true)
    }
  })

  it('repeats every cycle', () => {
    expect(lightAt(3, 'ew')).toBe(lightAt(3 + CYCLE, 'ew'))
  })
})

describe('junctionOffset', () => {
  it('differs between neighbouring junctions', () => {
    expect(junctionOffset(2, 2)).not.toBe(junctionOffset(3, 2))
  })
})
