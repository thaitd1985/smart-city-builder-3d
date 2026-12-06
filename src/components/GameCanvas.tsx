import { useEffect, useImperativeHandle, useRef } from 'react'
import type { Ref } from 'react'
import { Engine } from '../game/Engine'
import type { BuildingTypeId } from '../game/buildingTypes'

// What the parent component is allowed to ask the game to do
export interface GameCanvasHandle {
  clearCity: () => void
}

interface GameCanvasProps {
  buildingType: BuildingTypeId
  ref?: Ref<GameCanvasHandle>
}

export default function GameCanvas({ buildingType, ref }: GameCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const engineRef = useRef<Engine | null>(null)

  // Create the engine once, when the component appears
  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    const engine = new Engine(container)
    engine.start()
    engineRef.current = engine

    // Cleanup: runs when the component is removed
    return () => {
      engine.dispose()
      engineRef.current = null
    }
  }, [])

  // Tell the engine whenever the selected building type changes
  useEffect(() => {
    engineRef.current?.setBuildingType(buildingType)
  }, [buildingType])

  // Expose a small "remote control" to the parent
  useImperativeHandle(
    ref,
    () => ({
      clearCity: () => engineRef.current?.clearCity(),
    }),
    [],
  )

  return <div ref={containerRef} className="game-canvas" />
}
