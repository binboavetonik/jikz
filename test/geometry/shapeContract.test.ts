/**
 * What every built-in shape has to keep to, whatever it looks like: its
 * anchors are on the border it draws, its text fits inside, and its size
 * is the one asked for.
 */
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { point, polar, type Point } from '../../src/core/Point'
import { allShapes } from '../../src/geometry/shapes'
import { OutlineShape } from '../../src/geometry/OutlineShape'
import { Polygon } from '../../src/geometry/Polygon'
import { Rotated } from '../../src/geometry/Rotated'
import type { Shape, ShapeOptions } from '../../src/geometry/Shape'
import type { ShapeKind } from '../../src/geometry/ShapeKind'
import { Node, type NodeOptions } from '../../src/node/Node'
import { normalsAt } from '../../src/path/outline'
import { circlePath, ellipsePath, polygonPath, rectPath, type Path } from '../../src/path/Path'

const kinds = Object.entries(allShapes) as [keyof typeof allShapes, ShapeKind<ShapeOptions>][]
const REFERENCE = readFileSync(new URL('../../docs/reference/shapes.md', import.meta.url), 'utf8')
const CENTER = point(100, 60)
const SIZES = [
  [80, 50],
  [30, 90],
  [140, 24],
  [64, 60],
] as const

/** The shapes whose border can be turned. */
const TURNING = new Set<string>([
  'trapezium', 'parallelogram', 'regular polygon', 'star', 'starburst', 'isosceles triangle',
  'semicircle', 'kite', 'dart', 'cylinder', 'single arrow', 'double arrow',
])
/** Drawn at the proportions they have, as large as fits. */
const FIXED = new Set<string>([
  'circle', 'circle split', 'forbidden sign', 'star', 'regular polygon', 'semicircle', 'circular sector',
  'magnifying glass', 'magnetic tape',
])
/** What they draw goes beyond the size asked for. */
const REACHING = new Set<string>(['rectangle callout', 'ellipse callout', 'cloud callout', 'arrow box'])

const border = (s: Shape): Path => {
  if (s instanceof OutlineShape) return s.outline
  if (s instanceof Polygon) return polygonPath([...s.vertices])
  if (s.kind === 'circle') return circlePath(s.center, s.width / 2)
  if (s.kind === 'ellipse') return ellipsePath(s.center, s.width / 2, s.height / 2)
  return rectPath(s.center.x - s.width / 2, s.center.y - s.height / 2, s.width, s.height)
}

const variants = (name: string): Record<string, unknown>[] => [
  {},
  ...(TURNING.has(name) ? [90, 180, 270, 30].map((borderRotate) => ({ borderRotate })) : []),
]

describe.each(kinds)('%s', (name, kind) => {
  const all = SIZES.flatMap(([width, height]) =>
    variants(name).map((more) => kind({ center: CENTER, width, height, ...more }))
  )

  it('has its border where its angles say', () => {
    for (const shape of [...all, ...all.map((s) => new Rotated(s, 25))]) {
      const outline = shape instanceof Rotated ? border(shape.base).rotate(25, CENTER) : border(shape)
      for (let angle = 0; angle < 360; angle += 7) {
        const p = shape.anchor(angle)
        const out = p.sub(shape.center)
        const far = out.distanceTo(point(0, 0))
        expect(far, `${shape} at ${angle}`).toBeGreaterThan(0)
        expect(polar(angle, far).distanceTo(out), `${shape} at ${angle}`).toBeLessThan(1e-6)
        expect(normalsAt(outline, p).length, `${shape} at ${angle}`).toBeGreaterThan(0)
        expect(shape.contains(shape.center.add(out.scale(1 + 1e-4))), `${shape} beyond ${angle}`).toBe(false)
        expect(shape.contains(shape.center.add(out.scale(1 - 1e-4))), `${shape} within ${angle}`).toBe(true)
      }
    }
  })

  it('has its named anchors on the page where it is', () => {
    for (const shape of all) {
      const names = ['north', 'north east', 'east', 'south east', 'south', 'south west', 'west', 'north west']
      for (const spec of names) {
        const p = shape.anchor(spec)
        const [x0, y0, x1, y1] = shape.bounds
        expect(p.x >= x0 - 1e-6 && p.x <= x1 + 1e-6 && p.y >= y0 - 1e-6 && p.y <= y1 + 1e-6, `${shape} ${spec}`).toBe(true)
      }
      expect(shape.anchor('center')).toEqual(shape.center)
      expect(() => shape.anchor('nort')).toThrow(/Unknown anchor/)
    }
  })

  it('is the size asked for, or the largest of its proportions inside it', () => {
    for (const [i, shape] of all.entries()) {
      const [width, height] = SIZES[Math.floor(i / variants(name).length)]!
      const round = ['circle', 'circle split', 'forbidden sign', 'star', 'regular polygon', 'magnetic tape'].includes(name)
      if (round) expect(Math.max(shape.width, shape.height), `${shape}`).toBeCloseTo(Math.max(width, height))
      else if (FIXED.has(name)) {
        expect(shape.width, `${shape}`).toBeLessThanOrEqual(width + 1e-6)
        expect(shape.height, `${shape}`).toBeLessThanOrEqual(height + 1e-6)
        expect(Math.max(shape.width / width, shape.height / height), `${shape}`).toBeCloseTo(1)
      } else expect([shape.width, shape.height], `${shape}`).toEqual([width, height])
    }
  })

  it('fills its box, centred on it', () => {
    if (REACHING.has(name) || ['star', 'starburst', 'regular polygon'].includes(name)) return
    for (const [width, height] of SIZES) {
      const shape = kind({ center: CENTER, width, height })
      const [x0, y0, x1, y1] = shape.bounds
      expect(x1 - x0, `${shape}`).toBeCloseTo(shape.width, 4)
      expect(y1 - y0, `${shape}`).toBeCloseTo(shape.height, 4)
      expect((x0 + x1) / 2, `${shape}`).toBeCloseTo(CENTER.x, 4)
      expect((y0 + y1) / 2, `${shape}`).toBeCloseTo(CENTER.y, 4)
    }
  })

  it('moves and resizes whole', () => {
    for (const shape of all) {
      const there = shape.moveTo(point(7, -9))
      expect(there.center).toEqual(point(7, -9))
      expect([there.width, there.height]).toEqual([shape.width, shape.height])
      expect(there.kind).toBe(shape.kind)
      for (const spec of [0, 45, 'north', 'south west'] as const) {
        const [a, b] = [shape.anchor(spec).sub(shape.center), there.anchor(spec).sub(there.center)]
        expect(a.distanceTo(b), `${shape} ${spec}`).toBeLessThan(1e-6)
      }
      const same = shape.resize(shape.width, shape.height)
      expect(same.toSVGPath()).toBe(shape.toSVGPath())
      expect(shape.toSVGPath()).not.toMatch(/NaN|Infinity|undefined/)
    }
  })

  const TEXTS = ['A', 'Hello', 'A rather longer label', 'two\nlines', 'four\nshort\nlines\nhere', 'i']
  const corners = (n: Node, w: number, h: number): Point[] =>
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => n.textCenter.add((x! * w) / 2, (y! * h) / 2))

  it('holds its text', () => {
    for (const text of TEXTS) {
      for (const shapeOptions of variants(name)) {
        for (const more of [{}, { innerSep: 12 }, { minWidth: 100 }, { minHeight: 70 }]) {
          const n = new Node({ shape: kind, text, at: CENTER, shapeOptions, ...more } as NodeOptions)
          const pad = 2 * n.innerSep - 1e-3
          for (const p of corners(n, n.textBlock.width + pad, n.textBlock.height + pad)) {
            expect(n.contains(p), `${n.shape} around ${JSON.stringify(text)} ${JSON.stringify({ ...shapeOptions, ...more })}`).toBe(true)
          }
          if ('minWidth' in more) expect(Math.max(n.width, n.height)).toBeGreaterThanOrEqual(50)
        }
      }
    }
  })

  it('is exactly as wide or as high as asked', () => {
    for (const text of [undefined, 'A rather longer label']) {
      for (const shapeOptions of variants(name)) {
        for (const size of [8, 50, 200]) {
          const wide = new Node({ shape: kind, text, width: size, shapeOptions } as NodeOptions)
          const high = new Node({ shape: kind, text, height: size, shapeOptions } as NodeOptions)
          const at = JSON.stringify({ text, size, ...shapeOptions })
          expect(wide.width, `width ${wide.shape} ${at}`).toBeCloseTo(size)
          expect(high.height, `height ${high.shape} ${at}`).toBeCloseTo(size)
          expect(wide.height, at).toBeGreaterThan(0)
          expect(high.width, at).toBeGreaterThan(0)
        }
      }
    }
  })

  it('is in the shape reference', () => {
    expect(REFERENCE).toContain(`\`${name}\``)
  })

  it('keeps its anchors off the border by the outer separation', () => {
    for (const shape of all) {
      const n = new Node({ shape, outerSep: 5 })
      for (let angle = 0; angle < 360; angle += 15) {
        const [p, q] = [shape.anchor(angle), n.anchor(angle)]
        const off = p.distanceTo(q)
        expect(off, `${shape} at ${angle}`).toBeGreaterThanOrEqual(5 - 1e-6)
        if (shape instanceof OutlineShape) expect(off, `${shape} at ${angle}`).toBeLessThanOrEqual(15 + 1e-6)
        expect(polar(angle, q.distanceTo(n.center)).add(n.center).distanceTo(q), `${shape} at ${angle}`).toBeLessThan(1e-6)
        expect(n.contains(q), `${shape} at ${angle}`).toBe(false)
      }
    }
  })
})
