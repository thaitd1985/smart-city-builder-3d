import { BUILDING_TYPES } from '../game/buildingTypes'
import type { CityStats } from '../game/cityStats'

interface StatsPanelProps {
  stats: CityStats
}

export default function StatsPanel({ stats }: StatsPanelProps) {
  return (
    <div className="stats-panel">
      <div className="stats-title">City</div>
      {BUILDING_TYPES.map((type) => (
        <div key={type.id} className="stats-row">
          <span
            className="swatch"
            style={{ background: `#${type.color.toString(16).padStart(6, '0')}` }}
          />
          <span className="stats-label">{type.label}s</span>
          <span className="stats-count">{stats.byType[type.id]}</span>
        </div>
      ))}
      <div className="stats-row stats-total">
        <span className="stats-label">Total</span>
        <span className="stats-count">{stats.total}</span>
      </div>
    </div>
  )
}
