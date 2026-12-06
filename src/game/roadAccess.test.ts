import { describe, expect, it } from 'vitest'
import { hasRoadAccess } from './roadNetwork'

describe('hasRoadAccess', () => {
  it('is false when no side has a road', () => {
    expect(hasRoadAccess({ n: false, e: false, s: false, w: false })).toBe(false)
  })

  it('is true when any single side has a road', () => {
    expect(hasRoadAccess({ n: true, e: false, s: false, w: false })).toBe(true)
    expect(hasRoadAccess({ n: false, e: true, s: false, w: false })).toBe(true)
    expect(hasRoadAccess({ n: false, e: false, s: true, w: false })).toBe(true)
    expect(hasRoadAccess({ n: false, e: false, s: false, w: true })).toBe(true)
  })

  it('is true when all sides have a road', () => {
    expect(hasRoadAccess({ n: true, e: true, s: true, w: true })).toBe(true)
  })
})
