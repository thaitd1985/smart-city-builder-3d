import { BUILDING_TYPES } from '../game/buildingTypes'
import type { CityStatus } from '../game/cityStats'

interface StatsPanelProps {
  status: CityStatus
}

function Row({ label, value, highlight }: { label: string; value: string; highlight?: boolean }) {
  return (
    <div className={highlight ? 'stats-row stats-money' : 'stats-row'}>
      <span className="stats-label">{label}</span>
      <span className="stats-count">{value}</span>
    </div>
  )
}

export default function StatsPanel({ status }: StatsPanelProps) {
  return (
    <div className="stats-panel">
      <div className="goal">
        <div className="goal-heading">
          Goal {status.goal.number}/{status.goal.total}
        </div>
        <div className="goal-title">{status.goal.title}</div>
        {!status.goal.allDone && (
          <>
            <div className="goal-bar">
              <div
                className="goal-fill"
                style={{ width: `${(status.goal.progress / status.goal.target) * 100}%` }}
              />
            </div>
            <div className="goal-detail">
              {status.goal.progress}/{status.goal.target} · reward ${status.goal.reward}
            </div>
          </>
        )}
      </div>

      <div className="stats-divider" />

      <Row label="Money" value={`$${status.money}`} highlight />
      <Row label="Income" value={status.income >= 0 ? `+${status.income}` : `${status.income}`} />
      <Row label="Residents" value={String(status.population)} />
      <Row label="Jobs" value={`${status.employed}/${status.jobs}`} />
      <Row label="Happiness" value={`${status.happiness}%`} />

      {status.disconnectedHouses > 0 && (
        <div className="stats-warning">
          {status.disconnectedHouses} {status.disconnectedHouses === 1 ? 'house needs' : 'houses need'} a road
        </div>
      )}

      <div className="stats-divider" />

      {BUILDING_TYPES.map((type) => (
        <div key={type.id} className="stats-row">
          <span
            className="swatch"
            style={{ background: `#${type.color.toString(16).padStart(6, '0')}` }}
          />
          <span className="stats-label">{type.label}s</span>
          <span className="stats-count">{status.byType[type.id]}</span>
        </div>
      ))}
    </div>
  )
}
