import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'

export function createCameraControls(
  camera: THREE.PerspectiveCamera,
  canvas: HTMLElement,
): OrbitControls {
  const controls = new OrbitControls(camera, canvas)

  // Smooth, gliding movement instead of abrupt stops
  controls.enableDamping = true
  controls.dampingFactor = 0.08

  // Zoom limits: not too close, not too far
  controls.minDistance = 5
  controls.maxDistance = 40

  // Never let the camera go below the ground
  controls.maxPolarAngle = Math.PI / 2 - 0.05

  // The point the camera orbits around
  controls.target.set(0, 0, 0)

  return controls
}
