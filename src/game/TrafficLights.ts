import * as THREE from 'three'
import { GRID_CELLS, GridData, cellToWorld } from './Grid'
import { rightOf, roadLinks } from './roadNetwork'
import type { Cell, Vec2 } from './roadNetwork'
import { axisOf, isJunction, junctionOffset, lightAt } from './trafficSignal'
import type { Axis, Light } from './trafficSignal'

const REBUILD_EVERY = 0.5 // seconds between checks that the lights match the roads
const LAMP_ON = 1.4
const LAMP_OFF = 0.05
const SIDES: Vec2[] = [
  { x: 0, z: -1 }, // north
  { x: 1, z: 0 }, // east
  { x: 0, z: 1 }, // south
  { x: -1, z: 0 }, // west
]

type Lamps = Record<Light, THREE.MeshStandardMaterial>

interface Junction {
  cell: Cell
  group: THREE.Group
  lamps: Record<Axis, Lamps> // the bulbs' materials: all poles of one axis change together
}

// Traffic lights on every junction (a road tile where 3 or more roads meet).
// It keeps the clock, draws the lights, and tells cars what colour they face.
export class TrafficLights {
  private scene: THREE.Scene
  private grid: GridData
  private junctions = new Map<string, Junction>()
  private time = 0
  private sinceCheck = REBUILD_EVERY // check straight away

  private poleGeometry = new THREE.BoxGeometry(0.03, 0.3, 0.03)
  private headGeometry = new THREE.BoxGeometry(0.075, 0.17, 0.05)
  private lampGeometry = new THREE.BoxGeometry(0.045, 0.045, 0.01)
  private metalMaterial = new THREE.MeshStandardMaterial({ color: 0x3a3d44 })

  constructor(scene: THREE.Scene, grid: GridData) {
    this.scene = scene
    this.grid = grid
  }

  private isRoad = (col: number, row: number): boolean => this.grid.get(col, row) === 'road'

  isJunctionAt(cell: Cell): boolean {
    return this.junctions.has(`${cell.col},${cell.row}`)
  }

  // The colour a car driving in `dir` sees when it arrives at this tile (null: no lights here).
  lightFor(cell: Cell, dir: Vec2): Light | null {
    if (!this.junctions.has(`${cell.col},${cell.row}`)) return null
    return lightAt(this.time, axisOf(dir), junctionOffset(cell.col, cell.row))
  }

  // Call once per frame. `dt` is the time since the last frame, in seconds.
  update(dt: number) {
    this.time += dt
    this.sinceCheck += dt
    if (this.sinceCheck >= REBUILD_EVERY) {
      this.sinceCheck = 0
      this.sync()
    }
    for (const junction of this.junctions.values()) {
      const offset = junctionOffset(junction.cell.col, junction.cell.row)
      for (const axis of ['ns', 'ew'] as const) {
        const now = lightAt(this.time, axis, offset)
        for (const color of ['red', 'yellow', 'green'] as const) {
          junction.lamps[axis][color].emissiveIntensity = color === now ? LAMP_ON : LAMP_OFF
        }
      }
    }
  }

  // Add lights where a junction appeared, and take them away where it went
  private sync() {
    const wanted = new Map<string, Cell>()
    for (let col = 0; col < GRID_CELLS; col++) {
      for (let row = 0; row < GRID_CELLS; row++) {
        if (this.isRoad(col, row) && isJunction(roadLinks(col, row, this.isRoad))) {
          wanted.set(`${col},${row}`, { col, row })
        }
      }
    }
    for (const [key, junction] of this.junctions) {
      if (!wanted.has(key)) {
        this.removeJunction(junction)
        this.junctions.delete(key)
      } else {
        // an extra road may have joined: rebuild if the number of poles changed
        const poles = this.poleCount(junction.cell)
        if (poles !== junction.group.userData.poles) {
          this.removeJunction(junction)
          this.junctions.set(key, this.buildJunction(junction.cell))
        }
      }
    }
    for (const [key, cell] of wanted) {
      if (!this.junctions.has(key)) this.junctions.set(key, this.buildJunction(cell))
    }
  }

  private poleCount(cell: Cell): number {
    const links = roadLinks(cell.col, cell.row, this.isRoad)
    return [links.n, links.e, links.s, links.w].filter(Boolean).length
  }

  private makeLamps(): Lamps {
    const make = (color: number) =>
      new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: LAMP_OFF })
    return { red: make(0xff3b30), yellow: make(0xffcc00), green: make(0x34c759) }
  }

  private buildJunction(cell: Cell): Junction {
    const group = new THREE.Group()
    const center = cellToWorld(cell.col, cell.row)
    const links = roadLinks(cell.col, cell.row, this.isRoad)
    const lamps: Record<Axis, Lamps> = { ns: this.makeLamps(), ew: this.makeLamps() }
    const linked = [links.n, links.e, links.s, links.w]

    SIDES.forEach((side, i) => {
      if (!linked[i]) return
      // A car coming in from this side drives in the opposite direction...
      const driving = { x: 0 - side.x, z: 0 - side.z }
      const right = rightOf(driving) // ...and the pole stands on its right-hand kerb
      const pole = new THREE.Group()
      pole.position.set(center.x + side.x * 0.4 + right.x * 0.42, 0, center.z + side.z * 0.4 + right.z * 0.42)
      pole.rotation.y = Math.atan2(side.x, side.z) // the lamps face the oncoming car

      const stick = new THREE.Mesh(this.poleGeometry, this.metalMaterial)
      stick.position.y = 0.15
      const head = new THREE.Mesh(this.headGeometry, this.metalMaterial)
      head.position.y = 0.34
      pole.add(stick, head)

      const set = lamps[axisOf(driving)]
      const bulbs: [Light, number][] = [['red', 0.05], ['yellow', 0], ['green', -0.05]]
      for (const [color, y] of bulbs) {
        const bulb = new THREE.Mesh(this.lampGeometry, set[color])
        bulb.position.set(0, 0.34 + y, 0.028)
        pole.add(bulb)
      }
      pole.traverse((object) => {
        if (object instanceof THREE.Mesh) object.castShadow = true
      })
      group.add(pole)
    })

    group.userData.poles = this.poleCount(cell)
    this.scene.add(group)
    return { cell, group, lamps }
  }

  private removeJunction(junction: Junction) {
    this.scene.remove(junction.group)
    for (const axis of ['ns', 'ew'] as const) {
      for (const color of ['red', 'yellow', 'green'] as const) junction.lamps[axis][color].dispose()
    }
  }

  dispose() {
    for (const junction of this.junctions.values()) this.removeJunction(junction)
    this.junctions.clear()
    this.poleGeometry.dispose()
    this.headGeometry.dispose()
    this.lampGeometry.dispose()
    this.metalMaterial.dispose()
  }
}
