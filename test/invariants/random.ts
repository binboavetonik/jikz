/**
 * Seeded random inputs for the invariant sweeps: the same seed gives the
 * same case, so a failure names a seed that reproduces it.
 */

export interface Random {
  /** In [0, 1). */
  (): number
  /** In [lo, hi). */
  range(lo: number, hi: number): number
  /** An integer in [lo, hi]. */
  int(lo: number, hi: number): number
  pick<T>(items: readonly T[]): T
  chance(p: number): boolean
}

/** mulberry32: small, fast, and good enough to spread test cases. */
export function random(seed: number): Random {
  let a = seed >>> 0
  const next = (() => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }) as Random
  next.range = (lo, hi) => lo + (hi - lo) * next()
  next.int = (lo, hi) => lo + Math.floor((hi - lo + 1) * next())
  next.pick = (items) => items[Math.floor(items.length * next())]!
  next.chance = (p) => next() < p
  return next
}

/** Seeds 1…n, for `it.each`. */
export const seeds = (n: number): number[] => Array.from({ length: n }, (_, i) => i + 1)

/** A word of `lo`…`hi` letters. */
export function word(r: Random, lo = 1, hi = 9): string {
  const letters = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ'
  return Array.from({ length: r.int(lo, hi) }, () => r.pick([...letters])).join('')
}
