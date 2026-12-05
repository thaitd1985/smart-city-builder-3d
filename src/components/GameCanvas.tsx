import { useEffect, useRef } from 'react'
import { Engine } from '../game/Engine'

export default function GameCanvas() {
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    const engine = new Engine(container)
    engine.start()

    // Cleanup: runs when the component is removed
    return () => engine.dispose()
  }, [])

  return <div ref={containerRef} style={{ width: '100%', height: '100%' }} />
}
