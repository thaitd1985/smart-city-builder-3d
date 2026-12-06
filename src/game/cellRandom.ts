// A repeatable "random" number for a grid cell.
// The same cell always gives the same number, so a building keeps the same
// look (wall color, tree positions...) every time the city is loaded.
// Result is in [0, 1). `salt` gives different numbers for the same cell.
export function cellRandom(col: number, row: number, salt = 0): number {
  let h =
    Math.imul(col + 1, 73856093) ^
    Math.imul(row + 1, 19349663) ^
    Math.imul(salt + 1, 83492791)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  h ^= h >>> 16
  return (h >>> 0) / 4294967296
}
