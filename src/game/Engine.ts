import * as THREE from 'three'
import { createGround } from './Ground'
import { createLights } from './Lights'
import { createCameraControls } from './CameraControls'
import { createGridLines, GridData } from './Grid'
import { CellHover } from './CellHover'
import { BuildingPlacer } from './BuildingPlacer'
import { Economy, TICK_MS } from './Economy'
import { People, targetPeople } from './People'
import { Animator } from './Animator'
import { Cars, targetCars } from './Cars'
import { TrafficLights } from './TrafficLights'
import { GoalTracker } from './GoalTracker'
import { computeStats } from './cityStats'
import type { CityStats, CityStatus } from './cityStats'
import type { RewardEvent } from './goals'
import type { ToolId } from './buildingTypes'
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
  private economy: Economy
  private goals = new GoalTracker()
  private lastReward: RewardEvent | null = null
  private people: People
  private cars: Cars
  private lights: TrafficLights
  private animator = new Animator()
  private lastStats: CityStats = computeStats([])
  private onStatusChange: (status: CityStatus) => void
  private tickTimer = 0

  constructor(container: HTMLElement, onStatusChange: (status: CityStatus) => void) {
    this.container = container
    this.onStatusChange = onStatusChange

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

    // The economy must exist before the placer, which spends its money
    this.economy = new Economy(() => this.emitStatus())
    this.people = new People(this.scene, this.gridData)
    this.lights = new TrafficLights(this.scene, this.gridData)
    this.cars = new Cars(this.scene, this.gridData, this.lights)
    this.placer = new BuildingPlacer(
      this.scene,
      this.renderer.domElement,
      this.cellHover,
      this.gridData,
      (stats) => {
        this.lastStats = stats
        this.collectRewards()
        this.people.setTarget(targetPeople(stats.population))
        this.cars.setTarget(targetCars(stats.population))
        this.emitStatus()
      },
      this.economy,
      this.animator,
    )
    createLights().forEach((light) => this.scene.add(light))

    // 5. Keep the view correct when the container changes size
    this.resizeObserver = new ResizeObserver(() => this.handleResize())
    this.resizeObserver.observe(container)
  }

  // Send the UI the latest city stats together with the money
  private emitStatus() {
    this.onStatusChange({
      ...this.lastStats,
      money: this.economy.balance,
      goal: this.goals.status(this.lastStats),
      reward: this.lastReward,
    })
  }

  // Pay for every goal the city has just reached
  private collectRewards() {
    for (const goal of this.goals.check(this.lastStats)) {
      this.lastReward = { id: (this.lastReward?.id ?? 0) + 1, title: goal.title, reward: goal.reward }
      this.economy.earn(goal.reward)
    }
  }

  // The public "remote control" the React UI uses to talk to the game
  setTool(tool: ToolId) {
    this.placer.setSelectedTool(tool)
    this.cellHover.setColor(tool === 'demolish' ? 0xff4444 : 0xffff66)
  }

  // Remove all buildings and the saved city, and start the money over
  clearCity() {
    this.placer.clear()
    this.economy.reset()
    this.goals.reset()
    this.lastReward = null
    this.emitStatus()
  }

  private handleResize() {
    const width = this.container.clientWidth
    const height = this.container.clientHeight
    if (width === 0 || height === 0) return
    this.camera.aspect = width / height
    this.camera.updateProjectionMatrix() // apply the new aspect ratio
    this.renderer.setSize(width, height)
  }

  // Start the render loop (about 60 times per second) and the income timer
  start() {
    let last = performance.now()
    const loop = () => {
      this.frameId = requestAnimationFrame(loop)
      const now = performance.now()
      const dt = Math.min((now - last) / 1000, 0.1) // seconds since last frame
      last = now
      this.animator.update(dt)
      this.people.update(dt)
      this.lights.update(dt)
      this.cars.update(dt)
      this.controls.update() // needed for smooth damping
      this.renderer.render(this.scene, this.camera)
    }
    loop()

    // Every TICK_MS the city pays its income
    this.tickTimer = window.setInterval(() => {
      const income = this.lastStats.income
      if (income >= 0) this.economy.earn(income)
      else this.economy.charge(-income)
    }, TICK_MS)
  }

  // Stop the loop and remove the canvas (cleanup)
  dispose() {
    cancelAnimationFrame(this.frameId)
    window.clearInterval(this.tickTimer)
    this.resizeObserver.disconnect()
    this.cars.dispose()
    this.lights.dispose()
    this.people.dispose()
    this.placer.dispose()
    this.cellHover.dispose()
    this.controls.dispose()
    this.renderer.dispose()
    this.container.removeChild(this.renderer.domElement)
  }
}
