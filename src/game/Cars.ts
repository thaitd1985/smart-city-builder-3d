import * as THREE from 'three'
import { GRID_CELLS, GridData, cellToWorld } from './Grid'
import { directionBetween, lanePath, nextRoadCell, pathLength } from './roadNetwork'
import type { Cell, Vec2 } from './roadNetwork'
import type { TrafficLights } from './TrafficLights'

export const MAX_CARS = 12 // keeps phones fast

// How many cars drive around: one for every 4 residents (one per house)
export function targetCars(population: number): number {
  return Math.min(MAX_CARS, Math.floor(population / 4))
}

const CAR_SPEED = 1.4 // tiles per second
const ACCELERATION = 3 // tiles per second, every second
const BRAKING = 6
const LANE = 0.2 // distance from the road's center line (right-hand traffic)
const ROAD_Y = 0.03 // top of a road tile
const RECONCILE_EVERY = 0.5 // seconds between checks that the traffic matches the city
const SLOW_FROM = 0.7 // a car starts watching the light this far along its tile
const STOP_AT = 0.93 // and stops here at the latest, before the junction
const FOLLOW_GAP = 0.5 // a car stops if another car is closer than this, right ahead
const LANE_TOLERANCE = 0.14 // how far to the side still counts as "right ahead"
const BODY_COLORS = [0xd9534f, 0x4a90d9, 0xf0c040, 0xf5f5f5, 0x4caf50, 0x8e5bd4, 0x333840]

type Part = {
  size: [number, number, number] // width, height, length
  pos: [number, number, number] // x, y, z of its center
  mat: 'body' | 'glass' | 'trim' | 'light'
}

// A car model is a list of boxes, plus where its wheels and headlights go.
// The front of every car points along +z.
interface CarModel {
  name: string
  weight: number // how common it is
  width: number
  length: number
  wheelZ: number // wheels sit at +wheelZ and -wheelZ
  lightY: number
  yellow?: boolean // painted taxi yellow instead of a random colour
  parts: Part[]
}

const CAR_MODELS: CarModel[] = [
  {
    name: 'sedan',
    weight: 3,
    width: 0.16,
    length: 0.36,
    wheelZ: 0.12,
    lightY: 0.1,
    parts: [
      { size: [0.16, 0.07, 0.36], pos: [0, 0.085, 0], mat: 'body' },
      { size: [0.13, 0.065, 0.18], pos: [0, 0.1525, -0.02], mat: 'glass' },
    ],
  },
  {
    name: 'hatchback',
    weight: 2,
    width: 0.16,
    length: 0.3,
    wheelZ: 0.1,
    lightY: 0.1,
    parts: [
      { size: [0.16, 0.075, 0.3], pos: [0, 0.0875, 0], mat: 'body' },
      { size: [0.14, 0.08, 0.2], pos: [0, 0.165, -0.04], mat: 'glass' },
    ],
  },
  {
    name: 'suv',
    weight: 2,
    width: 0.18,
    length: 0.38,
    wheelZ: 0.125,
    lightY: 0.11,
    parts: [
      { size: [0.18, 0.09, 0.38], pos: [0, 0.09, 0], mat: 'body' },
      { size: [0.16, 0.08, 0.26], pos: [0, 0.175, -0.03], mat: 'glass' },
    ],
  },
  {
    name: 'pickup',
    weight: 1,
    width: 0.17,
    length: 0.4,
    wheelZ: 0.13,
    lightY: 0.09,
    parts: [
      { size: [0.17, 0.06, 0.4], pos: [0, 0.08, 0], mat: 'body' },
      { size: [0.15, 0.07, 0.14], pos: [0, 0.145, 0.08], mat: 'body' }, // cab
      { size: [0.152, 0.04, 0.1], pos: [0, 0.155, 0.08], mat: 'glass' }, // cab windows
      { size: [0.01, 0.04, 0.2], pos: [-0.08, 0.13, -0.095], mat: 'trim' }, // bed walls
      { size: [0.01, 0.04, 0.2], pos: [0.08, 0.13, -0.095], mat: 'trim' },
      { size: [0.15, 0.04, 0.01], pos: [0, 0.13, -0.195], mat: 'trim' },
    ],
  },
  {
    name: 'van',
    weight: 1,
    width: 0.18,
    length: 0.38,
    wheelZ: 0.125,
    lightY: 0.09,
    parts: [
      { size: [0.18, 0.14, 0.38], pos: [0, 0.11, 0], mat: 'body' },
      { size: [0.17, 0.05, 0.01], pos: [0, 0.15, 0.192], mat: 'glass' }, // windscreen
      { size: [0.182, 0.04, 0.08], pos: [0, 0.15, 0.12], mat: 'glass' }, // cab side windows
    ],
  },
  {
    name: 'taxi',
    weight: 1,
    width: 0.16,
    length: 0.36,
    wheelZ: 0.12,
    lightY: 0.1,
    yellow: true,
    parts: [
      { size: [0.16, 0.07, 0.36], pos: [0, 0.085, 0], mat: 'body' },
      { size: [0.13, 0.065, 0.18], pos: [0, 0.1525, -0.02], mat: 'glass' },
      { size: [0.06, 0.03, 0.04], pos: [0, 0.2, -0.02], mat: 'light' }, // roof sign
    ],
  },
]

// each model appears in this list `weight` times, so a random pick is weighted
const MODEL_LOTTERY = CAR_MODELS.flatMap((model) => Array<CarModel>(model.weight).fill(model))

interface Car {
  group: THREE.Group
  from: Cell // the road tile it is leaving
  to: Cell // the road tile it is driving to
  previous: Cell | null // where it came from (so it does not turn back)
  progress: number // 0 to 1 across the tile it is on (`from`)
  lastDir: Vec2 // the direction it entered its tile in
  speed: number // current speed, in tiles per second
  // where it is now, remembered so other cars can check for a car in front
  x: number
  z: number
  headingX: number
  headingZ: number
}

// Cars that drive along the roads, keeping right and queueing up.
export class Cars {
  private scene: THREE.Scene
  private grid: GridData
  private lights: TrafficLights
  private cars: Car[] = []
  private target = 0
  private sinceCheck = 0

  // Shapes and materials shared by every car (cheaper than one copy each)
  private geometries = new Map<string, THREE.BoxGeometry>()
  private wheelGeometry = new THREE.CylinderGeometry(0.04, 0.04, 0.03, 10)
  private lightGeometry = new THREE.BoxGeometry(0.045, 0.025, 0.01)
  private bodyMaterials = BODY_COLORS.map((color) => new THREE.MeshStandardMaterial({ color }))
  private taxiMaterial = new THREE.MeshStandardMaterial({ color: 0xf2c200 })
  private glassMaterial = new THREE.MeshStandardMaterial({ color: 0xbfe3f5 })
  private trimMaterial = new THREE.MeshStandardMaterial({ color: 0x3a3d44 })
  private wheelMaterial = new THREE.MeshStandardMaterial({ color: 0x1c1c1e })
  private lightMaterial = new THREE.MeshStandardMaterial({
    color: 0xfff3b0,
    emissive: 0xffe58a,
    emissiveIntensity: 0.6,
  })

  constructor(scene: THREE.Scene, grid: GridData, lights: TrafficLights) {
    this.scene = scene
    this.grid = grid
    this.lights = lights
  }

  private isRoad = (col: number, row: number): boolean => this.grid.get(col, row) === 'road'

  setTarget(count: number) {
    this.target = count
    this.reconcile()
  }

  // Call once per frame. `dt` is the time since the last frame, in seconds.
  update(dt: number) {
    this.sinceCheck += dt
    if (this.sinceCheck >= RECONCILE_EVERY) {
      this.sinceCheck = 0
      this.reconcile()
    }

    // First decide who has to wait (using where everyone was last frame)...
    const blocked = this.cars.map((car) => this.isBlocked(car))
    const stopped = this.cars.map((car) => this.mustStopForLight(car))
    // ...then move everybody
    this.cars.forEach((car, i) => this.move(car, dt, blocked[i], stopped[i]))
  }

  // Is the car about to enter a junction on a light that is not green?
  // (Cars already inside a junction carry on, so a junction never jams itself.)
  private mustStopForLight(car: Car): boolean {
    if (car.progress < SLOW_FROM) return false
    if (car.to.col === car.from.col && car.to.row === car.from.row) return false
    if (this.lights.isJunctionAt(car.from)) return false
    const light = this.lights.lightFor(car.to, directionBetween(car.from, car.to))
    return light !== null && light !== 'green'
  }

  // Is there another car close ahead of this one, in the same lane, going the same way?
  private isBlocked(car: Car): boolean {
    for (const other of this.cars) {
      if (other === car) continue
      const dx = other.x - car.x
      const dz = other.z - car.z
      const distance = Math.hypot(dx, dz)
      if (distance < 1e-6 || distance > FOLLOW_GAP) continue

      const ahead = (dx * car.headingX + dz * car.headingZ) / distance > 0.6
      const sameWay = car.headingX * other.headingX + car.headingZ * other.headingZ > 0.5
      const sideways = Math.abs(dx * -car.headingZ + dz * car.headingX)
      if (ahead && sameWay && sideways < LANE_TOLERANCE) return true
    }
    return false
  }

  // Remove cars whose road is gone, then add or remove cars to match the target
  private reconcile() {
    this.cars = this.cars.filter((car) => {
      const onRoad = this.isRoad(car.from.col, car.from.row) && this.isRoad(car.to.col, car.to.row)
      if (!onRoad) this.remove(car)
      return onRoad
    })

    // A car needs a road that leads somewhere
    const roads = this.findDrivableRoads()
    const wanted = roads.length === 0 ? 0 : this.target
    while (this.cars.length > wanted) this.remove(this.cars.pop()!)
    while (this.cars.length < wanted) this.spawn(roads)
  }

  private findDrivableRoads(): Cell[] {
    const roads: Cell[] = []
    for (let col = 0; col < GRID_CELLS; col++) {
      for (let row = 0; row < GRID_CELLS; row++) {
        if (this.isRoad(col, row) && nextRoadCell({ col, row }, null, this.isRoad, () => 0)) {
          roads.push({ col, row })
        }
      }
    }
    return roads
  }

  private spawn(roads: Cell[]) {
    const start = roads[Math.floor(Math.random() * roads.length)]
    const to = nextRoadCell(start, null, this.isRoad, Math.random) ?? start

    const car: Car = {
      group: this.createModel(),
      from: start,
      to,
      previous: null,
      progress: Math.random() * 0.9,
      lastDir: directionBetween(start, to),
      speed: 0,
      x: 0,
      z: 0,
      headingX: 0,
      headingZ: 1,
    }
    this.scene.add(car.group)
    this.cars.push(car)
    this.place(car)
  }

  // Boxes of the same size share one geometry
  private boxGeometry(size: [number, number, number]): THREE.BoxGeometry {
    const key = size.join('x')
    let geometry = this.geometries.get(key)
    if (!geometry) {
      geometry = new THREE.BoxGeometry(...size)
      this.geometries.set(key, geometry)
    }
    return geometry
  }

  // Build a random car from one of the models above
  private createModel(): THREE.Group {
    const group = new THREE.Group()
    const model = MODEL_LOTTERY[Math.floor(Math.random() * MODEL_LOTTERY.length)]
    const paint = model.yellow
      ? this.taxiMaterial
      : this.bodyMaterials[Math.floor(Math.random() * this.bodyMaterials.length)]
    const materials = { body: paint, glass: this.glassMaterial, trim: this.trimMaterial, light: this.lightMaterial }

    for (const part of model.parts) {
      const mesh = new THREE.Mesh(this.boxGeometry(part.size), materials[part.mat])
      mesh.position.set(...part.pos)
      group.add(mesh)
    }

    for (const x of [-1, 1]) {
      for (const z of [-1, 1]) {
        const wheel = new THREE.Mesh(this.wheelGeometry, this.wheelMaterial)
        wheel.rotation.z = Math.PI / 2 // lay the cylinder on its side
        wheel.position.set(x * (model.width / 2 - 0.005), 0.04, z * model.wheelZ)
        group.add(wheel)
      }
    }
    for (const x of [-1, 1]) {
      const light = new THREE.Mesh(this.lightGeometry, this.lightMaterial)
      light.position.set(x * model.width * 0.3, model.lightY, model.length / 2 + 0.002)
      group.add(light)
    }

    group.traverse((object) => {
      if (object instanceof THREE.Mesh) object.castShadow = true
    })
    return group
  }

  private remove(car: Car) {
    this.scene.remove(car.group)
  }

  private move(car: Car, dt: number, blocked: boolean, redLight: boolean) {
    // speed up when the road is clear, brake smoothly when blocked
    const wanted = blocked || redLight ? 0 : CAR_SPEED
    const change = wanted > car.speed ? ACCELERATION * dt : -BRAKING * dt
    car.speed = wanted > car.speed ? Math.min(wanted, car.speed + change) : Math.max(wanted, car.speed + change)

    // the path through a corner is longer than a straight one: keep the speed the same
    const before = car.progress
    car.progress += (car.speed * dt) / pathLength(car.lastDir, this.exitOf(car), LANE)
    // never roll over the stop line on a red light, even if braking was too late
    if (redLight) car.progress = Math.min(car.progress, Math.max(before, STOP_AT))
    while (car.progress >= 1) {
      car.progress -= 1
      car.lastDir = this.exitOf(car)
      car.previous = car.from
      car.from = car.to
      const next = nextRoadCell(car.from, car.previous, this.isRoad, Math.random)
      car.to = next ?? car.from
      if (!next) {
        car.progress = 0
        break
      }
    }
    this.place(car)
  }

  // The direction the car leaves its tile in (it keeps going straight if it has nowhere to go)
  private exitOf(car: Car): Vec2 {
    const moving = car.to.col !== car.from.col || car.to.row !== car.from.row
    return moving ? directionBetween(car.from, car.to) : car.lastDir
  }

  // Put the car's model where it belongs on the road.
  // `progress` is how far through the tile it is on (`from`): in at one edge, out at another.
  private place(car: Car) {
    const center = cellToWorld(car.from.col, car.from.row)
    const point = lanePath(car.lastDir, this.exitOf(car), LANE, car.progress)

    car.x = center.x + point.x
    car.z = center.z + point.z
    car.headingX = point.hx
    car.headingZ = point.hz

    car.group.position.set(car.x, ROAD_Y, car.z)
    car.group.rotation.y = Math.atan2(point.hx, point.hz)
  }

  dispose() {
    for (const car of this.cars) this.remove(car)
    this.cars = []
    this.geometries.forEach((geometry) => geometry.dispose())
    this.geometries.clear()
    this.wheelGeometry.dispose()
    this.lightGeometry.dispose()
    this.bodyMaterials.forEach((material) => material.dispose())
    this.taxiMaterial.dispose()
    this.glassMaterial.dispose()
    this.trimMaterial.dispose()
    this.wheelMaterial.dispose()
    this.lightMaterial.dispose()
  }
}
