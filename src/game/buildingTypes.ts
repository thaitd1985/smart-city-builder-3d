// The kinds of buildings the player can place.
// Plain data, shared by the game (Three.js) and the toolbar (React).

export type BuildingTypeId = 'house' | 'shop' | 'park'

export interface BuildingType {
  id: BuildingTypeId
  label: string
  color: number // 0xRRGGBB, used by Three.js
  minHeight: number
  maxHeight: number
}

// What a tap does: place one of the building types, or demolish.
export type ToolId = BuildingTypeId | 'demolish'

export const BUILDING_TYPES: BuildingType[] = [
  { id: 'house', label: 'House', color: 0xd9d4c7, minHeight: 1, maxHeight: 1.6 },
  { id: 'shop', label: 'Shop', color: 0x5b8def, minHeight: 1.5, maxHeight: 2.5 },
  { id: 'park', label: 'Park', color: 0x3fa34d, minHeight: 0.15, maxHeight: 0.15 },
]

export const DEFAULT_BUILDING_TYPE: BuildingTypeId = 'house'

export function getBuildingType(id: BuildingTypeId): BuildingType {
  return BUILDING_TYPES.find((type) => type.id === id) ?? BUILDING_TYPES[0]
}
