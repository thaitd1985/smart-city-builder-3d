import { GRID_CELLS } from './Grid'
import { BUILDING_TYPES } from './buildingTypes'
import type { BuildingTypeId } from './buildingTypes'

// One saved building: plain data, no 3D objects.
export interface BuildingRecord {
  col: number
  row: number
  type: BuildingTypeId
  height: number
}

// "v1" lets us change the format later without breaking old saves.
export const STORAGE_KEY ='smart-city-builder:v1'

export function saveCity(buildings: BuildingRecord[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(buildings))
  } catch {
    // Storage can be full or blocked (e.g. private mode). The game still works.
  }
}

export function clearSavedCity(): void {
  try {
    localStorage.removeItem(STORAGE_KEY)
  } catch {
    // ignore
  }
}

// The player's money is stored separately from the buildings.
export const MONEY_KEY = 'smart-city-builder:money:v1'

export function saveMoney(money: number): void {
  try {
    localStorage.setItem(MONEY_KEY, String(money))
  } catch {
    // ignore: the game still works without saving
  }
}

export function loadMoney(fallback: number): number {
  try {
    const text = localStorage.getItem(MONEY_KEY)
    if (text === null || text.trim() === '') return fallback
    const money = Number(text)
    return Number.isFinite(money) && money >= 0 ? money : fallback
  } catch {
    return fallback
  }
}

// Read the saved city. Saved data comes from outside our code,
// so we never trust it: every record is checked before use.
export function loadCity(): BuildingRecord[] {
  try {
    const text = localStorage.getItem(STORAGE_KEY)
    if (!text) return []

    const data: unknown = JSON.parse(text)
    if (!Array.isArray(data)) return []

    const validTypes = BUILDING_TYPES.map((type) => type.id as string)
    const result: BuildingRecord[] = []
    const used = new Set<string>()

    for (const item of data) {
      if (typeof item !== 'object' || item === null) continue
      const { col, row, type, height } = item as Record<string, unknown>

      if (!Number.isInteger(col) || !Number.isInteger(row)) continue
      if (typeof type !== 'string' || !validTypes.includes(type)) continue
      if (typeof height !== 'number' || !Number.isFinite(height)) continue
      if (height <= 0 || height > 10) continue

      const c = col as number
      const r = row as number
      if (c < 0 || c >= GRID_CELLS || r < 0 || r >= GRID_CELLS) continue

      const key = `${c},${r}`
      if (used.has(key)) continue // two buildings in one cell
      used.add(key)

      result.push({ col: c, row: r, type: type as BuildingTypeId, height })
    }
    return result
  } catch {
    return [] // corrupted JSON or storage unavailable: start with an empty city
  }
}

// How many goals the player has finished.
export const GOALS_KEY = 'smart-city-builder:goals:v1'

export function saveGoalsCompleted(count: number): void {
  try {
    localStorage.setItem(GOALS_KEY, String(count))
  } catch {
    // ignore: the game still works without saving
  }
}

export function loadGoalsCompleted(fallback: number): number {
  try {
    const text = localStorage.getItem(GOALS_KEY)
    if (text === null || text.trim() === '') return fallback
    const count = Number(text)
    return Number.isInteger(count) && count >= 0 ? count : fallback
  } catch {
    return fallback
  }
}
