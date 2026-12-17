/** The charts' smooth curve, which does not overshoot the data. */
import { describe, it, expect } from 'vitest'
import { point, polylinePath, smoothPath } from '@ozan.e/jikz'
import { monotone, smoothThrough } from '../src/smooth'

const turns = (p: { segments: readonly { type: string }[] }) => p.segments.map((s) => s.type).join('')

describe('monotone', () => {
  it('stays between neighbouring values and is level at a peak', () => {
    const data = [0, 0, 80, 82, 10, 10].map((y, i) => point(i * 20, y))
    const out = monotone(data)
    const ys = Array.from({ length: 500 }, (_, i) => out.pointAt(i / 499).y)
    expect(Math.min(...ys)).toBeGreaterThanOrEqual(-1e-9)
    expect(Math.max(...ys)).toBeLessThanOrEqual(82 + 1e-9)
    const peak = out.segments[4]!
    expect(peak.points[0]!.y).toBeCloseTo(82)
  })

  it('draws two samples at one x as a step', () => {
    expect(turns(monotone([point(0, 0), point(10, 0), point(10, 30), point(20, 30)]))).toBe('MCLC')
  })
})

describe('smoothThrough', () => {
  it('is a spline where the samples turn back, or close', () => {
    const back = [point(0, 0), point(20, 10), point(5, 20)]
    expect(smoothThrough(back).toSVGPath()).toBe(smoothPath(polylinePath(back)).toSVGPath())
    const there = [point(20, 0), point(10, 10), point(0, 5)]
    expect(smoothThrough(there).toSVGPath()).toBe(monotone(there).toSVGPath())
    expect(smoothThrough(there, true).isClosed).toBe(true)
  })
})
