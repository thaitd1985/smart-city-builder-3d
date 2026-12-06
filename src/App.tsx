import { useRef, useState } from 'react'
import GameCanvas from './components/GameCanvas'
import type { GameCanvasHandle } from './components/GameCanvas'
import StatsPanel from './components/StatsPanel'
import Toolbar from './components/Toolbar'
import { DEFAULT_BUILDING_TYPE } from './game/buildingTypes'
import type { ToolId } from './game/buildingTypes'
import { computeStats } from './game/cityStats'
import type { CityStats } from './game/cityStats'

export default function App() {
  const [tool, setTool] = useState<ToolId>(DEFAULT_BUILDING_TYPE)
  const [stats, setStats] = useState<CityStats>(() => computeStats([]))
  const gameRef = useRef<GameCanvasHandle>(null)

  const handleClear = () => {
    // Ask first: this deletes the whole city
    if (window.confirm('Delete your whole city?')) {
      gameRef.current?.clearCity()
    }
  }

  return (
    <div className="app">
      <GameCanvas ref={gameRef} tool={tool} onStatsChange={setStats} />
      <StatsPanel stats={stats} />
      <Toolbar selected={tool} onSelect={setTool} onClear={handleClear} />
    </div>
  )
}
