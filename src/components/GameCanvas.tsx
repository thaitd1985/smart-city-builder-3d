import { useEffect, useImperativeHandle, useRef } from 'react'
import type { Ref } from 'react'
import { Engine } from '../game/Engine'
import type { ToolId } from '../game/buildingTypes'
import type { CityStatus } from '../game/cityStats'

// What the parent component is allowed to ask the game to do
export interface GameCanvasHandle {
  clearCity: () => void
}

interface GameCanvasProps {
  tool: ToolId
  onStatusChange: (status: CityStatus) => void
  ref?: Ref<GameCanvasHandle>
}

export default function GameCanvas({ tool, onStatusChange, ref }: GameCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const engineRef = useRef<Engine | null>(null)

  // Keep the newest callback in a ref. The engine is created only once, so it
  // must not hold on to an old copy of the function.
  const onStatusChangeRef = useRef(onStatusChange)
  useEffect(() => {
    onStatusChangeRef.current = onStatusChange
  }, [onStatusChange])

  // Create the engine once, when the component appears
  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    const engine = new Engine(container, (status) => onStatusChangeRef.current(status))
    engine.start()
    engineRef.current = engine

    // Cleanup: runs when the component is removed
    return () => {
      engine.dispose()
      engineRef.current = null
    }
  }, [])

  // Tell the engine whenever the selected tool changes
  useEffect(() => {
    engineRef.current?.setTool(tool)
  }, [tool])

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
