import * as THREE from 'three'
import { createGround } from './Ground'
import { createLights } from './Lights'
import { createCameraControls } from './CameraControls'
import { createGridLines, cellToWorld, GridData } from './Grid'
import type { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'

export class Engine {
  private renderer: THREE.WebGLRenderer
  private scene: THREE.Scene
  private camera: THREE.PerspectiveCamera
  private cube: THREE.Mesh
  private frameId = 0
  private container: HTMLElement
  private resizeObserver: ResizeObserver
  private controls: OrbitControls

  constructor(container: HTMLElement) {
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
    this.scene.add(createGround())
    this.scene.add(createGridLines())
    createLights().forEach((light) => this.scene.add(light))

    // A test cube. It uses a "Standard" material so light affects it.
    this.cube = new THREE.Mesh(
      new THREE.BoxGeometry(1, 1, 1),
      new THREE.MeshStandardMaterial({ color: 0xe0b040 }),
    )
    // Place the cube in the middle of grid cell (10, 10) and record it
    const gridData = new GridData()
    gridData.set(10, 10, 'test-cube')
    const pos = cellToWorld(10, 10)
    this.cube.position.set(pos.x, 0.5, pos.z) // y = 0.5: sit on the ground
    this.cube.castShadow = true
    this.scene.add(this.cube)

    // 5. Keep the view correct when the container changes size
    this.resizeObserver = new ResizeObserver(() => this.handleResize())
    this.resizeObserver.observe(container)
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
      this.cube.rotation.y += 0.01
      this.controls.update() // needed for smooth damping
      this.renderer.render(this.scene, this.camera)
    }
    loop()
  }

  // Stop the loop and remove the canvas (cleanup)
  dispose() {
    cancelAnimationFrame(this.frameId)
    this.resizeObserver.disconnect()
    this.controls.dispose()
    this.renderer.dispose()
    this.container.removeChild(this.renderer.domElement)
  }
}
