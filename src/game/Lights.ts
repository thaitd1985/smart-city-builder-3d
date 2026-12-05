import * as THREE from 'three'

export function createLights(): THREE.Object3D[] {
  // Soft light from everywhere, so shadowed areas are not pure black
  const ambient = new THREE.AmbientLight(0xffffff, 0.5)

  // The "sun": parallel rays from one direction, casts the shadows
  const sun = new THREE.DirectionalLight(0xffffff, 1.5)
  sun.position.set(8, 12, 6)
  sun.castShadow = true

  // Shadow quality and the area the sun's shadow camera covers
  sun.shadow.mapSize.set(2048, 2048)
  sun.shadow.camera.left = -15
  sun.shadow.camera.right = 15
  sun.shadow.camera.top = 15
  sun.shadow.camera.bottom = -15
  sun.shadow.camera.near = 0.5
  sun.shadow.camera.far = 40

  return [ambient, sun]
}
