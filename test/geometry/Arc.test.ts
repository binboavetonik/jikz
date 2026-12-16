import { describe, it, expect } from 'vitest'
import { Arc, arc, arcThrough, arcFromBulge, arcFromRadius } from '../../src/geometry/Arc'
import { point } from '../../src/core/Point'
import { path } from '../../src/path/Path'

describe('Arc', () => {
  describe('constructor and factories', () => {
    it('creates an arc from center, radius, and angles', () => {
      const a = new Arc({ x: 0, y: 0 }, 10, 0, 90)
      expect(a.center.x).toBe(0)
      expect(a.radius).toBe(10)
      expect(a.startAngle).toBe(0)
      expect(a.endAngle).toBe(90)
      expect(a.delta).toBe(90)
      expect(a.clockwise).toBe(true) // y points down: east → south
    })

    it('takes the angles as written: they say which way and how far', () => {
      const back = arc(point(0, 0), 10, 90, 0)
      expect([back.delta, back.sweep, back.clockwise]).toEqual([-90, 90, false])
      const past = arc(point(0, 0), 10, 300, 420)
      expect([past.startAngle, past.endAngle, past.sweep]).toEqual([300, 420, 120])
      expect(past.midpoint.x).toBeCloseTo(10) // through east
      // A hair below zero is a hair of an arc, not the whole circle.
      expect(arc(point(0, 0), 10, 0, -1e-15).isFullCircle).toBe(false)
    })

    it('arc() factory creates an Arc', () => {
      const a = arc(point(0, 0), 10, 0, 90)
      expect(a).toBeInstanceOf(Arc)
    })

    it('arcThrough() creates arc through 3 points', () => {
      const a = arcThrough(point(10, 0), point(0, 10), point(-10, 0))
      expect(a).not.toBeNull()
      expect(a!.passesThrough(point(10, 0))).toBe(true)
      expect(a!.passesThrough(point(0, 10))).toBe(true)
      expect(a!.passesThrough(point(-10, 0))).toBe(true)
    })

    it('arcThrough() passes the middle point on the way, whichever side it is on', () => {
      const mid = Math.SQRT1_2 * 10
      const short = arcThrough(point(10, 0), point(mid, mid), point(0, 10))!
      expect(short.delta).toBeCloseTo(90)
      const long = arcThrough(point(10, 0), point(-mid, -mid), point(0, 10))!
      expect(long.delta).toBeCloseTo(-270)
      for (const a of [short, long]) {
        expect(a.start.distanceTo(point(10, 0))).toBeCloseTo(0)
        expect(a.end.distanceTo(point(0, 10))).toBeCloseTo(0)
      }
    })

    it('arcThrough() returns null for collinear points', () => {
      expect(arcThrough(point(0, 0), point(5, 0), point(10, 0))).toBeNull()
      // On a line up to rounding, at pixel scale.
      expect(
        arcThrough(point(2968.8, 3343.2), point(2984.3100000000004, 3314.73), point(3020.5, 3248.2999999999997))
      ).toBeNull()
      // A shallow curve is still a curve.
      expect(arcThrough(point(0, 0), point(500, 0.01), point(1000, 0))!.radius).toBeCloseTo(12_500_000, 0)
    })

    it('arcFromBulge() joins the points; the sign says which way', () => {
      const start = point(20, 30)
      const end = point(80, 50)
      for (const bulge of [1, -1, 0.3, -0.3, 2, -2]) {
        const a = arcFromBulge(start, end, bulge)!
        expect(a.start.distanceTo(start), `start, bulge ${bulge}`).toBeCloseTo(0)
        expect(a.end.distanceTo(end), `end, bulge ${bulge}`).toBeCloseTo(0)
        expect(a.clockwise).toBe(bulge > 0)
        expect(Math.tan((a.sweep * Math.PI) / 720)).toBeCloseTo(Math.abs(bulge))
      }
      // Clockwise on screen from west to east goes over the top.
      expect(arcFromBulge(point(0, 0), point(10, 0), 1)!.midpoint.y).toBeCloseTo(-5)
      expect(arcFromBulge(start, end, 0)).toBeNull()
    })

    it('arcFromRadius() creates arc with specified radius', () => {
      const a = arcFromRadius(point(0, 0), point(10, 0), 10)
      expect(a).not.toBeNull()
      expect(a!.start.x).toBeCloseTo(0)
      expect(a!.end.x).toBeCloseTo(10)
      expect(a!.sweep).toBeCloseTo(60) // the smaller arc
    })

    it('arcFromRadius() draws the arc SVG draws for the same flags', () => {
      const start = point(20, 30)
      const end = point(80, 50)
      for (const largeArc of [false, true]) {
        for (const clockwise of [false, true]) {
          const a = arcFromRadius(start, end, 50, { largeArc, clockwise })!
          const label = `largeArc ${largeArc}, clockwise ${clockwise}`
          expect(a.start.distanceTo(start), label).toBeCloseTo(0)
          expect(a.end.distanceTo(end), label).toBeCloseTo(0)
          expect(a.sweep > 180, label).toBe(largeArc)
          expect(a.clockwise, label).toBe(clockwise)
          // The same arc from SVG's own endpoint form.
          const svg = path().moveTo(start).arcTo(end, { radius: 50, largeArc, clockwise })
          a.bounds.forEach((v, i) => expect(svg.bounds[i], label).toBeCloseTo(v))
        }
      }
    })

    it('arcFromRadius() returns null for impossible arc', () => {
      const a = arcFromRadius(point(0, 0), point(100, 0), 10)
      expect(a).toBeNull()
    })
  })

  describe('properties', () => {
    it('start and end points are correct', () => {
      const a = arc(point(0, 0), 10, 0, 90)
      expect(a.start.x).toBeCloseTo(10)
      expect(a.start.y).toBeCloseTo(0)
      expect(a.end.x).toBeCloseTo(0)
      expect(a.end.y).toBeCloseTo(10)
    })

    it('midpoint is at t=0.5', () => {
      const a = arc(point(0, 0), 10, 0, 90)
      const mid = a.midpoint
      expect(mid.x).toBeCloseTo(10 * Math.cos(Math.PI / 4))
      expect(mid.y).toBeCloseTo(10 * Math.sin(Math.PI / 4))
    })

    it('sweep is how far it turns, either way', () => {
      expect(arc(point(0, 0), 10, 0, 90).sweep).toBeCloseTo(90)
      expect(arc(point(0, 0), 10, 0, 270).sweep).toBeCloseTo(270)
      expect(arc(point(0, 0), 10, 0, -90).sweep).toBeCloseTo(90)
    })

    it('length is correct', () => {
      const a = arc(point(0, 0), 10, 0, 90)
      expect(a.length).toBeCloseTo((Math.PI * 10) / 2) // quarter circumference
    })

    it('isFullCircle detects 360 degree arc', () => {
      expect(arc(point(0, 0), 10, 0, 360).isFullCircle).toBe(true)
      expect(arc(point(0, 0), 10, 90, -270).isFullCircle).toBe(true)
      expect(arc(point(0, 0), 10, 0, 0).isFullCircle).toBe(false)
      expect(arc(point(0, 0), 10, 0, 90).isFullCircle).toBe(false)
    })

    it('circle returns the parent circle', () => {
      const a = arc(point(5, 5), 10, 0, 90)
      expect(a.circle.center.x).toBe(5)
      expect(a.circle.radius).toBe(10)
    })
  })

  describe('point access', () => {
    it('pointAt() interpolates along arc', () => {
      const a = arc(point(0, 0), 10, 0, 90)
      expect(a.pointAt(0).x).toBeCloseTo(10)
      expect(a.pointAt(1).y).toBeCloseTo(10)
    })

    it('angleAt() returns angle at parameter', () => {
      const a = arc(point(0, 0), 10, 0, 90)
      expect(a.angleAt(0)).toBeCloseTo(0)
      expect(a.angleAt(1)).toBeCloseTo(90)
      expect(a.angleAt(0.5)).toBeCloseTo(45)
    })

    it('parameterOfAngle() returns t for angle on arc', () => {
      const a = arc(point(0, 0), 10, 0, 90)
      expect(a.parameterOfAngle(0)).toBeCloseTo(0)
      expect(a.parameterOfAngle(90)).toBeCloseTo(1)
      expect(a.parameterOfAngle(45)).toBeCloseTo(0.5)
    })

    it('parameterOfAngle() returns null for angle not on arc', () => {
      const a = arc(point(0, 0), 10, 0, 90)
      expect(a.parameterOfAngle(180)).toBeNull()
    })

    it('parameterOfAngle() follows a backwards arc and one past 360°', () => {
      const back = arc(point(0, 0), 10, 45, -45)
      expect(back.parameterOfAngle(0)).toBeCloseTo(0.5)
      expect(back.parameterOfAngle(315)).toBeCloseTo(1)
      expect(back.parameterOfAngle(90)).toBeNull()
      const past = arc(point(0, 0), 10, 270, 450)
      expect(past.parameterOfAngle(0)).toBeCloseTo(0.5)
      expect(past.parameterOfAngle(180)).toBeNull()
    })
  })

  describe('geometric operations', () => {
    it('containsAngle() checks if angle is within sweep', () => {
      const a = arc(point(0, 0), 10, 0, 90)
      expect(a.containsAngle(45)).toBe(true)
      expect(a.containsAngle(180)).toBe(false)
    })

    it('containsPoint() checks if point is on arc', () => {
      const a = arc(point(0, 0), 10, 0, 90)
      expect(a.passesThrough(a.pointAt(0.5))).toBe(true)
      expect(a.passesThrough(point(-10, 0))).toBe(false) // on circle but not arc
    })

    it('closestPoint() returns nearest point on arc', () => {
      const a = arc(point(0, 0), 10, 0, 90)
      // Point that projects onto the arc
      const closest1 = a.closestPoint(point(20, 0))
      expect(closest1.x).toBeCloseTo(10)
      expect(closest1.y).toBeCloseTo(0)
    })

    it('reverse() swaps direction', () => {
      const a = arc(point(0, 0), 10, 0, 90)
      const reversed = a.reverse()
      expect(reversed.startAngle).toBe(90)
      expect(reversed.endAngle).toBe(0)
      expect(reversed.clockwise).toBe(false)
    })

    it('split() divides arc at parameter', () => {
      const a = arc(point(0, 0), 10, 0, 90)
      const [first, second] = a.split(0.5)
      expect(first.startAngle).toBe(0)
      expect(first.endAngle).toBeCloseTo(45)
      expect(second.startAngle).toBeCloseTo(45)
      expect(second.endAngle).toBe(90)
    })

    it('subArc() extracts portion of arc', () => {
      const a = arc(point(0, 0), 10, 0, 90)
      const sub = a.subArc(0.25, 0.75)
      expect(sub.startAngle).toBeCloseTo(22.5)
      expect(sub.endAngle).toBeCloseTo(67.5)
    })
  })

  describe('bounds', () => {
    it('returns correct bounding box for quarter arc', () => {
      const a = arc(point(0, 0), 10, 0, 90)
      const [minX, minY, maxX, maxY] = a.bounds
      expect(minX).toBeCloseTo(0)
      expect(minY).toBeCloseTo(0)
      expect(maxX).toBeCloseTo(10)
      expect(maxY).toBeCloseTo(10)
    })

    it('includes cardinal points when crossed', () => {
      const a = arc(point(0, 0), 10, 45, 135)
      const [minX, minY, maxX, maxY] = a.bounds
      expect(maxY).toBeCloseTo(10) // crosses north
    })
  })

  describe('toSVGPath', () => {
    it('generates valid SVG path data', () => {
      const a = arc(point(0, 0), 10, 0, 90)
      const path = a.toSVGPath()
      expect(path).toContain('M')
      expect(path).toContain('A')
      expect(path).toContain('10') // radius
    })

    it('a full circle is two half-turns: SVG drops an arc that ends where it starts', () => {
      const d = arc(point(0, 0), 10, 0, 360).toSVGPath()
      expect(d.match(/A/g)).toHaveLength(2)
      expect(d).toMatch(/A 10 10 0 0 1 -10 /)
      const back = arc(point(0, 0), 10, 0, -360).toSVGPath()
      expect(back).toMatch(/A 10 10 0 0 0 -10 /)
    })
  })
})
