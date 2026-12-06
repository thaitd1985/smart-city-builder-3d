import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MONEY_KEY } from './CityStorage'
import { Economy, STARTING_MONEY } from './Economy'

// Tests run in Node, which has no localStorage. This tiny fake behaves like it.
function createFakeStorage() {
  const data = new Map<string, string>()
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    removeItem: (key: string) => void data.delete(key),
  }
}

beforeEach(() => {
  vi.stubGlobal('localStorage', createFakeStorage())
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('Economy.charge', () => {
  it('takes the running cost out of the balance', () => {
    const economy = new Economy(() => {})
    economy.charge(5)
    expect(economy.balance).toBe(STARTING_MONEY - 5)
  })

  it('never takes the balance below 0', () => {
    const economy = new Economy(() => {})
    economy.charge(STARTING_MONEY + 1000)
    expect(economy.balance).toBe(0)
  })

  it('ignores zero and negative amounts', () => {
    const economy = new Economy(() => {})
    economy.charge(0)
    economy.charge(-5)
    expect(economy.balance).toBe(STARTING_MONEY)
  })
})

describe('Economy', () => {
  it('starts with the starting money', () => {
    expect(new Economy(() => {}).balance).toBe(STARTING_MONEY)
  })

  it('spends money and reports the change', () => {
    const onChange = vi.fn()
    const economy = new Economy(onChange)
    expect(economy.spend(30)).toBe(true)
    expect(economy.balance).toBe(STARTING_MONEY - 30)
    expect(onChange).toHaveBeenCalledWith(STARTING_MONEY - 30)
  })

  it('refuses to spend more than it has, and changes nothing', () => {
    const onChange = vi.fn()
    const economy = new Economy(onChange)
    expect(economy.spend(STARTING_MONEY + 1)).toBe(false)
    expect(economy.balance).toBe(STARTING_MONEY)
    expect(onChange).not.toHaveBeenCalled()
  })

  it('can spend exactly everything it has', () => {
    const economy = new Economy(() => {})
    expect(economy.spend(STARTING_MONEY)).toBe(true)
    expect(economy.balance).toBe(0)
  })

  it('refuses a negative cost (it would create money)', () => {
    const economy = new Economy(() => {})
    expect(economy.spend(-50)).toBe(false)
    expect(economy.balance).toBe(STARTING_MONEY)
  })

  it('earns money, and ignores zero or negative amounts', () => {
    const onChange = vi.fn()
    const economy = new Economy(onChange)
    economy.earn(0)
    economy.earn(-5)
    expect(onChange).not.toHaveBeenCalled()
    economy.earn(7)
    expect(economy.balance).toBe(STARTING_MONEY + 7)
  })

  it('resets to the starting money', () => {
    const economy = new Economy(() => {})
    economy.spend(60)
    economy.reset()
    expect(economy.balance).toBe(STARTING_MONEY)
  })
})

describe('Economy saving', () => {
  it('remembers its money after a reload', () => {
    new Economy(() => {}).spend(40)
    expect(new Economy(() => {}).balance).toBe(STARTING_MONEY - 40)
  })

  it.each(['abc', '-5', 'NaN', 'Infinity', ''])(
    'falls back to the starting money for the bad saved value "%s"',
    (bad) => {
      localStorage.setItem(MONEY_KEY, bad)
      expect(new Economy(() => {}).balance).toBe(STARTING_MONEY)
    },
  )
})
