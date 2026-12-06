import * as THREE from 'three'
import { CELL_SIZE, cellToWorld, worldToCell, GridData } from './Grid'

// Highlights the grid cell under the pointer (mouse hover, or the last touch).
export class CellHover {
  private raycaster = new THREE.Raycaster()
  private pointer = new THREE.Vector2()
  private highlight: THREE.Mesh
  private camera: THREE.PerspectiveCamera
  private canvas: HTMLElement
  private ground: THREE.Object3D
  private grid: GridData
  private getObstacles: () => THREE.Object3D[] = () => []

  constructor(
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
    canvas: HTMLElement,
    ground: THREE.Object3D,
    grid: GridData,
  ) {
    this.camera = camera
    this.canvas = canvas
    this.ground = ground
    this.grid = grid

    // A flat square the size of one cell
    this.highlight = new THREE.Mesh(
      new THREE.PlaneGeometry(CELL_SIZE, CELL_SIZE),
      new THREE.MeshBasicMaterial({
        color: 0xffff66,
        transparent: true,
        opacity: 0.5,
        depthWrite: false,
      }),
    )
    this.highlight.rotation.x = -Math.PI / 2 // lie flat
    this.highlight.position.y = 0.12 // above ground, grid lines, roads and lawns
    this.highlight.visible = false
    scene.add(this.highlight)

    canvas.addEventListener('pointerdown', this.onPointerEvent)
    canvas.addEventListener('pointermove', this.onPointerEvent)
    canvas.addEventListener('pointerleave', this.onPointerLeave)
  }

  // Change the highlight color (e.g. red while demolishing)
  setColor(color: number) {
    ;(this.highlight.material as THREE.MeshBasicMaterial).color.setHex(color)
  }

  // Objects (buildings) that a ray can hit in front of the ground.
  setObstacleSource(getObstacles: () => THREE.Object3D[]) {
    this.getObstacles = getObstacles
  }

  // Which grid cell is under this pointer event? (null if none)
  // Other classes can call this too, e.g. to place a building on click.
  pickCell(event: PointerEvent): { col: number; row: number } | null {
    // 1. Mouse position in pixels -> "normalized" coordinates (-1 to +1)
    const rect = this.canvas.getBoundingClientRect()
    this.pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1
    this.pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1

    // 2. Shoot an invisible ray from the camera through the mouse position.
    //    Buildings are tested too, so pointing at a building's side picks the
    //    building's own cell, not the ground cell behind it.
    this.raycaster.setFromCamera(this.pointer, this.camera)
    //    `true` makes it look inside groups too (a building is many shapes).
    const hits = this.raycaster.intersectObjects([this.ground, ...this.getObstacles()], true)
    if (hits.length === 0) return null

    // 3. The first thing hit decides the cell
    const first = hits[0]
    if (first.object === this.ground) {
      const { col, row } = worldToCell(first.point.x, first.point.z)
      return this.grid.isInside(col, row) ? { col, row } : null
    }

    // A piece of a building: walk up to the group that knows its cell
    let node: THREE.Object3D | null = first.object
    while (node && !node.userData.cell) node = node.parent
    return node ? (node.userData.cell as { col: number; row: number }) : null
  }

  private onPointerEvent = (event: PointerEvent) => {
    const cell = this.pickCell(event)
    if (!cell) {
      this.highlight.visible = false
      return
    }

    // Move the highlight to the center of that cell
    const center = cellToWorld(cell.col, cell.row)
    this.highlight.position.x = center.x
    this.highlight.position.z = center.z
    this.highlight.visible = true
  }

  private onPointerLeave = (event: PointerEvent) => {
    // On touch screens the finger always "leaves" on lift: keep the marker then
    if (event.pointerType === 'mouse') this.highlight.visible = false
  }

  dispose() {
    this.canvas.removeEventListener('pointerdown', this.onPointerEvent)
    this.canvas.removeEventListener('pointermove', this.onPointerEvent)
    this.canvas.removeEventListener('pointerleave', this.onPointerLeave)
    this.highlight.removeFromParent()
    this.highlight.geometry.dispose()
    ;(this.highlight.material as THREE.Material).dispose()
  }
}
