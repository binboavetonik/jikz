/**
 * What is particular to each of the complex shapes: how it stands, how
 * its anchors are named and numbered (as in TikZ), and what its options
 * do. What they have in common is in shapeContract.test.ts.
 */
import { describe, expect, it } from 'vitest'
import { point, type Point } from '../../src/core/Point'
import * as shapes from '../../src/geometry/complex'
import { allShapes } from '../../src/geometry/shapes'
import { Node, type NodeOptions } from '../../src/node/Node'

const box = { width: 80, height: 40 }
/** An anchor, rounded to a thousandth. */
const at = (s: { anchor(spec: string): Point }, spec: string) => {
  const p = s.anchor(spec)
  return [Math.round(p.x * 1e3) / 1e3 + 0, Math.round(p.y * 1e3) / 1e3 + 0]
}

describe('numbering goes from the top counter-clockwise, as in TikZ', () => {
  it('regular polygon', () => {
    const five = shapes.regularPolygon({ sides: 5, width: 100 })
    expect(at(five, 'corner 1')).toEqual([0, -50])
    expect(five.anchor('corner 2').x).toBeLessThan(0)
    expect(five.anchor('corner 5').x).toBeGreaterThan(0)
    expect(at(five, 'side 3')[0]).toBe(0) // the one at the bottom
    // An even number of sides has one at the top as well.
    const six = shapes.regularPolygon({ width: 100 })
    expect(at(six, 'corner 1')).toEqual([-25, -43.301])
    expect(at(six, 'corner 6')).toEqual([25, -43.301])
    expect(at(six, 'side 6')).toEqual([0, -43.301])
    expect(() => six.anchor('corner 7')).toThrow(/"corner 6"/)
  })

  it('star and starburst', () => {
    const s = shapes.star({ width: 90, pointRatio: 3 })
    expect(at(s, 'outer point 1')).toEqual([0, -45])
    expect(s.anchor('outer point 2').x).toBeLessThan(0)
    expect(s.anchor('inner point 1').distanceTo(s.center)).toBeCloseTo(15)
    expect(s.anchor('inner point 1').x).toBeLessThan(0)
    const burst = shapes.starburst({ width: 90, height: 30, points: 4 })
    expect(at(burst, 'outer point 1')).toEqual([0, -15])
    expect(at(burst, 'outer point 2')).toEqual([-45, 0])
  })

  it('cloud', () => {
    const c = shapes.cloud({ width: 100, height: 60, puffs: 8 })
    expect(at(c, 'puff 1')).toEqual([0, -30])
    expect(c.anchor('puff 2').x).toBeLessThan(0)
    expect(c.anchor('puff 8').x).toBeGreaterThan(0)
  })
})

describe('anchors and orientation', () => {
  it('trapezium and parallelogram', () => {
    const t = shapes.trapezium({ ...box, leftAngle: 45, rightAngle: 90 })
    expect(at(t, 'bottom left corner')).toEqual([-40, 20])
    expect(at(t, 'top left corner')).toEqual([0, -20])
    expect(at(t, 'top right corner')).toEqual([40, -20])
    expect(at(t, 'left side')).toEqual([-20, 0])
    const p = shapes.parallelogram({ ...box, slant: 45 })
    expect(at(p, 'top left corner')).toEqual([0, -20])
    expect(at(p, 'bottom right corner')).toEqual([0, 20])
    expect(at(shapes.parallelogram({ ...box, slant: -45 }), 'top left corner')).toEqual([-40, -20])
  })

  it('a trapezium too narrow for its angles keeps a tenth of its top', () => {
    const t = shapes.trapezium({ width: 20, height: 100 })
    expect(t.anchor('top right corner').x - t.anchor('top left corner').x).toBeCloseTo(2)
  })

  it('isosceles triangle, kite and dart', () => {
    const t = shapes.isoscelesTriangle(box)
    expect([at(t, 'apex'), at(t, 'left corner'), at(t, 'right corner')]).toEqual([[0, -20], [-40, 20], [40, 20]])
    expect(at(t, 'lower side')).toEqual([0, 20])
    const k = shapes.kite({ ...box, vertexPosition: 0.25 })
    expect([at(k, 'upper vertex'), at(k, 'left vertex')]).toEqual([[0, -20], [-40, -10]])
    const d = shapes.dart({ ...box, tailIndent: 0.25 })
    expect([at(d, 'tip'), at(d, 'tail center'), at(d, 'left tail')]).toEqual([[0, -20], [0, 10], [-40, 20]])
  })

  it('semicircle and circular sector', () => {
    const s = shapes.semicircle(box)
    expect([at(s, 'apex'), at(s, 'arc start'), at(s, 'arc end')]).toEqual([[0, -20], [40, 20], [-40, 20]])
    expect(at(s, 'chord center')).toEqual([0, 20])
    const q = shapes.circularSector({ width: 50, height: 50, startAngle: 0, endAngle: 90 })
    expect([at(q, 'sector center'), at(q, 'arc start'), at(q, 'arc end')]).toEqual([[-25, -25], [25, -25], [-25, 25]])
  })

  it('arrows, clockwise from the tail', () => {
    const a = shapes.singleArrow(box)
    expect([at(a, 'tip'), at(a, 'tail')]).toEqual([[40, 0], [-40, 0]])
    expect([at(a, 'after tail'), at(a, 'before head'), at(a, 'before tip')]).toEqual([[-40, -10], [20, -10], [20, -20]])
    expect([at(a, 'after tip'), at(a, 'after head'), at(a, 'before tail')]).toEqual([[20, 20], [20, 10], [-40, 10]])
    expect(at(shapes.singleArrow({ ...box, headIndent: 4 }), 'before head')).toEqual([24, -10])
    const d = shapes.doubleArrow(box)
    expect([at(d, 'tip 1'), at(d, 'tip 2')]).toEqual([[40, 0], [-40, 0]])
    expect(at(shapes.doubleArrow({ width: 40, height: 80, borderRotate: 90 }), 'tip 1')).toEqual([0, 40])
  })

  it('borderRotate turns the border and keeps the box', () => {
    for (const make of [shapes.semicircle, shapes.cylinder, shapes.dart, shapes.singleArrow, shapes.trapezium]) {
      const s = make({ width: 40, height: 80, borderRotate: 90 })
      const [x0, y0, x1, y1] = s.bounds
      expect([x1 - x0, y1 - y0].map(Math.round), s.type).toEqual([40, 80])
    }
    expect(at(shapes.isoscelesTriangle({ ...box, borderRotate: 90 }), 'apex')).toEqual([40, 0])
  })

  it('signal points out where it goes to, and in where it comes from', () => {
    const s = shapes.signal({ ...box, from: 'west' })
    expect([at(s, 'east'), at(s, 'west')]).toEqual([[40, 0], [-20, 0]])
    expect(at(shapes.signal(box), 'west')).toEqual([-40, 0])
    const up = shapes.signal({ ...box, to: ['north', 'south'] })
    expect([at(up, 'north'), at(up, 'south')]).toEqual([[0, -20], [0, 20]])
    expect(up.contains(point(38, -18))).toBe(false)
  })

  it('rounded and chamfered rectangles have their corners on the border', () => {
    const r = shapes.roundedRectangle({ ...box, cornerRadius: 10 })
    expect(r.anchor('north east').distanceTo(point(30, -10))).toBeCloseTo(10)
    const c = shapes.chamferedRectangle(box)
    expect([at(c, 'north east'), at(c, 'before north east'), at(c, 'after north east')]).toEqual([
      [36, -16],
      [40, -12],
      [32, -20],
    ])
  })

  it('magnifying glass and magnetic tape', () => {
    const m = shapes.magnifyingGlass({ handleAngle: 0, handleLength: 1, width: 90 })
    expect([at(m, 'lens center'), at(m, 'handle')]).toEqual([[-15, 0], [45, 0]])
    const t = shapes.magneticTape({ height: 40, tailExtend: 10, tail: 0.2 })
    expect(t.width).toBe(50)
    expect([at(t, 'tail north east'), at(t, 'tail south east')]).toEqual([[25, 16], [25, 20]])
  })

  it('splits', () => {
    const c = shapes.circleSplit({ width: 40 })
    expect([at(c, 'text'), at(c, 'lower')]).toEqual([[0, -10], [0, 10]])
    const stacked = shapes.rectangleSplit({ ...box, parts: 4 })
    expect([at(stacked, 'one'), at(stacked, 'four')]).toEqual([[0, -15], [0, 15]])
    expect(at(shapes.rectangleSplit({ ...box, horizontal: true }), 'two')).toEqual([20, 0])
  })
})

describe('what is drawn', () => {
  it('a starburst is the same for the same seed, and only ever loses height', () => {
    const burst = (seed?: number, randomness = 1) => shapes.starburst({ ...box, randomness, seed })
    expect(burst(3).toSVGPath()).toBe(burst(3).toSVGPath())
    expect(burst(3).toSVGPath()).not.toBe(burst(4).toSVGPath())
    expect(burst(3, 0).toSVGPath()).toBe(shapes.starburst(box).toSVGPath())
    const [even, uneven] = [shapes.starburst(box), burst(3)]
    for (let i = 1; i <= 10; i++) {
      const [a, b] = [even, uneven].map((s) => s.anchor(`outer point ${i}`).distanceTo(point(0, 0)))
      expect(b).toBeLessThanOrEqual(a! + 1e-9)
    }
  })

  it('a strike-out and a cross-out are lines alone, though they have a border', () => {
    expect(shapes.strikeOut(box).toSVGPath()).toBe('M -40 0 L 40 0')
    expect(shapes.crossOut(box).toSVGPath().match(/M/g)).toHaveLength(2)
    expect(shapes.strikeOut(box).anchor('north')).toEqual(point(0, -20))
  })

  it('a tape runs side by side, or not', () => {
    const t = shapes.tape({ ...box, bendHeight: 10 })
    expect(at(t, 'north')).toEqual([0, -15])
    expect(t.toSVGPath().match(/A/g)).toHaveLength(4)
    expect(shapes.tape({ ...box, bendBottom: 'none' }).toSVGPath().match(/A/g)).toHaveLength(2)
  })

  it('an apex angle holds where the size leaves it free', () => {
    const angle = (o: object) => {
      const n = new Node({ shape: allShapes['isosceles triangle'], ...o } as NodeOptions)
      const [a, b, c] = ['left corner', 'apex', 'right corner'].map((k) => n.anchor(k))
      return (b!.angleTo(a!) - b!.angleTo(c!) + 360) % 360
    }
    expect(angle({ text: 'Hello' })).toBeCloseTo(60)
    expect(angle({ text: 'Hello', shapeOptions: { apexAngle: 90 } })).toBeCloseTo(90)
    expect(angle({ width: 70, shapeOptions: { apexAngle: 90 } })).toBeCloseTo(90)
    expect(angle({ width: 40, height: 20 })).toBeCloseTo(90)
  })
})

describe('callouts', () => {
  const bubble = { center: point(100, 100), ...box }

  it('have the size of the bubble, and a pointer that sticks out of it', () => {
    for (const make of [shapes.callout, shapes.ellipseCallout]) {
      const c = make(bubble)
      expect([c.width, c.height]).toEqual([80, 40])
      expect(at(c, 'pointer')).toEqual([100, 140])
      expect(at(c, 'south')).toEqual([100, 120])
      expect(c.bounds[3]).toBeCloseTo(140)
      expect(c.contains(point(100, 130))).toBe(true)
    }
  })

  it('point at a place', () => {
    for (const make of [shapes.callout, shapes.ellipseCallout, shapes.cloudCallout]) {
      const c = make({ ...bubble, pointer: point(20, 50) })
      expect(at(c, 'pointer')).toEqual([20, 50])
      expect(c.bounds[0]).toBeCloseTo(20, 0)
      // … which stays where it is when they move.
      expect(at(c.moveTo(point(200, 100)), 'pointer')).toEqual([20, 50])
    }
  })

  it('leave the pointer out when the place is inside the bubble', () => {
    const c = shapes.callout({ ...bubble, pointer: point(110, 105) })
    expect(c.bounds).toEqual([60, 80, 140, 120])
    expect(shapes.cloudCallout({ ...bubble, pointer: point(100, 100) }).bounds[0]).toBeCloseTo(60)
  })

  it('keep a pointer near a corner on its side', () => {
    const c = shapes.callout({ ...bubble, pointerAngle: 152, pointerWidth: 30 })
    expect(c.toSVGPath()).toMatch(/L 60 120 L 60 \d/)
    expect(c.bounds[0]).toBeLessThan(60)
  })

  it('send smaller and smaller bubbles', () => {
    const c = shapes.cloudCallout({ ...bubble, bubbleCount: 4 })
    const radii = [...c.toSVGPath().split('Z').slice(1).join('').matchAll(/A ([\d.]+)/g)].map((m) => Number(m[1]))
    expect(new Set(radii).size).toBe(4)
    expect([...radii].sort((a, b) => b - a)).toEqual(radii)
    expect(shapes.cloudCallout({ ...bubble, bubbleCount: 1 }).anchor('pointer')).toEqual(c.anchor('pointer'))
  })

  it('know names only in a picture', () => {
    expect(() => shapes.callout({ ...bubble, pointer: 'A' }).bounds).toThrow(/only a picture/)
  })

  it('an arrow box has the arrows it is given', () => {
    const all = shapes.arrowBox(bubble)
    expect(all.bounds).toEqual([40, 60, 160, 140])
    const two = shapes.arrowBox({ ...bubble, arrows: { east: 30, south: 12 } })
    expect(two.bounds).toEqual([60, 80, 170, 132])
    expect(at(two, 'east arrow tip')).toEqual([170, 100])
    expect(at(two, 'east')).toEqual([140, 100])
  })
})
