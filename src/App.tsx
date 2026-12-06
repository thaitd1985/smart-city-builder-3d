import { useRef, useState } from 'react'
import GameCanvas from './components/GameCanvas'
import type { GameCanvasHandle } from './components/GameCanvas'
import StatsPanel from './components/StatsPanel'
import Toolbar from './components/Toolbar'
import { DEFAULT_BUILDING_TYPE } from './game/buildingTypes'
import type { ToolId } from './game/buildingTypes'
import { computeStats } from './game/cityStats'
import type { CityStatus } from './game/cityStats'
import { STARTING_MONEY } from './game/Economy'

export default function App() {
  const [tool, setTool] = useState<ToolId>(DEFAULT_BUILDING_TYPE)
  const [status, setStatus] = useState<CityStatus>(() => ({
    ...computeStats([]),
    money: STARTING_MONEY,
  }))
  const gameRef = useRef<GameCanvasHandle>(null)

  const handleClear = () => {
    // Ask first: this deletes the whole city
    if (window.confirm('Delete your whole city and start over?')) {
      gameRef.current?.clearCity()
    }
  }

  return (
    <div className="app">
      <GameCanvas ref={gameRef} tool={tool} onStatusChange={setStatus} />
      <StatsPanel status={status} />
      <Toolbar selected={tool} money={status.money} onSelect={setTool} onClear={handleClear} />
    </div>
  )
}
