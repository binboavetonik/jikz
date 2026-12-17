/** Smooth curves through points: TikZ's `smooth`. */
import { describe, it, expect } from 'vitest'
import { point } from '../../src/core/Point'
import { spline } from '../../src/path/spline'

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
