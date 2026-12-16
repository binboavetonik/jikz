import { describe, it, expect } from 'vitest'
import {
  arrowDecoration,
  stealthDecoration,
  tickDecoration,
  barDecoration,
  circleDecoration,
  squareDecoration,
  decoration,
  offsetPath,
  doublePath,
  subdividePath,
  smoothPath,
  subPath,
  joinPaths,
  roundCorners,
  shortenPath,
} from '../../src/path/PathOperations'
import { circlePath, Path, path, pathFrom, polylinePath, rectPath } from '../../src/path/Path'
import { plot } from '../../src/geometry/Plot'
import { point } from '../../src/core/Point'

describe('PathOperations', () => {
  describe('decorations', () => {
    const basePath = path().moveTo(point(0, 0)).lineTo(point(100, 0))

    describe('arrowDecoration', () => {
      it('creates arrow at end by default', () => {
        const arrow = arrowDecoration(basePath)
        expect(arrow.isEmpty).toBe(false)
        // Arrow should be near the end point (100, 0)
        const end = arrow.endPoint
        expect(end).not.toBeNull()
      })

      it('creates arrow at start', () => {
        const arrow = arrowDecoration(basePath, { position: 'start' })
        expect(arrow.isEmpty).toBe(false)
      })

      it('creates arrow at midpoint', () => {
        const arrow = arrowDecoration(basePath, { position: 'mid' })
        expect(arrow.isEmpty).toBe(false)
      })

      it('creates arrow at custom position', () => {
        const arrow = arrowDecoration(basePath, { position: 0.25 })
        expect(arrow.isEmpty).toBe(false)
      })

      it('respects size option', () => {
        const small = arrowDecoration(basePath, { size: 5 })
        const large = arrowDecoration(basePath, { size: 20 })
        // Both should exist
        expect(small.isEmpty).toBe(false)
        expect(large.isEmpty).toBe(false)
      })

      it('respects flip option', () => {
        const normal = arrowDecoration(basePath)
        const flipped = arrowDecoration(basePath, { flip: true })
        // Both should exist but point different directions
        expect(normal.isEmpty).toBe(false)
        expect(flipped.isEmpty).toBe(false)
      })
    })

    describe('stealthDecoration', () => {
      it('creates filled stealth arrow', () => {
        const stealth = stealthDecoration(basePath)
        expect(stealth.isClosed).toBe(true) // Filled shape
      })
    })

    describe('tickDecoration', () => {
      it('creates perpendicular tick', () => {
        const tick = tickDecoration(basePath)
        expect(tick.isEmpty).toBe(false)
        // Tick is a short line segment
        expect(tick.segments).toHaveLength(2) // M and L
      })

      it('tick at different positions', () => {
        const tickStart = tickDecoration(basePath, { position: 'start' })
        const tickMid = tickDecoration(basePath, { position: 'mid' })
        const tickEnd = tickDecoration(basePath, { position: 'end' })

        expect(tickStart.startPoint?.x).toBeCloseTo(0, 0)
        expect(tickMid.startPoint?.x).toBeCloseTo(50, 0)
        expect(tickEnd.startPoint?.x).toBeCloseTo(100, 0)
      })
    })

    describe('barDecoration', () => {
      it('creates bar/stop decoration', () => {
        const bar = barDecoration(basePath)
        expect(bar.isEmpty).toBe(false)
      })
    })

    describe('circleDecoration', () => {
      it('creates circle decoration', () => {
        const circ = circleDecoration(basePath)
        expect(circ.isClosed).toBe(true)
        expect(circ.toSVGPath()).toContain('A') // Arc commands
      })
    })

    describe('squareDecoration', () => {
      it('creates square decoration', () => {
        const sq = squareDecoration(basePath)
        expect(sq.isClosed).toBe(true)
        expect(sq.segments).toHaveLength(5) // M, L, L, L, Z
      })
    })

    describe('decoration factory', () => {
      it('creates arrow type', () => {
        const d = decoration('arrow', basePath)
        expect(d.isEmpty).toBe(false)
      })

      it('creates stealth type', () => {
        const d = decoration('stealth', basePath)
        expect(d.isClosed).toBe(true)
      })

      it('creates tick type', () => {
        const d = decoration('tick', basePath)
        expect(d.isEmpty).toBe(false)
      })

      it('creates bar type', () => {
        const d = decoration('bar', basePath)
        expect(d.isEmpty).toBe(false)
      })

      it('creates circle type', () => {
        const d = decoration('circle', basePath)
        expect(d.isClosed).toBe(true)
      })

      it('creates square type', () => {
        const d = decoration('square', basePath)
        expect(d.isClosed).toBe(true)
      })
    })
  })

  describe('path operations', () => {
    const open = polylinePath([point(0, 0), point(50, 0), point(50, 40)])
    const box = rectPath(0, 0, 40, 20)
    const two = new Path([...open.segments, ...open.translate(100, 0).segments])

    describe('offsetPath', () => {
      it('goes to the right of the way for a positive distance, corners mitred', () => {
        expect(offsetPath(open, 10).toSVGPath()).toBe('M 0 10 L 40 10 L 40 40')
        expect(offsetPath(open, -10).toSVGPath()).toBe('M 0 -10 L 60 -10 L 60 40')
      })

      it('keeps a closed path closed and several pieces apart', () => {
        expect(offsetPath(box, 5).toSVGPath()).toBe('M 5 5 L 35 5 L 35 15 L 5 15 L 5 5 Z')
        expect(offsetPath(two, 10).subpaths).toHaveLength(2)
      })

      it('keeps an arc an arc', () => {
        const ring = circlePath(point(0, 0), 30)
        expect(offsetPath(ring, 5).segments.filter((s) => s.type === 'A').map((s) => s.rx)).toEqual([25, 25])
        expect(offsetPath(ring, -5).bounds.map(Math.round)).toEqual([-35, -35, 35, 35])
      })

      it('stays its distance from a curve all the way along', () => {
        const curve = path().moveTo(point(0, 0)).curveTo(point(25, 60), point(75, -60), point(120, 0))
        const beside = offsetPath(curve, 8)
        const guide = Array.from({ length: 2001 }, (_, i) => curve.pointAt(i / 2000))
        for (let t = 0; t <= 1; t += 0.02) {
          const p = beside.pointAt(t)
          expect(Math.abs(Math.min(...guide.map((q) => q.distanceTo(p))) - 8)).toBeLessThan(0.1)
        }
      })

      it('cuts a corner too sharp to mitre', () => {
        const spike = polylinePath([point(0, 0), point(100, 0), point(0, 4)])
        const [, , right] = offsetPath(spike, -5).bounds
        expect(right).toBeLessThan(110)
      })
    })

    it('doublePath runs half the distance to either side', () => {
      const [a, b] = doublePath(polylinePath([point(0, 0), point(100, 0)]), 20)
      expect([a, b].map((p) => p.startPoint!.y)).toEqual([10, -10])
    })

    describe('subdividePath', () => {
      it('gives equal steps between the same ends', () => {
        const out = subdividePath(polylinePath([point(0, 0), point(100, 0)]), 5)
        expect(out.toSVGPath()).toBe('M 0 0 L 20 0 L 40 0 L 60 0 L 80 0 L 100 0')
      })

      it('shares the steps between pieces and keeps them closed', () => {
        const out = subdividePath(new Path([...box.segments, ...open.translate(100, 0).segments]), 21)
        expect(out.subpaths.map((p) => p.segments.filter((s) => s.type === 'L').length)).toEqual([12, 9])
        expect(out.subpaths[0]!.isClosed).toBe(true)
      })
    })

    describe('smoothPath', () => {
      it('runs through the points, the way their neighbours lie', () => {
        const out = smoothPath(polylinePath([point(0, 0), point(50, 50), point(100, 0)]))
        expect(out.segments.map((s) => s.points[s.points.length - 1])).toEqual([point(0, 0), point(50, 50), point(100, 0)])
        const [, rise, fall] = out.segments
        expect([rise!.points[1]!.y, fall!.points[0]!.y]).toEqual([50, 50])
      })

      it('rounds a closed piece all the way: a square at tension 1 is a circle', () => {
        const out = smoothPath(rectPath(-10, -10, 20, 20), 1)
        expect(out.isClosed).toBe(true)
        for (let t = 0; t < 1; t += 0.05) expect(out.pointAt(t).length).toBeCloseTo(Math.SQRT2 * 10, 1)
      })

      it('smooths each piece, and takes a plot', () => {
        expect(smoothPath(two).subpaths).toHaveLength(2)
        const wave = plot(Math.sin, { domain: [0, 6], samples: 7 })
        expect(smoothPath(wave).segments.filter((s) => s.type === 'C')).toHaveLength(wave.points.length - 1)
      })
    })

    it('subPath extracts a portion by length', () => {
      const sub = subPath(polylinePath([point(0, 0), point(100, 0)]), 0.25, 0.75)
      expect(sub.toSVGPath()).toBe('M 25 0 L 75 0')
    })

    it('shortenPath cuts the first and the last piece, and no closed one', () => {
      expect(shortenPath(two, 10, 5).toSVGPath()).toBe('M 10 0 L 50 0 L 50 40 M 100 0 L 150 0 L 150 35')
      expect(shortenPath(box, 10, 5).toSVGPath()).toBe(box.toSVGPath())
    })

    describe('joinPaths', () => {
      it('goes on from where each ends, across any gap', () => {
        const a = polylinePath([point(0, 0), point(50, 0)])
        const b = polylinePath([point(50, 0), point(100, 0)])
        expect(joinPaths([a, b]).toSVGPath()).toBe('M 0 0 L 50 0 L 100 0')
        expect(joinPaths([a, b.translate(0, 9)], true).toSVGPath()).toBe('M 0 0 L 50 0 L 50 9 L 100 9 Z')
      })

      it('keeps arcs and closed pieces', () => {
        const arc = path().moveTo(point(0, 0)).arc(180, 270, 10)
        const joined = joinPaths([arc, polylinePath([point(10, -10), point(30, -10)]), circlePath(point(0, 50), 5)])
        expect(joined.segments.map((s) => s.type).join('')).toBe('MALMAAZ')
        expect(joined.segments[1]).toMatchObject({ rx: 10, sweep: true })
      })
    })

    describe('roundCorners', () => {
      it('rounds where a curve meets a line', () => {
        const p = path().moveTo(point(0, 0)).lineTo(point(50, 0)).curveTo(point(50, 30), point(80, 30), point(80, 60))
        const out = roundCorners(p, 8)
        expect(out.segments.map((s) => s.type).join('')).toBe('MLCC')
        expect(out.segments[1]!.points[0]).toEqual(point(42, 0))
        // Level where it leaves the line.
        expect(out.segments[2]!.points[0]!.y).toBe(0)
        expect(out.endPoint).toEqual(point(80, 60))
      })

      it('leaves what is smooth alone', () => {
        const ring = circlePath(point(0, 0), 30)
        expect(roundCorners(ring, 8).toSVGPath()).toBe(ring.toSVGPath())
      })
    })
  })

  describe('with curved paths', () => {
    it('decorations work on bezier paths', () => {
      const curved = path()
        .moveTo(point(0, 0))
        .curveTo(point(25, 50), point(75, 50), point(100, 0))

      const arrow = arrowDecoration(curved)
      expect(arrow.isEmpty).toBe(false)

      const tick = tickDecoration(curved, { position: 'mid' })
      expect(tick.isEmpty).toBe(false)
    })

    it('offset works on curved paths', () => {
      const curved = path()
        .moveTo(point(0, 0))
        .curveTo(point(25, 50), point(75, 50), point(100, 0))

      const offset = offsetPath(curved, 10)
      expect(offset.isEmpty).toBe(false)
    })
  })
})
