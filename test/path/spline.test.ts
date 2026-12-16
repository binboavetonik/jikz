/** Smooth curves through points: TikZ's `smooth`, and the charts' one that does not overshoot. */
import { describe, it, expect } from 'vitest'
import { point } from '../../src/core/Point'
import { monotone, smoothThrough, spline } from '../../src/path/spline'

const turns = (p: { segments: readonly { type: string }[] }) => p.segments.map((s) => s.type).join('')

describe('spline', () => {
  it('has TikZ handles where points are evenly spaced', () => {
    const out = spline([point(0, 0), point(10, 10), point(20, 0), point(30, 10)], 1)
    // 0.2775 of the way from one neighbour to the other.
    expect(out.segments[2]!.points[0]!.sub(point(10, 10)).x).toBeCloseTo(0.2775 * 20)
    expect(out.segments[2]!.points[0]!.y).toBeCloseTo(10)
  })

  it('is straight lines at tension 0', () => {
    const out = spline([point(0, 0), point(10, 10), point(20, 0)], 0)
    for (const t of [0.1, 0.4]) expect(out.pointAt(t).x).toBeCloseTo(out.pointAt(t).y)
  })

  it('does not double back next to a short step', () => {
    const out = spline([point(0, 0), point(100, 0), point(101, 1), point(102, 60)], 1)
    const xs = Array.from({ length: 200 }, (_, i) => out.pointAt(i / 199).x)
    for (let i = 1; i < xs.length; i++) expect(xs[i]).toBeGreaterThanOrEqual(xs[i - 1]! - 0.5)
  })

  it('takes no points, one point and repeated ones', () => {
    expect(spline([]).isEmpty).toBe(true)
    expect(turns(spline([point(1, 1)]))).toBe('M')
    expect(turns(spline([point(0, 0), point(0, 0), point(9, 0), point(9, 0)]))).toBe('MC')
    expect(turns(spline([point(0, 0), point(9, 0), point(9, 9), point(0, 0)], 0.5, true))).toBe('MCCCZ')
  })
})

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
    expect(smoothThrough(back).toSVGPath()).toBe(spline(back).toSVGPath())
    const there = [point(20, 0), point(10, 10), point(0, 5)]
    expect(smoothThrough(there).toSVGPath()).toBe(monotone(there).toSVGPath())
    expect(smoothThrough(there, true).isClosed).toBe(true)
  })
})
