import { useEffect, useRef, useState } from 'react'
import GameCanvas from './components/GameCanvas'
import type { GameCanvasHandle } from './components/GameCanvas'
import StatsPanel from './components/StatsPanel'
import Toolbar from './components/Toolbar'
import { DEFAULT_BUILDING_TYPE } from './game/buildingTypes'
import type { ToolId } from './game/buildingTypes'
import { computeStats } from './game/cityStats'
import type { CityStatus } from './game/cityStats'
import { STARTING_MONEY } from './game/Economy'
import { goalStatus } from './game/goals'
import type { RewardEvent } from './game/goals'

export default function App() {
  const [tool, setTool] = useState<ToolId>(DEFAULT_BUILDING_TYPE)
  const [status, setStatus] = useState<CityStatus>(() => ({
    ...computeStats([]),
    money: STARTING_MONEY,
    goal: goalStatus(0, computeStats([])),
    reward: null,
  }))
  const [toast, setToast] = useState<RewardEvent | null>(null)
  const gameRef = useRef<GameCanvasHandle>(null)

  // Show a banner for a few seconds whenever a new reward arrives
  useEffect(() => {
    if (!status.reward) return
    setToast(status.reward)
    const timer = window.setTimeout(() => setToast(null), 3500)
    return () => window.clearTimeout(timer)
  }, [status.reward])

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
      {toast && (
        <div className="toast" key={toast.id}>
          <div className="toast-title">Goal complete!</div>
          <div>{toast.title}</div>
          <div className="toast-reward">+${toast.reward}</div>
        </div>
      )}
      <Toolbar selected={tool} money={status.money} onSelect={setTool} onClear={handleClear} />
    </div>
  )
}
