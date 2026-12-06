import * as THREE from 'three'
import { cellToWorld } from './Grid'
import { cellRandom } from './cellRandom'
import type { BuildingRecord } from './CityStorage'
import { hasRoadAccess } from './roadNetwork'
import type { RoadLinks } from './roadNetwork'

const HOUSE_WALLS = [0xf2e8d5, 0xe8d3b9, 0xd9e4ec]
const HOUSE_ROOFS = [0xb5523b, 0x7a4b3a, 0x4f6b7a]
const SHOP_WALLS = [0x5b8def, 0x4aa3a0, 0xe0a458]

const ROAD_TOP = 0.03 // thickness of a road tile

// Free the GPU memory of every shape inside a building
export function disposeGroup(group: THREE.Object3D): void {
  group.traverse((object) => {
    if (object instanceof THREE.Mesh) object.geometry.dispose()
  })
}

// Builds the 3D model of a building from simple shapes.
// Each model is a Group: several meshes that move together.
export class BuildingFactory {
  private materials = new Map<number, THREE.MeshStandardMaterial>()

  // One shared material per color
  private material(color: number): THREE.MeshStandardMaterial {
    let material = this.materials.get(color)
    if (!material) {
      material = new THREE.MeshStandardMaterial({ color })
      this.materials.set(color, material)
    }
    return material
  }

  // Add one shape to a group
  private part(
    group: THREE.Group,
    geometry: THREE.BufferGeometry,
    color: number,
    x: number,
    y: number,
    z: number,
  ): THREE.Mesh {
    const mesh = new THREE.Mesh(geometry, this.material(color))
    mesh.position.set(x, y, z)
    group.add(mesh)
    return mesh
  }

  private pick(colors: number[], col: number, row: number, salt: number): number {
    return colors[Math.floor(cellRandom(col, row, salt) * colors.length)]
  }

  // Model positions are relative to the cell center; y = 0 is the ground.
  create(record: BuildingRecord, links: RoadLinks): THREE.Group {
    const group = new THREE.Group()

    switch (record.type) {
      case 'house':
        this.buildHouse(group, record, hasRoadAccess(links))
        break
      case 'shop':
        this.buildShop(group, record)
        break
      case 'park':
        this.buildPark(group, record)
        break
      case 'road':
        this.buildRoad(group, links)
        break
    }

    // Houses and shops face one of four sides, chosen by the cell
    if (record.type === 'house' || record.type === 'shop') {
      group.rotation.y = Math.floor(cellRandom(record.col, record.row, 2) * 4) * (Math.PI / 2)
    }

    const { x, z } = cellToWorld(record.col, record.row)
    group.position.set(x, 0, z)

    // Remember the cell, so a tap on any part of the model finds it
    group.userData.cell = { col: record.col, row: record.row }

    const castShadow = record.type !== 'road'
    group.traverse((object) => {
      if (object instanceof THREE.Mesh) {
        object.castShadow = castShadow
        object.receiveShadow = true
      }
    })
    return group
  }

  private buildHouse(group: THREE.Group, record: BuildingRecord, hasRoad: boolean) {
    const { col, row, height } = record
    const wall = this.pick(HOUSE_WALLS, col, row, 1)
    const roof = this.pick(HOUSE_ROOFS, col, row, 3)

    // walls
    this.part(group, new THREE.BoxGeometry(0.8, height, 0.8), wall, 0, height / 2, 0)
    // pitched roof: a 4-sided cone is a square pyramid
    const roofMesh = this.part(
      group,
      new THREE.ConeGeometry(0.62, 0.45, 4),
      roof,
      0,
      height + 0.225,
      0,
    )
    roofMesh.rotation.y = Math.PI / 4
    // door and two windows on the front (+z) side
    this.part(group, new THREE.BoxGeometry(0.18, 0.32, 0.04), 0x5a3b2a, 0, 0.16, 0.41)
    this.part(group, new THREE.BoxGeometry(0.16, 0.16, 0.04), 0xbfe3f5, -0.22, height * 0.6, 0.41)
    this.part(group, new THREE.BoxGeometry(0.16, 0.16, 0.04), 0xbfe3f5, 0.22, height * 0.6, 0.41)

    // No road next to it: nobody lives here. A red ball floats above the roof.
    if (!hasRoad) {
      this.part(group, new THREE.SphereGeometry(0.1, 12, 8), 0xe53935, 0, height + 0.8, 0)
    }
  }

  private buildShop(group: THREE.Group, record: BuildingRecord) {
    const { col, row, height } = record
    const wall = this.pick(SHOP_WALLS, col, row, 1)

    // body and a flat roof slab that overhangs slightly
    this.part(group, new THREE.BoxGeometry(0.86, height, 0.86), wall, 0, height / 2, 0)
    this.part(group, new THREE.BoxGeometry(0.92, 0.08, 0.92), 0x3b3f46, 0, height + 0.04, 0)
    // shop window and a tilted awning above it
    this.part(group, new THREE.BoxGeometry(0.6, 0.35, 0.04), 0xcfeaf7, 0, 0.3, 0.44)
    const awning = this.part(group, new THREE.BoxGeometry(0.86, 0.05, 0.28), 0xd9534f, 0, 0.58, 0.57)
    awning.rotation.x = 0.35
    // sign on the roof
    this.part(group, new THREE.BoxGeometry(0.5, 0.14, 0.05), 0xffd24a, 0, height + 0.2, 0.3)
  }

  private buildPark(group: THREE.Group, record: BuildingRecord) {
    const { col, row } = record

    // lawn and a sandy path across it
    this.part(group, new THREE.BoxGeometry(0.92, 0.1, 0.92), 0x6cbf6a, 0, 0.05, 0)
    this.part(group, new THREE.BoxGeometry(0.92, 0.02, 0.16), 0xe3d9b8, 0, 0.105, 0)

    // three trees on either side of the path
    const spots = [
      { x: -0.26, z: -0.27 },
      { x: 0.27, z: -0.22 },
      { x: -0.12, z: 0.28 },
    ]
    spots.forEach((spot, i) => {
      const jitterX = (cellRandom(col, row, 10 + i) - 0.5) * 0.1
      const jitterZ = (cellRandom(col, row, 20 + i) - 0.5) * 0.1
      const scale = 0.8 + cellRandom(col, row, 30 + i) * 0.4
      const x = spot.x + jitterX
      const z = spot.z + jitterZ

      this.part(group, new THREE.CylinderGeometry(0.035, 0.05, 0.22 * scale, 6), 0x7a5230, x, 0.1 + 0.11 * scale, z)
      this.part(group, new THREE.IcosahedronGeometry(0.17 * scale, 0), i % 2 ? 0x2f8f46 : 0x3fa34d, x, 0.1 + 0.22 * scale + 0.12, z)
    })
  }

  private buildRoad(group: THREE.Group, links: RoadLinks) {
    const LINE_Y = ROAD_TOP + 0.002
    const LINE_COLOR = 0xf2d64b

    // asphalt tile
    this.part(group, new THREE.BoxGeometry(1, ROAD_TOP, 1), 0x3a3d42, 0, ROAD_TOP / 2, 0)

    // Raised sidewalk along each edge that does NOT continue into another road
    const SIDEWALK_COLOR = 0xb9b7ae
    const SIDEWALK_HEIGHT = 0.05
    const SIDEWALK_WIDTH = 0.14
    const edge = 0.5 - SIDEWALK_WIDTH / 2
    if (!links.n) this.part(group, new THREE.BoxGeometry(1, SIDEWALK_HEIGHT, SIDEWALK_WIDTH), SIDEWALK_COLOR, 0, SIDEWALK_HEIGHT / 2, -edge)
    if (!links.s) this.part(group, new THREE.BoxGeometry(1, SIDEWALK_HEIGHT, SIDEWALK_WIDTH), SIDEWALK_COLOR, 0, SIDEWALK_HEIGHT / 2, edge)
    if (!links.w) this.part(group, new THREE.BoxGeometry(SIDEWALK_WIDTH, SIDEWALK_HEIGHT, 1), SIDEWALK_COLOR, -edge, SIDEWALK_HEIGHT / 2, 0)
    if (!links.e) this.part(group, new THREE.BoxGeometry(SIDEWALK_WIDTH, SIDEWALK_HEIGHT, 1), SIDEWALK_COLOR, edge, SIDEWALK_HEIGHT / 2, 0)
    // center dot, plus a dash toward each side that continues into another road
    this.part(group, new THREE.BoxGeometry(0.08, 0.004, 0.08), LINE_COLOR, 0, LINE_Y, 0)
    if (links.n) this.part(group, new THREE.BoxGeometry(0.06, 0.004, 0.46), LINE_COLOR, 0, LINE_Y, -0.25)
    if (links.s) this.part(group, new THREE.BoxGeometry(0.06, 0.004, 0.46), LINE_COLOR, 0, LINE_Y, 0.25)
    if (links.w) this.part(group, new THREE.BoxGeometry(0.46, 0.004, 0.06), LINE_COLOR, -0.25, LINE_Y, 0)
    if (links.e) this.part(group, new THREE.BoxGeometry(0.46, 0.004, 0.06), LINE_COLOR, 0.25, LINE_Y, 0)
  }

  // Free the shared materials (shapes are freed per building with disposeGroup)
  dispose(): void {
    this.materials.forEach((material) => material.dispose())
    this.materials.clear()
  }
}
