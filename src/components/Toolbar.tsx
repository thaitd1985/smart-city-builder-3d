import { BUILDING_TYPES } from '../game/buildingTypes'
import type { ToolId } from '../game/buildingTypes'

interface ToolbarProps {
  selected: ToolId
  money: number
  onSelect: (tool: ToolId) => void
  onClear: () => void
}

export default function Toolbar({ selected, money, onSelect, onClear }: ToolbarProps) {
  return (
    <div className="toolbar">
      {BUILDING_TYPES.map((type) => {
        const classes = ['toolbar-button']
        if (type.id === selected) classes.push('active')
        if (money < type.cost) classes.push('unaffordable') // too expensive right now

        return (
          <button key={type.id} className={classes.join(' ')} onClick={() => onSelect(type.id)}>
            <span
              className="swatch"
              style={{ background: `#${type.color.toString(16).padStart(6, '0')}` }}
            />
            <span className="toolbar-text">
              {type.label}
              <small>${type.cost}</small>
            </span>
          </button>
        )
      })}
      <button
        className={selected === 'demolish' ? 'toolbar-button active' : 'toolbar-button'}
        onClick={() => onSelect('demolish')}
      >
        <span className="swatch" style={{ background: '#ff4444' }} />
        Demolish
      </button>
      <button className="toolbar-button danger" onClick={onClear}>
        Clear
      </button>
    </div>
  )
}
