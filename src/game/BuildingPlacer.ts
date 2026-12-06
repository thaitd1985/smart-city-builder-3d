import * as THREE from 'three'
import { cellToWorld, GridData } from './Grid'
import type { CellHover } from './CellHover'
import {
  BUILDING_TYPES,
  DEFAULT_BUILDING_TYPE,
  getBuildingType,
} from './buildingTypes'
import type { BuildingTypeId, ToolId } from './buildingTypes'
import { clearSavedCity, loadCity, saveCity } from './CityStorage'
import type { BuildingRecord } from './CityStorage'
import { computeStats } from './cityStats'
import type { CityStats } from './cityStats'

const CLICK_MAX_MOVE = 5 // pixels: more movement than this counts as a drag

// Places buildings, and keeps the saved city in sync.
// Two lists describe the city:
//   records   = the DATA (what is where)  -> saved to LocalStorage
//   buildings = the 3D MESHES (what we see) -> rebuilt from records on load
export class BuildingPlacer {
  private scene: THREE.Scene
  private canvas: HTMLElement
  private cellHover: CellHover
  private grid: GridData
  private records: BuildingRecord[] = []
  private buildings: THREE.Mesh[] = []
  private materials = new Map<BuildingTypeId, THREE.MeshStandardMaterial>()
  private selectedTool: ToolId = DEFAULT_BUILDING_TYPE
  private onStatsChange: (stats: CityStats) => void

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
  ) {
    this.scene = scene
    this.canvas = canvas
    this.cellHover = cellHover
    this.grid = grid
    this.onStatsChange = onStatsChange

    // Let the hover/pick code see our buildings, so a tap on a building
    // resolves to that building's cell
    cellHover.setObstacleSource(() => this.buildings)

    // One shared material per building type
    for (const type of BUILDING_TYPES) {
      this.materials.set(type.id, new THREE.MeshStandardMaterial({ color: type.color }))
    }

    // Rebuild the saved city (if any)
    for (const record of loadCity()) {
      this.addBuilding(record)
    }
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
    // records[i] and buildings[i] always describe the same building
    const index = this.records.findIndex((r) => r.col === col && r.row === row)
    if (index === -1) return

    const mesh = this.buildings[index]
    mesh.removeFromParent()
    mesh.geometry.dispose()

    this.buildings.splice(index, 1)
    this.records.splice(index, 1)
    this.grid.set(col, row, null)
    saveCity(this.records)
    this.notifyStats()
  }

  // Remove every building and the saved city
  clear() {
    for (const record of this.records) {
      this.grid.set(record.col, record.row, null)
    }
    this.removeMeshes()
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
    const height = type.minHeight + Math.random() * (type.maxHeight - type.minHeight)

    this.addBuilding({ col: cell.col, row: cell.row, type: type.id, height })
    saveCity(this.records) // save after every change
    this.notifyStats()
  }

  private onPointerCancel = (event: PointerEvent) => {
    this.activePointers.delete(event.pointerId)
    this.clickValid = false
  }

  // Turn one record into a 3D building (used for new AND loaded buildings)
  private addBuilding(record: BuildingRecord) {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.8, record.height, 0.8),
      this.materials.get(record.type),
    )
    const { x, z } = cellToWorld(record.col, record.row)
    mesh.position.set(x, record.height / 2, z) // y = half its height: sits on ground
    mesh.castShadow = true
    mesh.receiveShadow = true

    this.scene.add(mesh)
    this.buildings.push(mesh)
    this.records.push(record)
    this.grid.set(record.col, record.row, record.type)
  }

  private removeMeshes() {
    for (const building of this.buildings) {
      building.removeFromParent()
      building.geometry.dispose()
    }
    this.buildings = []
  }

  dispose() {
    this.canvas.removeEventListener('pointerdown', this.onPointerDown)
    this.canvas.removeEventListener('pointerup', this.onPointerUp)
    this.canvas.removeEventListener('pointercancel', this.onPointerCancel)
    this.removeMeshes()
    this.materials.forEach((material) => material.dispose())
  }
}
