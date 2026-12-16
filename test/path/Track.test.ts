/** Distance along a path: what `pos`, marks, dashes and shortening all measure by. */
import { describe, it, expect } from 'vitest'
import { point } from '../../src/core/Point'
import { path, type Path } from '../../src/path/Path'
import { shortenPath, subPath } from '../../src/path/PathOperations'
import { Track } from '../../src/path/Track'

const lopsided = () => path().moveTo(point(0, 0)).curveTo(point(0, 10), point(20, 0), point(200, 0))
const shapes: Record<string, Path> = {
  'a line': path().moveTo(point(0, 0)).lineTo(point(30, 40)),
  'a corner': path().moveTo(point(0, 0)).lineTo(point(30, 0)).lineTo(point(30, 100)),
  'a lopsided curve': lopsided(),
  'a curve with a cusp': path().moveTo(point(0, 0)).curveTo(point(100, 100), point(0, 100), point(100, 0)),
  'an ellipse arc': path().moveTo(point(0, 0)).arcTo(point(90, 40), { xRadius: 80, yRadius: 20, rotation: 30 }),
  'two strokes': path().moveTo(point(0, 0)).lineTo(point(50, 0)).moveTo(point(0, 20)).arcTo(point(50, 20), { radius: 25, largeArc: true }),
  'a closed outline': path().moveTo(point(0, 0)).lineTo(point(60, 0)).curveTo(point(80, 20), point(80, 40), point(60, 60)).close(),
}

/** Length by brute force: many tiny chords per piece, lifts skipped. */
function measured(p: Path): number {
  let sum = 0
  for (const piece of Track.of(p).pieces) {
    let at = piece.at(0)
    for (let i = 1; i <= 20000; i++) {
      const next = piece.at(i / 20000)
      sum += at.distanceTo(next)
      at = next
    }
  }
  return sum
}

describe.each(Object.entries(shapes))('along %s', (_, p) => {
  it('length is the length', () => {
    expect(p.length).toBeCloseTo(measured(p), 3)
  })

  it('pointAt and subPath agree, and the parts add up', () => {
    for (const f of [0.1, 0.37, 0.5, 0.83]) {
      const [head, tail] = [subPath(p, 0, f), subPath(p, f, 1)]
      expect(head.length).toBeCloseTo(p.length * f, 3)
      expect(tail.length).toBeCloseTo(p.length * (1 - f), 3)
      expect(head.endPoint!.distanceTo(p.pointAt(f))).toBeLessThan(1e-3)
      expect(tail.startPoint!.distanceTo(p.pointAt(f))).toBeLessThan(1e-3)
    }
  })

  it('bounds hold every point and touch the outline', () => {
    const [x0, y0, x1, y1] = p.bounds
    const all = Track.of(p).pieces.flatMap((piece) => Array.from({ length: 2001 }, (_, i) => piece.at(i / 2000)))
    const [xs, ys] = [all.map((q) => q.x), all.map((q) => q.y)]
    expect(Math.min(...xs)).toBeCloseTo(x0, 3)
    expect(Math.min(...ys)).toBeCloseTo(y0, 3)
    expect(Math.max(...xs)).toBeCloseTo(x1, 3)
    expect(Math.max(...ys)).toBeCloseTo(y1, 3)
  })
})

describe('the curve parameter', () => {
  it('is not distance', () => {
    const p = lopsided()
    expect(p.pointAt(p.fractionAt(0.5)).distanceTo(point(32.5, 3.75))).toBeLessThan(1e-3)
    expect(p.fractionAt(0.5)).toBeLessThan(0.25)
  })

  it('gives each piece an equal share, so 0.5 is the corner of two legs', () => {
    const p = shapes['a corner']!
    expect(p.pointAt(p.fractionAt(0.5))).toEqual(point(30, 0))
    expect(p.pointAt(0.5)).toEqual(point(30, 35))
  })
})

describe('shortenPath', () => {
  it('stays on the curve it shortens', () => {
    for (const p of [lopsided(), shapes['an ellipse arc']!]) {
      const cut = shortenPath(p, 12, 30)
      expect(cut.length).toBeCloseTo(p.length - 42, 3)
      for (const f of [0, 0.3, 0.7, 1]) {
        const at = (12 + f * cut.length) / p.length
        expect(cut.pointAt(f).distanceTo(p.pointAt(at))).toBeLessThan(2e-3)
      }
    }
  })

  it('cuts round a corner when the last leg is shorter than the cut', () => {
    const p = path().moveTo(point(0, 0)).lineTo(point(100, 0)).lineTo(point(100, 6))
    expect(shortenPath(p, 0, 10).toSVGPath()).toBe('M 0 0 L 96 0')
  })
})
