import type * as THREE from 'three'

// ---------- Easing: how an animation speeds up and slows down ----------
// Each takes time t from 0 to 1 and returns progress from 0 to 1
// (easeOutBack briefly goes above 1: it overshoots, then settles).

// Starts fast, overshoots the end a little, then settles: a "pop"
export function easeOutBack(t: number): number {
  const c1 = 1.70158
  const c3 = c1 + 1
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2)
}

// Starts slow and speeds up: good for something disappearing
export function easeInCubic(t: number): number {
  return t * t * t
}

const TINY = 0.01 // an almost-invisible size (a scale of exactly 0 can cause odd bugs)

interface Tween {
  target: THREE.Object3D
  from: number
  to: number
  duration: number
  elapsed: number
  ease: (t: number) => number
  onDone?: () => void
}

// Runs small animations that change an object's size over time.
// Call update(dt) once per frame.
export class Animator {
  private tweens: Tween[] = []

  // Grow from nothing to full size with a little bounce
  popIn(target: THREE.Object3D) {
    this.start(target, TINY, 1, 0.4, easeOutBack)
  }

  // Shrink to nothing, then call onDone (for example, to remove the object)
  shrinkOut(target: THREE.Object3D, onDone: () => void) {
    this.start(target, target.scale.x, TINY, 0.2, easeInCubic, onDone)
  }

  // Stop animating an object, without calling its onDone
  cancel(target: THREE.Object3D) {
    this.tweens = this.tweens.filter((tween) => tween.target !== target)
  }

  private start(
    target: THREE.Object3D,
    from: number,
    to: number,
    duration: number,
    ease: (t: number) => number,
    onDone?: () => void,
  ) {
    this.cancel(target) // one animation per object at a time
    target.scale.setScalar(from)
    this.tweens.push({ target, from, to, duration, elapsed: 0, ease, onDone })
  }

  // `dt` is the time since the last frame, in seconds
  update(dt: number) {
    for (const tween of [...this.tweens]) {
      tween.elapsed += dt
      const t = Math.min(1, tween.elapsed / tween.duration)
      tween.target.scale.setScalar(tween.from + (tween.to - tween.from) * tween.ease(t))
      if (t >= 1) {
        this.tweens = this.tweens.filter((other) => other !== tween)
        tween.onDone?.()
      }
    }
  }

  // Jump every animation to its end right now (used when the game closes)
  finishAll() {
    const tweens = this.tweens
    this.tweens = []
    for (const tween of tweens) {
      tween.target.scale.setScalar(tween.to)
      tween.onDone?.()
    }
  }
}
