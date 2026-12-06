import { BUILDING_TYPES } from '../game/buildingTypes'
import type { BuildingTypeId } from '../game/buildingTypes'

interface ToolbarProps {
  selected: BuildingTypeId
  onSelect: (type: BuildingTypeId) => void
  onClear: () => void
}

export default function Toolbar({ selected, onSelect, onClear }: ToolbarProps) {
  return (
    <div className="toolbar">
      {BUILDING_TYPES.map((type) => (
        <button
          key={type.id}
          className={type.id === selected ? 'toolbar-button active' : 'toolbar-button'}
          onClick={() => onSelect(type.id)}
        >
          <span
            className="swatch"
            style={{ background: `#${type.color.toString(16).padStart(6, '0')}` }}
          />
          {type.label}
        </button>
      ))}
      <button className="toolbar-button danger" onClick={onClear}>
        Clear
      </button>
    </div>
  )
}
