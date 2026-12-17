/**
 * What any range, count and strategy gets from `niceTicks`: ticks on
 * whole multiples of a round step, evenly spaced, covering the range
 * (or inside it, when `exact`), and printing clean.
 */
import { describe, expect, it } from 'vitest'
import { niceTicks, type AboutStrategy } from '../src/scale'
import { random, seeds } from '../../../test/invariants/random'

const STRATEGIES: AboutStrategy[] = ['standard', 'decimal', 'half', 'quarter', 'int', 'heckbert']
/** The mantissas a step may have, per strategy. */
const RUNGS: Record<AboutStrategy, number[]> = {
  standard: [1, 2, 2.5, 5],
  int: [1, 2, 2.5, 5],
  decimal: [1],
  half: [1, 5],
  quarter: [1, 2.5, 5],
  heckbert: [1, 2, 5],
}

const mantissa = (step: number) => Number((step / 10 ** Math.floor(Math.log10(step) + 1e-12)).toPrecision(6))

describe('niceTicks', () => {
  it.each(seeds(2000))('seed %i', (seed) => {
    const r = random(seed)
    const span = 10 ** r.range(-5, 8)
    const min = r.pick([0, r.range(-1, 1) * span, r.range(-100, 100) * span, Math.round(r.range(-50, 50)) * span])
    const max = min + span * r.range(0.01, 1)
    const count = r.int(2, 12)
    const about = r.pick(STRATEGIES)
    const exact = r.chance(0.3)
    const t = niceTicks(min, max, count, about, { exact })
    const what = `niceTicks(${min}, ${max}, ${count}, '${about}', { exact: ${exact} }) = ${JSON.stringify(t)}`
    const { ticks, step } = t

    expect(step, what).toBeGreaterThan(0)
    expect(RUNGS[about], what).toContain(mantissa(step) === 10 ? 1 : mantissa(step))
    if (about === 'int') expect(Number.isInteger(step), what).toBe(true)
    // Inside an exact range there may be no multiple of any step allowed.
    expect(ticks.length, what).toBeLessThanOrEqual(201)

    const close = (a: number, b: number) => Math.abs(a - b) <= 1e-9 * Math.max(Math.abs(a), Math.abs(b), step)
    for (const [i, tick] of ticks.entries()) {
      // A whole multiple of the step, as short as the step allows.
      expect(close(tick / step, Math.round(tick / step)), `${what}: ${tick}`).toBe(true)
      expect(tick, `${what}: ${tick} prints clean`).toBe(Number(tick.toPrecision(12)))
      if (i > 0) expect(close(tick - ticks[i - 1]!, step), `${what}: ${ticks[i - 1]} to ${tick}`).toBe(true)
    }

    const lo = Math.min(min, max)
    const hi = Math.max(min, max)
    if (exact) {
      expect([t.min, t.max], what).toEqual([lo, hi])
      for (const tick of ticks) {
        expect(tick, what).toBeGreaterThanOrEqual(lo - 1e-9 * step)
        expect(tick, what).toBeLessThanOrEqual(hi + 1e-9 * step)
      }
      // None left out at either end.
      if (ticks.length) {
        expect(ticks[0]! - step, what).toBeLessThan(lo + 1e-9 * step)
        expect(ticks[ticks.length - 1]! + step, what).toBeGreaterThan(hi - 1e-9 * step)
      }
    } else {
      // The range widens to the ticks at either end, by less than a step.
      expect(close(ticks[0]!, t.min) && close(ticks[ticks.length - 1]!, t.max), what).toBe(true)
      expect(t.min, what).toBeLessThanOrEqual(lo + 1e-9 * step)
      expect(t.max, what).toBeGreaterThanOrEqual(hi - 1e-9 * step)
      expect(lo - t.min, what).toBeLessThan(step * (1 + 1e-9))
      expect(t.max - hi, what).toBeLessThan(step * (1 + 1e-9))
      expect(ticks.length, what).toBeGreaterThanOrEqual(2)
    }
  })
})
