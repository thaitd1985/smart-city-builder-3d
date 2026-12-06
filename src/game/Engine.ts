import * as THREE from 'three'
import { createGround } from './Ground'
import { createLights } from './Lights'
import { createCameraControls } from './CameraControls'
import { createGridLines, GridData } from './Grid'
import { CellHover } from './CellHover'
import { BuildingPlacer } from './BuildingPlacer'
import type { ToolId } from './buildingTypes'
import type { CityStats } from './cityStats'
import type { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'

export class Engine {
  private renderer: THREE.WebGLRenderer
  private scene: THREE.Scene
  private camera: THREE.PerspectiveCamera
  private frameId = 0
  private container: HTMLElement
  private resizeObserver: ResizeObserver
  private controls: OrbitControls
  private gridData = new GridData()
  private cellHover: CellHover
  private placer: BuildingPlacer

  constructor(container: HTMLElement, onStatsChange: (stats: CityStats) => void) {
    this.container = container

    // 1. Scene: the world that holds every object
    this.scene = new THREE.Scene()
    this.scene.background = new THREE.Color(0x87ceeb) // sky blue

    // 2. Camera: our viewpoint into the world
    this.camera = new THREE.PerspectiveCamera(
      60,
      container.clientWidth / container.clientHeight,
      0.1,
      1000,
    )
    this.camera.position.set(10, 10, 14)
    this.camera.lookAt(0, 0, 0)

    // 3. Renderer: draws the scene onto a <canvas>
    this.renderer = new THREE.WebGLRenderer({ antialias: true })
    this.renderer.setSize(container.clientWidth, container.clientHeight)
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    this.renderer.shadowMap.enabled = true // turn shadows on
    container.appendChild(this.renderer.domElement)

    // Mouse/touch controls for the camera
    this.controls = createCameraControls(this.camera, this.renderer.domElement)

    // 4. World contents
    const ground = createGround()
    this.scene.add(ground)
    this.scene.add(createGridLines())
    this.cellHover = new CellHover(
      this.scene,
      this.camera,
      this.renderer.domElement,
      ground,
      this.gridData,
    )
    this.placer = new BuildingPlacer(
      this.scene,
      this.renderer.domElement,
      this.cellHover,
      this.gridData,
      onStatsChange,
    )
    createLights().forEach((light) => this.scene.add(light))

    // 5. Keep the view correct when the container changes size
    this.resizeObserver = new ResizeObserver(() => this.handleResize())
    this.resizeObserver.observe(container)
  }

  // The public "remote control" the React UI uses to talk to the game
  setTool(tool: ToolId) {
    this.placer.setSelectedTool(tool)
    this.cellHover.setColor(tool === 'demolish' ? 0xff4444 : 0xffff66)
  }

  // Remove all buildings and the saved city
  clearCity() {
    this.placer.clear()
  }

  private handleResize() {
    const width = this.container.clientWidth
    const height = this.container.clientHeight
    if (width === 0 || height === 0) return
    this.camera.aspect = width / height
    this.camera.updateProjectionMatrix() // apply the new aspect ratio
    this.renderer.setSize(width, height)
  }

  // Start the render loop: runs about 60 times per second
  start() {
    const loop = () => {
      this.frameId = requestAnimationFrame(loop)
      this.controls.update() // needed for smooth damping
      this.renderer.render(this.scene, this.camera)
    }
    loop()
  }

  // Stop the loop and remove the canvas (cleanup)
  dispose() {
    cancelAnimationFrame(this.frameId)
    this.resizeObserver.disconnect()
    this.placer.dispose()
    this.cellHover.dispose()
    this.controls.dispose()
    this.renderer.dispose()
    this.container.removeChild(this.renderer.domElement)
  }
}
