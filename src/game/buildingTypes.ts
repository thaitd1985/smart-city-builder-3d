// The kinds of buildings the player can place.
// Plain data, shared by the game (Three.js) and the toolbar (React).

export type BuildingTypeId = 'house' | 'shop' | 'park' | 'road'

export interface BuildingType {
  id: BuildingTypeId
  label: string
  cost: number // coins to build
  color: number // 0xRRGGBB, used by Three.js
  minHeight: number
  maxHeight: number
}

// What a tap does: place one of the building types, or demolish.
export type ToolId = BuildingTypeId | 'demolish'

export const BUILDING_TYPES: BuildingType[] = [
  { id: 'house', label: 'House', cost: 10, color: 0xd9d4c7, minHeight: 1, maxHeight: 1.6 },
  { id: 'shop', label: 'Shop', cost: 20, color: 0x5b8def, minHeight: 1.5, maxHeight: 2.5 },
  { id: 'park', label: 'Park', cost: 15, color: 0x3fa34d, minHeight: 0.15, maxHeight: 0.15 },
  { id: 'road', label: 'Road', cost: 5, color: 0x3a3d42, minHeight: 0.03, maxHeight: 0.03 },
]

export const DEFAULT_BUILDING_TYPE: BuildingTypeId = 'house'

export function getBuildingType(id: BuildingTypeId): BuildingType {
  return BUILDING_TYPES.find((type) => type.id === id) ?? BUILDING_TYPES[0]
}
