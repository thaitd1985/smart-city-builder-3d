import * as THREE from 'three'
import { describe, expect, it, vi } from 'vitest'
import { Animator, easeInCubic, easeOutBack } from './Animator'

describe('easing', () => {
  it('starts at 0 and ends at 1', () => {
    expect(easeOutBack(0)).toBeCloseTo(0)
    expect(easeOutBack(1)).toBeCloseTo(1)
    expect(easeInCubic(0)).toBe(0)
    expect(easeInCubic(1)).toBe(1)
  })

  it('easeOutBack overshoots past 1 on the way', () => {
    expect(easeOutBack(0.6)).toBeGreaterThan(1)
  })

  it('easeInCubic is slow at first', () => {
    expect(easeInCubic(0.5)).toBeLessThan(0.5)
  })
})

describe('Animator', () => {
  it('popIn starts tiny and ends at full size', () => {
    const animator = new Animator()
    const group = new THREE.Group()
    animator.popIn(group)
    expect(group.scale.x).toBeLessThan(0.1)

    animator.update(0.2) // halfway through (0.4 s long)
    expect(group.scale.x).toBeGreaterThan(0.5)

    animator.update(1) // well past the end
    expect(group.scale.x).toBeCloseTo(1)
  })

  it('shrinkOut calls onDone only when it has finished', () => {
    const animator = new Animator()
    const group = new THREE.Group()
    const onDone = vi.fn()
    animator.shrinkOut(group, onDone)

    animator.update(0.1)
    expect(onDone).not.toHaveBeenCalled()
    expect(group.scale.x).toBeLessThan(1)

    animator.update(0.2)
    expect(onDone).toHaveBeenCalledTimes(1)
    expect(group.scale.x).toBeLessThan(0.1)
  })

  it('calls onDone only once', () => {
    const animator = new Animator()
    const onDone = vi.fn()
    animator.shrinkOut(new THREE.Group(), onDone)
    animator.update(1)
    animator.update(1)
    expect(onDone).toHaveBeenCalledTimes(1)
  })

  it('cancel stops an animation without calling onDone', () => {
    const animator = new Animator()
    const group = new THREE.Group()
    const onDone = vi.fn()
    animator.shrinkOut(group, onDone)
    animator.cancel(group)
    animator.update(1)
    expect(onDone).not.toHaveBeenCalled()
  })

  it('finishAll completes every animation at once', () => {
    const animator = new Animator()
    const a = new THREE.Group()
    const b = new THREE.Group()
    const onDone = vi.fn()
    animator.popIn(a)
    animator.shrinkOut(b, onDone)

    animator.finishAll()
    expect(a.scale.x).toBe(1)
    expect(onDone).toHaveBeenCalledTimes(1)
    animator.update(1) // nothing is left to run
    expect(onDone).toHaveBeenCalledTimes(1)
  })

  it('animates several objects independently', () => {
    const animator = new Animator()
    const a = new THREE.Group()
    const b = new THREE.Group()
    animator.popIn(a)
    animator.update(0.4)
    animator.popIn(b) // starts later
    expect(a.scale.x).toBeCloseTo(1)
    expect(b.scale.x).toBeLessThan(0.1)
  })

  it('restarting an object replaces its old animation', () => {
    const animator = new Animator()
    const group = new THREE.Group()
    const onDone = vi.fn()
    animator.shrinkOut(group, onDone)
    animator.popIn(group) // replaces the shrink
    animator.update(1)
    expect(onDone).not.toHaveBeenCalled()
    expect(group.scale.x).toBeCloseTo(1)
  })
})
