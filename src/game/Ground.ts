import * as THREE from 'three'

export const GROUND_SIZE = 20

export function createGround(): THREE.Mesh {
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(GROUND_SIZE, GROUND_SIZE),
    new THREE.MeshStandardMaterial({ color: 0x4a7c59 }),
  )
  // A plane is created standing upright; rotate it to lie flat
  ground.rotation.x = -Math.PI / 2
  ground.receiveShadow = true
  return ground
}
