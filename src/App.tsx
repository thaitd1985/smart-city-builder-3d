import { useRef, useState } from 'react'
import GameCanvas from './components/GameCanvas'
import type { GameCanvasHandle } from './components/GameCanvas'
import Toolbar from './components/Toolbar'
import { DEFAULT_BUILDING_TYPE } from './game/buildingTypes'
import type { ToolId } from './game/buildingTypes'

export default function App() {
  const [tool, setTool] = useState<ToolId>(DEFAULT_BUILDING_TYPE)
  const gameRef = useRef<GameCanvasHandle>(null)

  const handleClear = () => {
    // Ask first: this deletes the whole city
    if (window.confirm('Delete your whole city?')) {
      gameRef.current?.clearCity()
    }
  }

  return (
    <div className="app">
      <GameCanvas ref={gameRef} tool={tool} />
      <Toolbar selected={tool} onSelect={setTool} onClear={handleClear} />
    </div>
  )
}
