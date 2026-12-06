import * as THREE from 'three'
import { GridData } from './Grid'
import type { CellHover } from './CellHover'
import { DEFAULT_BUILDING_TYPE, getBuildingType } from './buildingTypes'
import type { ToolId } from './buildingTypes'
import { clearSavedCity, loadCity, saveCity } from './CityStorage'
import type { BuildingRecord } from './CityStorage'
import { computeStats } from './cityStats'
import type { CityStats } from './cityStats'
import type { Economy } from './Economy'
import { BuildingFactory, disposeGroup } from './BuildingFactory'
import { roadLinks } from './roadNetwork'
import type { Animator } from './Animator'

const CLICK_MAX_MOVE = 5 // pixels: more movement than this counts as a drag

// Places buildings, and keeps the saved city in sync.
// Two lists describe the city (records[i] and buildings[i] are the same building):
//   records   = the DATA (what is where)    -> saved to LocalStorage
//   buildings = the 3D MODELS (what we see) -> rebuilt from records on load
export class BuildingPlacer {
  private scene: THREE.Scene
  private canvas: HTMLElement
  private cellHover: CellHover
  private grid: GridData
  private records: BuildingRecord[] = []
  private buildings: THREE.Group[] = []
  private factory = new BuildingFactory()
  private selectedTool: ToolId = DEFAULT_BUILDING_TYPE
  private onStatsChange: (stats: CityStats) => void
  private economy: Economy
  private animator: Animator

  // Click detection state
  private activePointers = new Set<number>() // fingers / buttons currently down
  private clickValid = false // could the current gesture still be a plain click?
  private downX = 0
  private downY = 0

  constructor(
    scene: THREE.Scene,
    canvas: HTMLElement,
    cellHover: CellHover,
    grid: GridData,
    onStatsChange: (stats: CityStats) => void,
    economy: Economy,
    animator: Animator,
  ) {
    this.scene = scene
    this.canvas = canvas
    this.cellHover = cellHover
    this.grid = grid
    this.onStatsChange = onStatsChange
    this.economy = economy
    this.animator = animator

    // Let the hover/pick code see our buildings, so a tap on a building
    // resolves to that building's cell
    cellHover.setObstacleSource(() => this.buildings)

    // Rebuild the saved city. Fill the grid first, so every road can see
    // its neighbours when its model is built.
    const saved = loadCity()
    for (const record of saved) this.grid.set(record.col, record.row, record.type)
    for (const record of saved) this.addBuilding(record)
    this.notifyStats() // tell the UI about the loaded city

    canvas.addEventListener('pointerdown', this.onPointerDown)
    canvas.addEventListener('pointerup', this.onPointerUp)
    canvas.addEventListener('pointercancel', this.onPointerCancel)
  }

  // Called from outside (the React toolbar) to change what a tap does
  setSelectedTool(tool: ToolId) {
    this.selectedTool = tool
  }

  // Remove the building in one cell (does nothing if the cell is empty)
  private demolish(col: number, row: number) {
    const index = this.records.findIndex((r) => r.col === col && r.row === row)
    if (index === -1) return

    // The building is gone from the city right away (records, grid, picking),
    // but its model shrinks away first and is freed when that finishes.
    const group = this.buildings[index]
    this.animator.shrinkOut(group, () => {
      group.removeFromParent()
      disposeGroup(group)
    })

    this.buildings.splice(index, 1)
    this.records.splice(index, 1)
    this.grid.set(col, row, null)
    this.refreshNeighbours(col, row) // neighbours may lose a road link
    saveCity(this.records)
    this.notifyStats()
  }

  // Remove every building and the saved city
  clear() {
    for (const record of this.records) {
      this.grid.set(record.col, record.row, null)
    }
    this.removeModels()
    this.records = []
    clearSavedCity()
    this.notifyStats()
  }

  // Compute fresh stats from the records and hand them to the UI
  private notifyStats() {
    this.onStatsChange(computeStats(this.records))
  }

  private onPointerDown = (event: PointerEvent) => {
    // A mouse is always one pointer; reset in case a release was missed
    if (event.pointerType === 'mouse') this.activePointers.clear()
    this.activePointers.add(event.pointerId)

    if (this.activePointers.size > 1) {
      this.clickValid = false // second finger: pinch / pan, never a click
      return
    }

    // Only a plain left click or a single-finger tap can place a building.
    // Ctrl+click is the Mac way to pan, so it is excluded.
    this.clickValid = event.isPrimary && event.button === 0 && !event.ctrlKey
    this.downX = event.clientX
    this.downY = event.clientY
  }

  private onPointerUp = (event: PointerEvent) => {
    this.activePointers.delete(event.pointerId)
    const wasValid = this.clickValid
    this.clickValid = false
    if (!wasValid || !event.isPrimary || event.ctrlKey) return

    const moved = Math.hypot(event.clientX - this.downX, event.clientY - this.downY)
    if (moved > CLICK_MAX_MOVE) return // it was a drag

    const cell = this.cellHover.pickCell(event)
    if (!cell) return

    const tool = this.selectedTool
    if (tool === 'demolish') {
      this.demolish(cell.col, cell.row)
      return
    }

    if (this.grid.get(cell.col, cell.row) !== null) return // cell is taken

    const type = getBuildingType(tool)
    if (!this.economy.spend(type.cost)) return // not enough money

    const height = type.minHeight + Math.random() * (type.maxHeight - type.minHeight)
    this.addBuilding({ col: cell.col, row: cell.row, type: type.id, height }, true)
    this.refreshNeighbours(cell.col, cell.row) // neighbours may gain a road link
    saveCity(this.records) // save after every change
    this.notifyStats()
  }

  private onPointerCancel = (event: PointerEvent) => {
    this.activePointers.delete(event.pointerId)
    this.clickValid = false
  }

  // Which sides of a cell continue into another road?
  private linksAt(col: number, row: number) {
    return roadLinks(col, row, (c, r) => this.grid.get(c, r) === 'road')
  }

  // Turn one record into a 3D model (used for new AND loaded buildings)
  // `animate` makes it pop up (new buildings); loaded ones just appear.
  private addBuilding(record: BuildingRecord, animate = false) {
    this.grid.set(record.col, record.row, record.type)
    const group = this.factory.create(record, this.linksAt(record.col, record.row))
    this.scene.add(group)
    if (animate) this.animator.popIn(group)
    this.buildings.push(group)
    this.records.push(record)
  }

  // When something appears or disappears, its four neighbours may look
  // different: roads redraw their center lines, and houses show or hide the
  // "no road" marker. Other buildings do not depend on their neighbours.
  private refreshNeighbours(col: number, row: number) {
    const sides = [
      [0, -1],
      [1, 0],
      [0, 1],
      [-1, 0],
    ]
    for (const [dc, dr] of sides) {
      const kind = this.grid.get(col + dc, row + dr)
      if (kind === 'road' || kind === 'house') this.rebuildAt(col + dc, row + dr)
    }
  }

  // Build the model of the building at a cell again, with fresh neighbour info
  private rebuildAt(col: number, row: number) {
    const index = this.records.findIndex((r) => r.col === col && r.row === row)
    if (index === -1) return

    const old = this.buildings[index]
    this.animator.cancel(old) // it may still be popping up
    old.removeFromParent()
    disposeGroup(old)

    const group = this.factory.create(this.records[index], this.linksAt(col, row))
    this.scene.add(group)
    this.buildings[index] = group
  }

  private removeModels() {
    for (const group of this.buildings) {
      group.removeFromParent()
      disposeGroup(group)
    }
    this.buildings = []
  }

  dispose() {
    this.canvas.removeEventListener('pointerdown', this.onPointerDown)
    this.canvas.removeEventListener('pointerup', this.onPointerUp)
    this.canvas.removeEventListener('pointercancel', this.onPointerCancel)
    this.animator.finishAll() // frees models that were still shrinking away
    this.removeModels()
    this.factory.dispose()
  }
}
