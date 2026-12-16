/**
 * Tests for the AnchoredPolygon DIY base class: a user-defined shape
 * should get anchors, boundary points, hit-testing, bounds, copies and
 * SVG for free by declaring only `vertices`.
 */
import { describe, it, expect } from 'vitest'
import { Point, point } from '../../src/core/Point'
import type { PointLike } from '../../src/core/types'
import { AnchoredPolygon } from '../../src/geometry/AnchoredPolygon'
import type { ShapeOptions } from '../../src/geometry/Shape'

/**
 * Example custom shape: a "house" pentagon (square + roof apex).
 * This is the documented DIY path — vertices are the only geometry.
 */
interface HouseShapeOptions extends ShapeOptions {
  roofRatio?: number
}

class House extends AnchoredPolygon<HouseShapeOptions> {
  readonly type = 'house'

  get roofRatio(): number {
    return this.options.roofRatio ?? 0.5
  }

  get vertices(): Point[] {
    const hw = this.width / 2
    const hh = this.height / 2
    const eaveY = this.center.y + hh - this.height * this.roofRatio
    return [
      point(this.center.x - hw, this.center.y + hh), // bottom left
      point(this.center.x - hw, eaveY),              // wall left
      point(this.center.x, this.center.y - hh),      // roof apex
      point(this.center.x + hw, eaveY),              // wall right
      point(this.center.x + hw, this.center.y + hh), // bottom right
    ]
  }

  protected override customAnchor(name: string): Point | null {
    if (name === 'roof') return this.vertices[2]!
    return null
  }
}

function house(): House {
  return new House({ center: { x: 100, y: 100 }, width: 80, height: 60 })
}

describe('AnchoredPolygon (DIY custom shape)', () => {
  it('derives compass anchors from vertices (screen convention)', () => {
    const h = house()
    // North = ray up from center → hits the roof apex region
    expect(h.anchor('north').y).toBeLessThan(h.center.y)
    expect(h.anchor('south').y).toBeCloseTo(130) // bottom edge
    expect(h.anchor('east').x).toBeCloseTo(140) // right wall
    expect(h.anchor('west').x).toBeCloseTo(60) // left wall
  })

  it('serves shape-specific anchors through customAnchor', () => {
    const h = house()
    expect(h.anchor('roof').x).toBeCloseTo(100)
    expect(h.anchor('roof').y).toBeCloseTo(70) // apex = top of box
  })

  it('numeric anchors ray-cast the outline', () => {
    const h = house()
    const p = h.anchor(270) // straight up
    expect(p.x).toBeCloseTo(100)
    expect(p.y).toBeCloseTo(70) // exits through the apex
  })

  it('contains uses even-odd over vertices', () => {
    const h = house()
    expect(h.contains({ x: 100, y: 120 })).toBe(true) // inside walls
    expect(h.contains({ x: 100, y: 75 })).toBe(true) // inside roof
    expect(h.contains({ x: 65, y: 75 })).toBe(false) // beside the roof
    expect(h.contains({ x: 100, y: 200 })).toBe(false)
  })

  it('bounds come from vertex min/max', () => {
    expect(house().bounds).toEqual([60, 70, 140, 130])
  })

  it('toSVGPath emits a closed polyline', () => {
    expect(house().toSVGPath()).toBe('M 60 130 L 60 100 L 100 70 L 140 100 L 140 130 Z')
  })

  it('moveTo/resize preserve shape-specific options', () => {
    const h = new House({ width: 80, height: 60, roofRatio: 0.25 }).moveTo({ x: 10, y: 0 }) as House
    expect(h).toBeInstanceOf(House)
    expect(h.center.x).toBe(10)
    expect(h.roofRatio).toBe(0.25)
    expect(h.anchor('roof')).toEqual(point(10, -30))
    const r = house().resize(40, 40)
    expect(r.width).toBe(40)
    expect(r.bounds).toEqual([80, 80, 120, 120])
  })

  it('anchorBeyond keeps every side at the distance asked for', () => {
    const h = house()
    expect(h.anchorBeyond('south', 4)).toEqual(point(100, 134))
    // The roof slopes 3:4, so its sides meet 4·5/4 further up.
    expect(h.anchorBeyond('roof', 4).y).toBeCloseTo(70 - 5)
  })

  it('a shape without a size is 20 px wide and high', () => {
    expect(new House().bounds).toEqual([-10, -10, 10, 10])
  })

  it('a subclass may keep its own fields and copies', () => {
    class Slab extends AnchoredPolygon {
      readonly type = 'slab'
      override readonly center: Point
      override readonly width: number
      override readonly height = 10
      constructor(at: PointLike, readonly long: number) {
        super()
        this.center = point(at.x, at.y)
        this.width = long
      }
      get vertices(): Point[] {
        const { x, y } = this.center
        return [point(x - this.long / 2, y), point(x, y - 5), point(x + this.long / 2, y), point(x, y + 5)]
      }
      override moveTo(at: PointLike): Slab {
        return new Slab(at, this.long)
      }
      override resize(width: number): Slab {
        return new Slab(this.center, width)
      }
    }
    const s = new Slab({ x: 50, y: 50 }, 40)
    expect(s.anchor('east')).toEqual(point(70, 50))
    expect(s.moveTo({ x: 0, y: 0 }).resize(60).bounds).toEqual([-30, -5, 30, 5])
  })
})
