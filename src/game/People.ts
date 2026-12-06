import * as THREE from 'three'
import { GRID_CELLS, GridData, cellToWorld } from './Grid'
import { blendLane, directionBetween, nextRoadCell, rightOf, visitableNeighbour } from './roadNetwork'
import type { Cell, Vec2, VisitKind } from './roadNetwork'

export const MAX_PEOPLE = 30 // keeps phones fast

// How many people walk around: one for every 2 residents, up to the maximum
export function targetPeople(population: number): number {
  return Math.min(MAX_PEOPLE, Math.floor(population / 2))
}

const SPEED = 0.7 // tiles per second
const RECONCILE_EVERY = 0.5 // seconds between checks that the crowd matches the city
const SIDEWALK_OFFSET = 0.4 // distance from the road's center line to the sidewalk
const SIDEWALK_Y = 0.05 // top of a sidewalk
const VISIT_CHANCE = 0.3 // chance to visit a building next to the road tile just reached
const DOOR_REACH = 0.6 // how far toward a building's center a person goes before entering
const SHIRT_COLORS = [0xe74c3c, 0x3498db, 0xf1c40f, 0x9b59b6, 0x2ecc71, 0xe67e22]
const SKIN_COLORS = [0xf1c27d, 0xe0ac69, 0xc68642, 0x8d5524, 0xffdbac]

// A visit to a building next to the road
interface Visit {
  target: Cell // the building's cell
  kind: VisitKind
  stage: 'going' | 'inside' | 'returning'
  progress: number // 0 = on the road tile, 1 = at the building's center
  timer: number // seconds left inside
}

interface Walker {
  group: THREE.Group
  from: Cell // the road tile it is leaving
  to: Cell // the road tile it is walking to
  previous: Cell | null // where it came from (so it does not turn back)
  progress: number // 0 to 1 between `from` and `to`
  side: 1 | -1 // which sidewalk: 1 = right-hand side, -1 = left-hand side
  lastDir: Vec2 // direction of the last segment (for smooth turns)
  phase: number // for the walking bounce
  visit: Visit | null // set while visiting a building
}

// Small people who walk on the sidewalks and pop into buildings.
export class People {
  private scene: THREE.Scene
  private grid: GridData
  private walkers: Walker[] = []
  private target = 0
  private sinceCheck = 0

  // Shared by every person (cheaper than one copy each)
  private bodyGeometry = new THREE.CapsuleGeometry(0.045, 0.14, 4, 8)
  private headGeometry = new THREE.SphereGeometry(0.05, 12, 8)
  private shirts = SHIRT_COLORS.map((color) => new THREE.MeshStandardMaterial({ color }))
  private skins = SKIN_COLORS.map((color) => new THREE.MeshStandardMaterial({ color }))

  constructor(scene: THREE.Scene, grid: GridData) {
    this.scene = scene
    this.grid = grid
  }

  private isRoad = (col: number, row: number): boolean => this.grid.get(col, row) === 'road'
  private kindAt = (col: number, row: number): string | null => this.grid.get(col, row)

  // How many people we would like (the city's size decides)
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
    for (const walker of this.walkers) {
      if (walker.visit) this.moveVisit(walker, walker.visit, dt)
      else this.move(walker, dt)
    }
  }

  // Make the crowd match the city: remove people whose road is gone,
  // then add or remove people until we have the wanted number.
  private reconcile() {
    this.walkers = this.walkers.filter((walker) => {
      const onRoad =
        this.isRoad(walker.from.col, walker.from.row) &&
        this.isRoad(walker.to.col, walker.to.row)
      if (!onRoad) this.remove(walker)
      return onRoad
    })

    const roads = this.findRoads()
    const wanted = roads.length === 0 ? 0 : this.target
    while (this.walkers.length > wanted) this.remove(this.walkers.pop()!)
    while (this.walkers.length < wanted) this.spawn(roads)
  }

  private findRoads(): Cell[] {
    const roads: Cell[] = []
    for (let col = 0; col < GRID_CELLS; col++) {
      for (let row = 0; row < GRID_CELLS; row++) {
        if (this.isRoad(col, row)) roads.push({ col, row })
      }
    }
    return roads
  }

  private spawn(roads: Cell[]) {
    const start = roads[Math.floor(Math.random() * roads.length)]
    const to = nextRoadCell(start, null, this.isRoad, Math.random) ?? start
    const standing = to.col === start.col && to.row === start.row

    // a person = a body and a head
    const group = new THREE.Group()
    const shirt = this.shirts[Math.floor(Math.random() * this.shirts.length)]
    const skin = this.skins[Math.floor(Math.random() * this.skins.length)]
    const body = new THREE.Mesh(this.bodyGeometry, shirt)
    body.position.y = 0.115
    const head = new THREE.Mesh(this.headGeometry, skin)
    head.position.y = 0.27
    group.add(body, head)
    this.scene.add(group)

    this.walkers.push({
      group,
      from: start,
      to,
      previous: null,
      progress: Math.random(),
      side: Math.random() < 0.5 ? 1 : -1,
      lastDir: standing ? { x: 0, z: 1 } : directionBetween(start, to),
      phase: Math.random() * Math.PI * 2,
      visit: null,
    })
  }

  private remove(walker: Walker) {
    this.scene.remove(walker.group)
  }

  // ---------- walking along the road ----------
  private move(walker: Walker, dt: number) {
    const standing = walker.to.col === walker.from.col && walker.to.row === walker.from.row

    if (standing) {
      // alone on a lonely tile: set off if a road was built next to it
      const next = nextRoadCell(walker.from, null, this.isRoad, Math.random)
      if (next) {
        walker.to = next
        walker.progress = 0
      }
    } else {
      walker.progress += SPEED * dt
      walker.phase += dt * 10
      while (walker.progress >= 1) {
        walker.progress -= 1
        walker.lastDir = directionBetween(walker.from, walker.to)
        walker.previous = walker.from
        walker.from = walker.to

        // Arrived at a tile: maybe pop into a building next to it
        if (this.tryStartVisit(walker)) return

        const next = nextRoadCell(walker.from, walker.previous, this.isRoad, Math.random)
        walker.to = next ?? walker.from
        if (!next) {
          walker.progress = 0
          break
        }
      }
    }

    // place the person on their sidewalk, between the two tile centers
    const a = cellToWorld(walker.from.col, walker.from.row)
    const b = cellToWorld(walker.to.col, walker.to.row)
    const moving = walker.to.col !== walker.from.col || walker.to.row !== walker.from.row
    const dir = moving ? directionBetween(walker.from, walker.to) : walker.lastDir
    const { side, heading } = blendLane(walker.lastDir, dir, moving ? walker.progress : 1)
    const t = walker.progress

    walker.group.position.set(
      a.x + (b.x - a.x) * t + side.x * walker.side * SIDEWALK_OFFSET,
      SIDEWALK_Y + Math.abs(Math.sin(walker.phase)) * 0.015, // small bounce
      a.z + (b.z - a.z) * t + side.z * walker.side * SIDEWALK_OFFSET,
    )
    walker.group.rotation.y = Math.atan2(heading.x, heading.z)
  }

  // ---------- visiting a building ----------
  private tryStartVisit(walker: Walker): boolean {
    if (Math.random() >= VISIT_CHANCE) return false
    const choice = visitableNeighbour(walker.from, this.kindAt, Math.random)
    if (!choice) return false

    walker.to = walker.from // stay on this road tile while visiting
    walker.progress = 0
    walker.visit = {
      target: choice.cell,
      kind: choice.kind,
      stage: 'going',
      progress: 0,
      timer: 0,
    }
    return true
  }

  private moveVisit(walker: Walker, visit: Visit, dt: number) {
    // The building was demolished (or replaced) while we were heading there
    if (this.grid.get(visit.target.col, visit.target.row) !== visit.kind) {
      this.endVisit(walker)
      return
    }

    // Houses and shops hide the person; in a park they stay in view
    const reach = visit.kind === 'park' ? 1 : DOOR_REACH
    const walking = visit.stage !== 'inside'

    if (visit.stage === 'going') {
      visit.progress += SPEED * dt
      if (visit.progress >= reach) {
        visit.progress = reach
        visit.stage = 'inside'
        visit.timer = 3 + Math.random() * 5
        if (visit.kind !== 'park') walker.group.visible = false
      }
    } else if (visit.stage === 'inside') {
      visit.timer -= dt
      if (visit.timer <= 0) {
        walker.group.visible = true
        visit.stage = 'returning'
      }
    } else {
      visit.progress -= SPEED * dt
      if (visit.progress <= 0) {
        this.endVisit(walker)
        return
      }
    }

    if (walking) walker.phase += dt * 10

    // Start on the sidewalk, and leave it behind while heading for the building
    const a = cellToWorld(walker.from.col, walker.from.row)
    const b = cellToWorld(visit.target.col, visit.target.row)
    const t = visit.progress
    const fade = 1 - Math.min(1, visit.progress / reach)
    const lane = rightOf(walker.lastDir)
    walker.group.position.set(
      a.x + (b.x - a.x) * t + lane.x * walker.side * SIDEWALK_OFFSET * fade,
      SIDEWALK_Y + (walking ? Math.abs(Math.sin(walker.phase)) * 0.015 : 0),
      a.z + (b.z - a.z) * t + lane.z * walker.side * SIDEWALK_OFFSET * fade,
    )
    // face the building when going in, and the road when coming out
    const dx = visit.stage === 'returning' ? a.x - b.x : b.x - a.x
    const dz = visit.stage === 'returning' ? a.z - b.z : b.z - a.z
    walker.group.rotation.y = Math.atan2(dx, dz)
  }

  // Back on the road: show the person and walk on
  private endVisit(walker: Walker) {
    walker.group.visible = true
    walker.visit = null
    walker.previous = null
    walker.progress = 0
    walker.to = nextRoadCell(walker.from, null, this.isRoad, Math.random) ?? walker.from
  }

  dispose() {
    for (const walker of this.walkers) this.remove(walker)
    this.walkers = []
    this.bodyGeometry.dispose()
    this.headGeometry.dispose()
    this.shirts.forEach((material) => material.dispose())
    this.skins.forEach((material) => material.dispose())
  }
}
