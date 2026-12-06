import { loadMoney, saveMoney } from './CityStorage'

export const STARTING_MONEY = 80
export const TICK_MS = 2000 // how often the city pays its income

// Holds the player's money. It has no timer of its own: the Engine calls
// earn() on every tick, which keeps this class simple to test.
export class Economy {
  private money: number
  private onChange: (money: number) => void

  constructor(onChange: (money: number) => void) {
    this.onChange = onChange
    this.money = loadMoney(STARTING_MONEY)
  }

  get balance(): number {
    return this.money
  }

  // Pay for something. Returns false (and changes nothing) if too expensive.
  spend(cost: number): boolean {
    if (cost < 0 || cost > this.money) return false
    this.money -= cost
    this.commit()
    return true
  }

  earn(amount: number): void {
    if (amount <= 0) return
    this.money += amount
    this.commit()
  }

  // Pay a running cost (like upkeep). Takes what there is: the balance never goes below 0.
  charge(amount: number): void {
    if (amount <= 0) return
    this.money = Math.max(0, this.money - amount)
    this.commit()
  }

  // Start over (used when the whole city is cleared)
  reset(): void {
    this.money = STARTING_MONEY
    this.commit()
  }

  private commit() {
    saveMoney(this.money)
    this.onChange(this.money)
  }
}
