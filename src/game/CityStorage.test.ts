import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { STORAGE_KEY, clearSavedCity, loadCity, saveCity } from './CityStorage'
import type { BuildingRecord } from './CityStorage'

// Tests run in Node, which has no localStorage. This tiny fake behaves like it.
function createFakeStorage() {
  const data = new Map<string, string>()
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    removeItem: (key: string) => void data.delete(key),
  }
}

const house: BuildingRecord = { col: 3, row: 4, type: 'house', height: 1.2 }
const shop: BuildingRecord = { col: 5, row: 6, type: 'shop', height: 2 }

beforeEach(() => {
  vi.stubGlobal('localStorage', createFakeStorage())
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('saveCity and loadCity', () => {
  it('loads an empty city when nothing was saved', () => {
    expect(loadCity()).toEqual([])
  })

  it('round-trips a saved city', () => {
    saveCity([house, shop])
    expect(loadCity()).toEqual([house, shop])
  })

  it('forgets the city after clearSavedCity', () => {
    saveCity([house])
    clearSavedCity()
    expect(loadCity()).toEqual([])
  })
})

describe('loadCity validation', () => {
  const store = (value: unknown) =>
    localStorage.setItem(STORAGE_KEY, typeof value === 'string' ? value : JSON.stringify(value))

  it('survives corrupted JSON', () => {
    store('{not json')
    expect(loadCity()).toEqual([])
  })

  it('ignores data that is not a list', () => {
    store({ col: 1 })
    expect(loadCity()).toEqual([])
  })

  it('skips records with an unknown building type', () => {
    store([{ ...house, type: 'castle' }, shop])
    expect(loadCity()).toEqual([shop])
  })

  it('skips records outside the grid', () => {
    store([{ ...house, col: 20 }, { ...house, row: -1 }, shop])
    expect(loadCity()).toEqual([shop])
  })

  it('skips records with non-integer cells', () => {
    store([{ ...house, col: 1.5 }, { ...house, col: '3' }, shop])
    expect(loadCity()).toEqual([shop])
  })

  it('skips records with an invalid height', () => {
    store([
      { ...house, height: 0 },
      { ...house, height: -1 },
      { ...house, height: 99 },
      { ...house, height: 'tall' },
      { ...house, height: null },
      shop,
    ])
    expect(loadCity()).toEqual([shop])
  })

  it('skips junk entries in the list', () => {
    store([null, 42, 'text', shop])
    expect(loadCity()).toEqual([shop])
  })

  it('keeps only the first building in a cell', () => {
    const second: BuildingRecord = { ...house, type: 'park' }
    store([house, second])
    expect(loadCity()).toEqual([house])
  })

  it('returns an empty city if storage throws', () => {
    vi.stubGlobal('localStorage', {
      getItem: () => {
        throw new Error('blocked')
      },
    })
    expect(loadCity()).toEqual([])
  })
})
